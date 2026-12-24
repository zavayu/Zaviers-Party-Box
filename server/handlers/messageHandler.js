import { randomInt } from 'node:crypto'
import { GameFactory } from '../games/GameFactory.js'
import { Room } from '../models/Room.js'
import { getGameConfig } from '../utils/gameRegistry.js'

const roomCodeChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

function generateRoomCode(rooms) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = Array.from({ length: 6 }, () => roomCodeChars[randomInt(roomCodeChars.length)]).join('')
    if (!rooms.has(code)) return code
  }
  throw new Error('Unable to generate a room code')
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
    publishRoom(room.code)
  }

  function startRound(room) {
    const config = getGameConfig(room.gameType)
    const connected = room.connectedPlayers()
    if (connected.length < config.minPlayers) return `Need at least ${config.minPlayers} connected players to start.`
    room.startRound(connected)
    room.gameInstance.initializeGame(room.gameState.selectedCategory)
    room.gamePhase = config.phases[1]

    if (room.gameType === 'word-hunt') room.gameInstance.startTimer()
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

      const name = typeof message.playerName === 'string' ? message.playerName.trim() : ''
      if (!name || name.length > 20) return error('Enter a name of 1 to 20 characters.')
      if (message.type === 'createRoom') {
        if (!GameFactory.isGameTypeSupported(message.gameType)) return error('Unsupported game type.')
        const room = new Room(generateRoomCode(rooms), message.gameType)
        room.gameInstance = GameFactory.createGame(room.gameType, room, publishRoom)
        rooms.set(room.code, room)
        return attach(connectionId, room, room.addPlayer(connectionId, name), 'roomCreated')
      }

      const code = typeof message.roomCode === 'string' ? message.roomCode.trim().toUpperCase() : ''
      const room = rooms.get(code)
      if (!room) return error('Room not found. Check the code and try again.')
      const config = getGameConfig(room.gameType)
      if (message.expectedGameType && room.gameType !== message.expectedGameType) return error(`This room is for ${config.name}.`)
      if (room.players.size >= config.maxPlayers) return error('Room is full.')
      return attach(connectionId, room, room.addPlayer(connectionId, name), 'roomJoined')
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
      case 'startGame': {
        if (room.gamePhase !== 'lobby') return error('A round has already started.')
        const issue = startRound(room)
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
        if (room.gameType !== 'imposter') return error('Word Hunt advances automatically.')
        const { newPhase } = message
        const transition = room.gameInstance.canAdvancePhase(newPhase)
        if (!transition.canAdvance) return error(transition.error || 'Cannot advance to this phase.')
        room.gamePhase = newPhase
        room.gameInstance.onPhaseAdvanced(newPhase)
        return publishRoom(room.code)
      }
      case 'updateGameSettings': {
        if (room.gamePhase !== 'lobby' || room.gameType !== 'imposter') return error('Settings can only be changed in the Imposter lobby.')
        const settings = message.settings
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return error('Invalid settings.')
        const { category, imposterCount, wordHints } = settings
        if (category && !room.gameInstance.getAvailableCategories().some(option => option.name === category)) return error('Invalid category selected.')
        if (imposterCount != null && (!Number.isInteger(imposterCount) || imposterCount < 1 || imposterCount > Math.max(1, room.connectedPlayers().length - 1))) {
          return error('Choose fewer imposters than connected players.')
        }
        if ('category' in settings) room.gameState.selectedCategory = category || null
        if (imposterCount != null) room.gameState.imposterCount = imposterCount
        if (typeof wordHints === 'boolean') room.gameState.wordHints = wordHints
        return publishRoom(room.code)
      }
      default: {
        if (!room.roundPlayers.has(playerId)) return error('You will join the next round.')
        const result = room.gameInstance.handleGameMessage(playerId, message)
        if (!result.success) return error(result.error)
        return publishRoom(room.code)
      }
    }
  }
}
