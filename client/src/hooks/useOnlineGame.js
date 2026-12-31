import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { randomAnimalCharacter, toAnimalCharacter } from '../../../shared/animalCharacters.mjs'
import { applySketchOperation } from '../../../shared/sketchPartyRules.mjs'
import { useWebSocket } from './useWebSocket'

const nameKey = 'partybox-player-name'
const iconKey = 'partybox-player-icon'

function readSession(key) {
  try {
    const session = JSON.parse(localStorage.getItem(key) ?? 'null')
    return typeof session?.code === 'string' && typeof session.reconnectToken === 'string' ? session : null
  } catch {
    return null
  }
}

function readProfile() {
  const name = localStorage.getItem(nameKey)?.trim().slice(0, 20) ?? ''
  const savedIcon = localStorage.getItem(iconKey)
  return { name, icon: savedIcon ? toAnimalCharacter(savedIcon) : randomAnimalCharacter() }
}

export function useOnlineGame(gameType) {
  const { roomCode: codeParam } = useParams()
  const wordChainDraftEvents = gameType === 'word-chain'
  const urlRoomCode = codeParam?.trim().toUpperCase() ?? ''
  const sessionKey = `partybox-room-session-${gameType}`
  const [room, setRoom] = useState(null)
  const [playerId, setPlayerId] = useState(null)
  const [profile, setProfile] = useState(readProfile)
  const [isRestoring, setIsRestoring] = useState(false)
  const [isEntering, setIsEntering] = useState(false)
  const [roomError, setRoomError] = useState(null)
  const enteringRef = useRef(false)
  const sessionRef = useRef(null)
  const playerRef = useRef(null)
  const profileRef = useRef(profile)
  const { connectionStatus: socketStatus, error, connect, disconnect, sendMessage, onMessage } = useWebSocket()

  useEffect(() => {
    function finishEntering() {
      enteringRef.current = false
      setIsEntering(false)
    }

    function applyRoom(roomState) {
      const withCharacter = player => ({ ...player, icon: toAnimalCharacter(player.icon) })
      const players = roomState.players.map(withCharacter)
      const roundPlayers = roomState.roundPlayers.map(withCharacter)
      const own = players.find(player => player.id === playerRef.current)
      if (own) {
        const { icon } = own
        const previous = profileRef.current
        if (previous.name !== own.name || previous.icon !== icon) {
          const next = { name: own.name, icon }
          profileRef.current = next
          localStorage.setItem(nameKey, next.name)
          setProfile(next)
        }
        if (localStorage.getItem(iconKey) !== icon) localStorage.setItem(iconKey, icon)
      }
      setRoom({ ...roomState, players, roundPlayers, receivedAt: Date.now() })
    }

    function acceptRoom({ roomState, reconnectToken, playerId }) {
      const session = { code: roomState.code, reconnectToken }
      sessionRef.current = session
      playerRef.current = playerId
      localStorage.setItem(sessionKey, JSON.stringify(session))
      setPlayerId(playerId)
      applyRoom(roomState)
      setIsRestoring(false)
      finishEntering()
      setRoomError(null)
    }

    const removeHandlers = [
      onMessage('connected', () => {
        finishEntering()
        const saved = sessionRef.current ?? readSession(sessionKey)
        if (saved && (!urlRoomCode || saved.code === urlRoomCode)) {
          setIsRestoring(true)
          sendMessage({ type: 'reconnectToRoom', roomCode: saved.code, reconnectToken: saved.reconnectToken, expectedGameType: gameType, wordChainDraftEvents })
        } else {
          setIsRestoring(false)
        }
      }),
      onMessage('roomCreated', acceptRoom),
      onMessage('roomJoined', acceptRoom),
      onMessage('reconnected', acceptRoom),
      onMessage('gameStateUpdate', ({ roomState }) => applyRoom(roomState)),
      onMessage('sketchChatUpdate', ({ roomCode, chat }) => {
        setRoom(current => current?.code === roomCode && current.gameType === 'sketch-party'
          ? { ...current, gameState: { ...current.gameState, chat } }
          : current)
      }),
      onMessage('sketchDrawingUpdate', ({ roomCode, match, turn, revision, operation }) => {
        setRoom(current => {
          if (current?.code !== roomCode || current.gameType !== 'sketch-party' || current.gamePhase !== 'playing') return current
          const state = current.gameState
          if (state.stage !== 'draw' || state.match !== match || state.turn !== turn || state.drawing.revision + 1 !== revision) return current
          const drawing = applySketchOperation(state.drawing, operation)
          return drawing ? { ...current, gameState: { ...state, drawing } } : current
        })
      }),
      onMessage('wordChainDraftUpdate', ({ roomCode, roundNumber, turn, draft }) => {
        setRoom(current => {
          if (current?.code !== roomCode || current.gameType !== 'word-chain' || current.gamePhase !== 'playing') return current
          const { gameState } = current
          if (gameState.roundNumber !== roundNumber || gameState.turn !== turn || gameState.draft === draft) return current
          return { ...current, gameState: { ...gameState, draft } }
        })
      }),
      onMessage('error', ({ message, code }) => {
        finishEntering()
        if (code === 'sessionExpired') {
          localStorage.removeItem(sessionKey)
          sessionRef.current = null
          playerRef.current = null
          setRoom(null)
          setPlayerId(null)
          setIsRestoring(false)
        }
        setRoomError(message)
      }),
    ]

    const timer = setTimeout(connect, 0)
    return () => {
      clearTimeout(timer)
      removeHandlers.forEach(remove => remove())
      disconnect()
    }
  }, [connect, disconnect, gameType, onMessage, sendMessage, sessionKey, urlRoomCode, wordChainDraftEvents])

  const connectionStatus = socketStatus === 'connected' && isRestoring ? 'reconnecting' : socketStatus
  const isConnected = connectionStatus === 'connected'
  const activeRoom = !urlRoomCode || room?.code === urlRoomCode ? room : null
  const players = activeRoom?.players ?? []
  const isHost = players.some(player => player.id === playerId && player.isHost)

  function enterRoom({ mode, code, name, icon }) {
    if (!isConnected || enteringRef.current) return
    setRoomError(null)
    const player = { playerName: name, playerIcon: icon, wordChainDraftEvents }
    const message = mode === 'create'
      ? { type: 'createRoom', gameType, ...player }
      : { type: 'joinRoom', roomCode: code, expectedGameType: gameType, ...player }
    if (sendMessage(message)) {
      enteringRef.current = true
      setIsEntering(true)
    }
  }

  const leaveRoom = () => {
    sendMessage({ type: 'leaveRoom' })
    if (sessionRef.current) localStorage.removeItem(sessionKey)
    sessionRef.current = null
    playerRef.current = null
  }

  return {
    gamePhase: activeRoom?.gamePhase ?? 'entry',
    roomCode: activeRoom?.code ?? '',
    receivedAt: activeRoom?.receivedAt,
    players,
    playerId,
    profile,
    isHost,
    isInRound: activeRoom?.roundPlayers.some(player => player.id === playerId) ?? false,
    roundPlayers: activeRoom?.roundPlayers ?? [],
    gameState: activeRoom?.gameState ?? {},
    urlRoomCode,
    connectionStatus,
    wsError: roomError ?? error,
    isConnected,
    isEntering: isConnected && isEntering,
    enterRoom,
    leaveRoom,
    updateProfile: ({ name, icon }) => sendMessage({ type: 'updateProfile', playerName: name, playerIcon: icon }),
    startGame: () => sendMessage({ type: 'startGame' }),
    updateGameSettings: settings => sendMessage({ type: 'updateGameSettings', settings }),
    sendMessage,
    onMessage,
    clearError: () => setRoomError(null),
    retryConnection: () => { setRoomError(null); connect() },
  }
}
