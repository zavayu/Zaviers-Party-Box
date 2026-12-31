import { randomInt } from 'node:crypto'
import { decodeAnimalCharacter } from '../../shared/animalCharacters.mjs'
import { isPlayerAvatar } from '../../shared/playerAvatars.mjs'
import { getGameConfig } from '../games/GameFactory.js'
import { Room } from '../models/Room.js'

const roomCodeChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function generateRoomCode(rooms) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = Array.from({ length: 6 }, () => roomCodeChars[randomInt(roomCodeChars.length)]).join('')
    if (!rooms.has(code)) return code
  }
  throw new Error('Unable to generate a room code')
}

function readProfile(message) {
  const name = typeof message.playerName === 'string' ? message.playerName.trim() : ''
  const icon = message.playerIcon ?? null
  if (!name || name.length > 20) return { error: 'Enter a name of 1 to 20 characters.' }
  if (icon !== null && !isPlayerAvatar(icon) && !decodeAnimalCharacter(icon)) {
    return { error: 'Choose a valid animal character.' }
  }
  return { name, icon }
}

export function createMessageHandler({ rooms, clients, publishRoom, sendMessage, removeFromRoom }) {
  function sendRole(room, player) {
    if (room.gameType === 'imposter' && room.roundPlayers.has(player.id) && player.connectionId) {
      sendMessage(player.connectionId, { type: 'playerRole', ...room.gameInstance.getPlayerGameState(player.id) })
    }
  }

  function attach(connectionId, room, player, type) {
    Object.assign(clients.get(connectionId), { roomCode: room.code, playerId: player.id })
    sendMessage(connectionId, {
      type, playerId: player.id, reconnectToken: player.reconnectToken, roomState: room.getRoomState(player.id),
    })
    sendRole(room, player)
    publishRoom(room.code, player.id)
  }

  function startRound(room, message) {
    const config = getGameConfig(room.gameType)
    const connected = room.connectedPlayers()
    const limits = room.gameInstance.getPlayerLimits?.()
    const { minPlayers = config.minPlayers, maxPlayers = config.maxPlayers } = limits ?? {}
    if (connected.length < minPlayers) return `Need at least ${minPlayers} connected players to start.`
    if (connected.length > maxPlayers) return `This preset supports up to ${maxPlayers} connected players.`
    const prepared = room.gameInstance.prepareRound?.(message)
    if (prepared?.error) return prepared.error
    room.startRound(connected)
    room.gameInstance.initializeGame(prepared)
    room.gamePhase = config.phase
    room.gameInstance.onRoundStarted?.()
    publishRoom(room.code)
    for (const player of connected) sendRole(room, player)
  }

  return (connectionId, message) => {
    const client = clients.get(connectionId)
    if (!client) return
    const send = data => sendMessage(connectionId, data)
    const error = (message, code) => send({ type: 'error', message, code })
    if (!message || typeof message.type !== 'string') return error('Invalid message format.')

    const { playerId } = client
    if (['createRoom', 'joinRoom', 'reconnectToRoom'].includes(message.type)) {
      if (client.roomCode) return error('Leave your current room first.')
      client.wordChainDraftEvents = message.wordChainDraftEvents === true
      if (message.type === 'reconnectToRoom') {
        const room = rooms.get(message.roomCode)
        const match = room?.gameType === message.expectedGameType && room.reconnectPlayer(connectionId, message.reconnectToken)
        if (!match) return error('Your room session has expired. Join the room again to continue.', 'sessionExpired')
        const oldClient = clients.get(match.oldConnectionId)
        if (oldClient) {
          Object.assign(oldClient, { roomCode: null, playerId: null })
          oldClient.ws.close(1000, 'Session moved')
        }
        return attach(connectionId, room, match.player, 'reconnected')
      }

      const profile = readProfile(message)
      if (profile.error) return error(profile.error)
      const { name, icon } = profile
      if (message.type === 'createRoom') {
        const config = getGameConfig(message.gameType)
        if (!config) return error('Unsupported game type.')
        const room = new Room(generateRoomCode(rooms), message.gameType)
        room.gameInstance = new config.Game(room, publishRoom)
        rooms.set(room.code, room)
        return attach(connectionId, room, room.addPlayer(connectionId, name, icon), 'roomCreated')
      }

      const code = typeof message.roomCode === 'string' ? message.roomCode.trim().toUpperCase() : ''
      const room = rooms.get(code)
      if (!room) return error('Room not found. Check the code and try again.')
      const config = getGameConfig(room.gameType)
      if (message.expectedGameType && room.gameType !== message.expectedGameType) return error(`This room is for ${config.name}.`)
      if (room.players.size >= config.maxPlayers) return error('Room is full.')
      return attach(connectionId, room, room.addPlayer(connectionId, name, icon), 'roomJoined')
    }

    const room = rooms.get(client.roomCode)
    const member = room?.players.get(playerId)?.connectionId === connectionId
    if (message.type === 'submitWord') {
      const requestId = typeof message.requestId === 'string' ? message.requestId.slice(0, 64) : undefined
      const result = member && room.gameType === 'word-hunt' && room.roundPlayers.has(playerId)
        ? room.gameInstance.handleGameMessage(playerId, message)
        : { success: false, error: 'You are not playing this round.' }
      send({ type: 'wordResult', requestId, roundNumber: room?.gameState.roundNumber, ...result })
      if (result.success) publishRoom(room.code)
      return
    }
    if (!member) return error('You are not in a room.')

    if (message.type === 'leaveRoom') {
      Object.assign(client, { roomCode: null, playerId: null })
      return removeFromRoom(room, playerId)
    }

    if (['startGame', 'advancePhase', 'updateGameSettings', 'playAgain'].includes(message.type) && !room.isHost(playerId)) {
      return error('Only the host can do that.')
    }

    switch (message.type) {
      case 'sketchChat': {
        if (room.gameType !== 'sketch-party') return error('Chat is unavailable here.')
        const result = room.gameInstance.postChat(playerId, message)
        const requestId = typeof message.requestId === 'string' ? message.requestId.slice(0, 64) : undefined
        if (requestId) send({ type: 'actionResult', requestId, ...result })
        else if (!result.success) return error(result.error)
        if (result.correct) {
          publishRoom(room.code)
        } else if (result.success) {
          for (const player of room.connectedPlayers()) {
            sendMessage(player.connectionId, { type: 'sketchChatUpdate', roomCode: room.code, chat: room.gameInstance.getChat(player.id) })
          }
        }
        return
      }
      case 'updateProfile': {
        if (room.gamePhase !== 'lobby') return error('You can edit your profile in the lobby.')
        const profile = readProfile(message)
        if (profile.error) return error(profile.error)
        Object.assign(room.players.get(playerId), profile)
        return publishRoom(room.code)
      }
      case 'startGame': {
        if (room.gamePhase !== 'lobby') return error('A round has already started.')
        const issue = startRound(room, message)
        if (issue) error(issue)
        return
      }
      case 'playAgain': {
        if (room.gamePhase !== 'results') return error('Finish this round first.')
        if (room.gameType === 'imposter' && message.changeCategory !== true) {
          const issue = startRound(room)
          if (issue) error(issue)
          return
        }
        const { selectedCategory, imposterCount, wordHints } = room.gameState
        room.resetForNewGame()
        if (room.gameType === 'imposter') room.gameState = { selectedCategory, imposterCount, wordHints }
        return publishRoom(room.code)
      }
      case 'advancePhase': {
        if (room.gameType !== 'imposter') return error('This game advances automatically.')
        const { newPhase } = message
        const transition = room.gameInstance.canAdvancePhase(newPhase)
        if (!transition.canAdvance) return error(transition.error || 'Cannot advance to this phase.')
        room.gamePhase = newPhase
        room.gameInstance.onPhaseAdvanced(newPhase)
        return publishRoom(room.code)
      }
      case 'updateGameSettings': {
        if (room.gamePhase !== 'lobby' || !room.gameInstance.updateSettings) return error('Settings are unavailable here.')
        const settings = message.settings
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return error('Invalid settings.')
        const result = room.gameInstance.updateSettings(settings)
        if (!result.success) return error(result.error)
        return publishRoom(room.code)
      }
      default: {
        const canShowAlbum = room.gameType === 'doodle-relay' && message.type === 'showRelayAlbum' && room.isHost(playerId)
        const { broadcast = true, draft, sketchUpdate, ...result } = room.roundPlayers.has(playerId) || canShowAlbum
          ? room.gameInstance.handleGameMessage(playerId, message)
          : { success: false, error: 'You will join the next round.' }
        if (typeof message.requestId === 'string') {
          send({ type: 'actionResult', requestId: message.requestId.slice(0, 64), ...result })
        } else if (!result.success) {
          error(result.error)
        }
        if (sketchUpdate) {
          const event = { type: 'sketchDrawingUpdate', roomCode: room.code, ...sketchUpdate }
          for (const player of room.connectedPlayers()) sendMessage(player.connectionId, event)
        } else if (result.success && broadcast) {
          if (draft !== undefined) {
            publishRoom(room.code, playerId, {
              type: 'wordChainDraftUpdate', roomCode: room.code, roundNumber: message.roundNumber, turn: message.turn, draft,
            })
          } else {
            publishRoom(room.code)
          }
        }
      }
    }
  }
}
