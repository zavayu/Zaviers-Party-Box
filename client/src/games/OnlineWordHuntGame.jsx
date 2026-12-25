import WordHuntStats from '../components/WordHuntStats'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOnlineGame } from '../hooks/useOnlineGame'
import OnlineGameLobby from '../components/online/OnlineGameLobby'
import CreateJoinRoom, { OnlineRoomStatus, OnlineWaitingRoom } from '../components/online/CreateJoinRoom'
import EnterName from '../components/online/EnterName'
import TableBackdrop from '../components/TableBackdrop'
import { WORD_HUNT_DICTIONARY } from '../game-data/wordHuntData'
import { ROUND_SECONDS } from '../../../shared/wordHuntRules.mjs'
import WordHuntBoard from './word-hunt/WordHuntBoard'

function OnlineWordHuntGame() {
  const navigate = useNavigate()
  const {
    gamePhase,
    setGamePhase,
    roomCode,
    players,
    playerId,
    gameState,
    isInRound,
    isHost,
    connectionStatus,
    wsError,
    isConnected,
    createRoomWithoutName,
    joinRoomWithoutName,
    enterNameAndJoinRoom,
    leaveRoom,
    startGame,
    sendMessage,
    onMessage,
    clearError,
    urlRoomCode,
    retryConnection,
    pendingRoomCode,
    pendingIsHost
  } = useOnlineGame('word-hunt')

  const board = gameState.board ?? []
  const score = gameState.playerScore?.score ?? 0
  const foundWords = new Set(gameState.playerScore?.foundWords ?? [])
  const allPlayerScores = gameState.allPlayerScores ?? {}
  const roundNumber = gameState.roundNumber
  const isGameActive = Boolean(gameState.isGameActive)
  const serverSeconds = gameState.timeRemaining ?? ROUND_SECONDS
  const roomStarted = gamePhase === 'playing' || gamePhase === 'results'
  const [clock, setClock] = useState(null)
  const [boardSession, setBoardSession] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const pending = useRef(new Map())
  const requestSequence = useRef(0)
  const feedbackRequestId = useRef(null)
  const feedbackTimer = useRef(null)
  const audioContextRef = useRef(null)
  const audioBuffersRef = useRef({})
  const timeRemaining = clock && clock.roundNumber === roundNumber ? Math.min(serverSeconds, clock.seconds) : serverSeconds
  const wordFeedback = feedback?.roundNumber === roundNumber ? feedback : null
  const canSubmit = isGameActive && isConnected && timeRemaining > 0

  const playSound = useCallback(key => {
    const context = audioContextRef.current
    const buffer = audioBuffersRef.current[key]
    if (context?.state === 'running' && buffer) {
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      source.start(0)
    }
  }, [])

  const showFeedback = useCallback(next => {
    clearTimeout(feedbackTimer.current)
    setFeedback(next)
    if (next) feedbackTimer.current = setTimeout(() => {
      setFeedback(null)
    }, 1500)
  }, [])

  // Initialize Web Audio API for better mobile performance
  useEffect(() => {
    const initAudio = async () => {
      try {
        const context = new (window.AudioContext || window.webkitAudioContext)()
        audioContextRef.current = context

        const audioFiles = {
          word1: '/sounds/word1.wav',
          word2: '/sounds/word2.wav',
          word3: '/sounds/word3.wav',
          word4: '/sounds/word4.wav',
          tile: '/sounds/tile.wav',
          gameStart: '/sounds/entrance.wav'
        }

        for (const [key, url] of Object.entries(audioFiles)) {
          try {
            const response = await fetch(url)
            const arrayBuffer = await response.arrayBuffer()
            if (audioContextRef.current !== context) return
            audioBuffersRef.current[key] = await context.decodeAudioData(arrayBuffer)
          } catch (error) {
            console.log(`Failed to load ${key}:`, error)
          }
        }
      } catch (error) {
        console.log('Web Audio API not supported:', error)
      }
    }

    initAudio()

    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close()
        audioContextRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!isGameActive) return
    playSound('gameStart')
  }, [isGameActive, playSound])

  useEffect(() => {
    if (!isGameActive) return
    const expiresAt = performance.now() + serverSeconds * 1000
    const timer = setInterval(() => {
      setClock({ roundNumber, seconds: Math.max(0, Math.ceil((expiresAt - performance.now()) / 1000)) })
    }, 250)
    return () => clearInterval(timer)
  }, [isGameActive, roundNumber, serverSeconds])

  useEffect(() => {
    const submissions = pending.current
    const removeWordResult = onMessage('wordResult', message => {
      const submission = submissions.get(message.requestId)
      if (!submission) return
      submissions.delete(message.requestId)
      if (!isGameActive || submission.roundNumber !== roundNumber) return
      if (message.success) playSound(`word${Math.min(4, submission.word.length - 2)}`)
      if (feedbackRequestId.current !== message.requestId) return
      feedbackRequestId.current = null
      showFeedback({ ...submission, status: message.success ? 'valid' : 'invalid', points: message.points })
    })
    const removeConnected = onMessage('connected', () => {
      submissions.clear()
      feedbackRequestId.current = null
      setBoardSession(session => session + 1)
      showFeedback(null)
    })
    return () => {
      removeWordResult()
      removeConnected()
    }
  }, [isGameActive, onMessage, playSound, roundNumber, showFeedback])

  useEffect(() => () => clearTimeout(feedbackTimer.current), [])

  // New separated workflow actions
  const handleCreateRoomWithoutName = () => {
    createRoomWithoutName()
  }

  const handleJoinRoomWithoutName = (code) => {
    joinRoomWithoutName(code)
  }

  const handleEnterName = (name) => {
    enterNameAndJoinRoom(name)
  }

  const handleBackToCreateJoin = () => {
    setGamePhase('createJoinRoom')
  }

  const handleStartGame = () => {
    startGame()
  }

  const handlePlayAgain = () => {
    if (!isConnected || !isHost) return
    sendMessage({ type: 'playAgain' })
  }

  const handleBackToHome = () => {
    leaveRoom()
    navigate('/online')
  }

  const startSelection = () => {
    if (audioContextRef.current?.state === 'suspended') audioContextRef.current.resume()
    feedbackRequestId.current = null
    showFeedback(null)
  }

  const submitWord = (word, path) => {
    if (!canSubmit) return
    const lowerWord = word.toLowerCase()
    if ([...pending.current.values()].some(item => item.word === lowerWord && item.roundNumber === roundNumber)) return
    if (foundWords.has(lowerWord)) {
      showFeedback({ roundNumber, word, status: 'duplicate' })
    } else if (!WORD_HUNT_DICTIONARY.has(lowerWord)) {
      showFeedback({ roundNumber, word, status: 'invalid' })
    } else {
      const id = String(++requestSequence.current)
      if (!sendMessage({ type: 'submitWord', word: lowerWord, path, requestId: id, roundNumber })) return
      pending.current.set(id, { word: lowerWord, roundNumber })
      feedbackRequestId.current = id
    }
  }

  const isRoomSetup = ['createJoinRoom', 'enterName', 'lobby'].includes(gamePhase)
  return (
    <div className={`game-screen imposter-table online-screen${isRoomSetup ? ' game-setup-screen online-setup-screen with-table-backdrop' : ''}`}>
      {isRoomSetup && <TableBackdrop />}
      <div className="max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={handleBackToHome}
            className="page-back"
          >
            ← Games
          </button>
          {roomStarted && <span className="imposter-brand">Word Hunt</span>}
        </div>
        {roomStarted && (!isConnected || wsError) && (
          <div className="game-panel online-panel online-connection">
            <OnlineRoomStatus connectionStatus={connectionStatus} wsError={wsError} onClearError={clearError} onRetry={retryConnection} />
          </div>
        )}
        {gamePhase === 'playing' && !isInRound && <OnlineWaitingRoom roomCode={roomCode} />}

        {gamePhase === 'createJoinRoom' && (
          <CreateJoinRoom
            connectionStatus={connectionStatus}
            wsError={wsError}
            onCreateRoom={handleCreateRoomWithoutName}
            onJoinRoom={handleJoinRoomWithoutName}
            onClearError={clearError}
            gameTitle="Word Hunt"
            gameIcon="hunt"
            initialRoomCode={urlRoomCode}
            showCreateRoom={!urlRoomCode}
            onRetry={retryConnection}
          />
        )}

        {gamePhase === 'enterName' && (
          <EnterName
            connectionStatus={connectionStatus}
            wsError={wsError}
            onEnterName={handleEnterName}
            onBack={handleBackToCreateJoin}
            onClearError={clearError}
            gameTitle="Word Hunt"
            gameIcon="hunt"
            roomCode={pendingRoomCode}
            isCreatingRoom={pendingIsHost}
            onRetry={retryConnection}
          />
        )}

        {gamePhase === 'lobby' && (
          <OnlineGameLobby
            roomCode={roomCode}
            players={players}
            isHost={isHost}
            onStartGame={handleStartGame}
            minPlayers={2}
            gameTitle="Word Hunt"
            gameIcon="hunt"
            connectionStatus={connectionStatus}
            wsError={wsError}
            gameType="word-hunt"
            onClearError={clearError}
            onRetry={retryConnection}
          />
        )}

        {gamePhase === 'playing' && isInRound && (
          <div>
            <WordHuntStats wordCount={foundWords.size} score={score} secondsRemaining={timeRemaining} />
            {!isGameActive && <p className="text-center text-gray-300" role="status">Game starting…</p>}

            <WordHuntBoard
              key={`${roundNumber}-${boardSession}`}
              board={board}
              foundWords={foundWords}
              feedback={wordFeedback}
              canSubmit={canSubmit}
              onSelectionStart={startSelection}
              onTileSelect={() => playSound('tile')}
              onSubmit={submitWord}
            />
          </div>
        )}

        {gamePhase === 'results' && (
          <section className="imposter-peek">
            <h2>Game Over</h2>
            <div className="imposter-table-board online-panel">
              <h3>Final Scores</h3>
              <ol className="online-leaderboard" role="list">
                {Object.entries(allPlayerScores).sort(([, a], [, b]) => b.score - a.score).map(([scoredPlayerId, data], index) => (
                  <li key={scoredPlayerId} data-current={scoredPlayerId === playerId}>
                    <div className="online-score">
                      <span className="online-name"><strong>{index + 1}. {data.playerName}</strong></span>
                      <strong>{data.score.toLocaleString()}</strong>
                    </div>
                    <p className="online-status">{data.wordCount} {data.wordCount === 1 ? 'word' : 'words'}</p>
                    {data.foundWords?.length > 0 && (
                      <ul className="online-word-list" aria-label={`Words found by ${data.playerName}`}>
                        {[...data.foundWords].sort((a, b) => b.length - a.length).map(word => <li key={word}>{word.toUpperCase()}</li>)}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
              {!Object.keys(allPlayerScores).length && <p>No scores available.</p>}
              {isHost ? (
                <button type="button" className="imposter-action" onClick={handlePlayAgain} disabled={!isConnected}>Play Again</button>
              ) : (
                <p className="online-status">Waiting for the host to start another round.</p>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

export default OnlineWordHuntGame
