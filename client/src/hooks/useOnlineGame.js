import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useWebSocket } from './useWebSocket'

const nameKey = 'partybox-player-name'

function readSession(key) {
  try {
    const session = JSON.parse(localStorage.getItem(key) ?? 'null')
    return typeof session?.code === 'string' && typeof session.reconnectToken === 'string' ? session : null
  } catch {
    return null
  }
}

export function useOnlineGame(gameType) {
  const { roomCode: codeParam } = useParams()
  const urlRoomCode = codeParam?.trim().toUpperCase() ?? ''
  const sessionKey = `partybox-room-session-${gameType}`
  const [entryPhase, setGamePhase] = useState('createJoinRoom')
  const [room, setRoom] = useState(null)
  const [playerId, setPlayerId] = useState(null)
  const [pendingRoomCode, setPendingRoomCode] = useState('')
  const [pendingIsHost, setPendingIsHost] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const [roomError, setRoomError] = useState(null)
  const autoJoinAttempted = useRef(null)
  const sessionRef = useRef(null)
  const { connectionStatus: socketStatus, error, connect, disconnect, sendMessage, onMessage } = useWebSocket()

  useEffect(() => {
    const acceptRoom = ({ roomState, reconnectToken, playerId }) => {
      const session = { code: roomState.code, reconnectToken }
      sessionRef.current = session
      localStorage.setItem(sessionKey, JSON.stringify(session))
      const ownPlayer = roomState.players.find(player => player.id === playerId)
      if (ownPlayer) localStorage.setItem(nameKey, ownPlayer.name)
      setPlayerId(playerId)
      setRoom({ ...roomState, receivedAt: Date.now() })
      setIsRestoring(false)
      setRoomError(null)
    }

    const removeHandlers = [
      onMessage('connected', () => {
        const saved = sessionRef.current ?? readSession(sessionKey)
        if (saved && (!urlRoomCode || saved.code === urlRoomCode)) {
          setIsRestoring(true)
          sendMessage({ type: 'reconnectToRoom', roomCode: saved.code, reconnectToken: saved.reconnectToken, expectedGameType: gameType })
        } else if (urlRoomCode && autoJoinAttempted.current !== urlRoomCode) {
          autoJoinAttempted.current = urlRoomCode
          setPendingRoomCode(urlRoomCode)
          setPendingIsHost(false)
          setGamePhase('enterName')
          const name = localStorage.getItem(nameKey)?.trim()
          if (name) sendMessage({ type: 'joinRoom', roomCode: urlRoomCode, playerName: name, expectedGameType: gameType })
        }
      }),
      onMessage('roomCreated', acceptRoom),
      onMessage('roomJoined', acceptRoom),
      onMessage('reconnected', acceptRoom),
      onMessage('gameStateUpdate', ({ roomState }) => setRoom({ ...roomState, receivedAt: Date.now() })),
      onMessage('error', ({ message, code }) => {
        if (code === 'sessionExpired') {
          const previousCode = sessionRef.current?.code ?? readSession(sessionKey)?.code
          localStorage.removeItem(sessionKey)
          sessionRef.current = null
          setRoom(null)
          setPlayerId(null)
          setIsRestoring(false)
          setPendingIsHost(false)
          setPendingRoomCode(urlRoomCode || previousCode || '')
          setGamePhase(urlRoomCode ? 'enterName' : 'createJoinRoom')
          autoJoinAttempted.current = urlRoomCode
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
  }, [connect, disconnect, gameType, onMessage, sendMessage, sessionKey, urlRoomCode])

  const connectionStatus = socketStatus === 'connected' && isRestoring ? 'reconnecting' : socketStatus
  const isConnected = connectionStatus === 'connected'
  const activeRoom = !urlRoomCode || room?.code === urlRoomCode ? room : null
  const players = activeRoom?.players ?? []
  const isHost = players.some(player => player.id === playerId && player.isHost)

  const createRoomWithoutName = () => {
    setRoomError(null)
    setPendingRoomCode('')
    setPendingIsHost(true)
    setGamePhase('enterName')
  }

  const joinRoomWithoutName = code => {
    setRoomError(null)
    setPendingRoomCode(code)
    setPendingIsHost(false)
    setGamePhase('enterName')
  }

  const enterNameAndJoinRoom = playerName => {
    setRoomError(null)
    if (pendingIsHost) sendMessage({ type: 'createRoom', gameType, playerName })
    else if (pendingRoomCode) sendMessage({ type: 'joinRoom', roomCode: pendingRoomCode, playerName, expectedGameType: gameType })
  }

  const leaveRoom = () => {
    sendMessage({ type: 'leaveRoom' })
    localStorage.removeItem(sessionKey)
    sessionRef.current = null
  }

  return {
    gamePhase: activeRoom?.gamePhase ?? entryPhase,
    setGamePhase,
    roomCode: activeRoom?.code ?? '',
    receivedAt: activeRoom?.receivedAt,
    players,
    playerId,
    isHost,
    isInRound: activeRoom?.roundPlayers.some(player => player.id === playerId) ?? false,
    roundPlayers: activeRoom?.roundPlayers ?? [],
    gameState: activeRoom?.gameState ?? {},
    pendingRoomCode,
    pendingIsHost,
    urlRoomCode,
    connectionStatus,
    wsError: roomError ?? error,
    isConnected,
    createRoomWithoutName,
    joinRoomWithoutName,
    enterNameAndJoinRoom,
    leaveRoom,
    startGame: () => sendMessage({ type: 'startGame' }),
    updateGameSettings: settings => sendMessage({ type: 'updateGameSettings', settings }),
    sendMessage,
    onMessage,
    clearError: () => setRoomError(null),
    retryConnection: () => { setRoomError(null); connect() },
  }
}
