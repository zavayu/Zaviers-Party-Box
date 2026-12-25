import WordHuntStats from '../components/WordHuntStats'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOnlineGame } from '../hooks/useOnlineGame'
import OnlineGameLobby from '../components/online/OnlineGameLobby'
import CreateJoinRoom, { OnlineRoomStatus, OnlineWaitingRoom } from '../components/online/CreateJoinRoom'
import EnterName from '../components/online/EnterName'
import TableBackdrop from '../components/TableBackdrop'
import { WORD_HUNT_DICTIONARY } from '../game-data/wordHuntData'

// Helper functions (copied from offline version)
const getAdjacentIndices = (index) => {
  const row = Math.floor(index / 4)
  const col = index % 4
  const adjacent = []

  for (let r = row - 1; r <= row + 1; r++) {
    for (let c = col - 1; c <= col + 1; c++) {
      if (r >= 0 && r < 4 && c >= 0 && c < 4) {
        const adjIndex = r * 4 + c
        if (adjIndex !== index) adjacent.push(adjIndex)
      }
    }
  }

  return adjacent
}

const getTileCenter = (index) => {
  const row = Math.floor(index / 4)
  const col = index % 4
  return {
    x: col * 100 + 50, // assuming 100% width divided by 4
    y: row * 100 + 50
  }
}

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
  const serverSeconds = gameState.timeRemaining ?? 80
  const roomStarted = gamePhase === 'playing' || gamePhase === 'results'
  const [clock, setClock] = useState(null)
  const [selectedPath, setSelectedPath] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const pending = useRef(new Map())
  const requestSequence = useRef(0)
  const feedbackRef = useRef(null)
  const feedbackTimer = useRef(null)
  const boardRef = useRef(null)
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
    feedbackRef.current = next
    setFeedback(next)
    if (next && next.status !== 'pending') feedbackTimer.current = setTimeout(() => {
      feedbackRef.current = null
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
      if (submission.roundNumber !== roundNumber) return
      if (message.success) playSound(`word${Math.min(4, submission.word.length - 2)}`)
      if (feedbackRef.current?.id !== submission.id) return
      showFeedback({ ...submission, status: message.success ? 'valid' : 'invalid', points: message.points, message: message.error })
    })
    const removeConnected = onMessage('connected', () => {
      submissions.clear()
      setSelectedPath([])
      setIsDragging(false)
      showFeedback(null)
    })
    const removeRoomUpdate = onMessage('gameStateUpdate', ({ roomState }) => {
      if (roomState.gamePhase !== 'playing') {
        setSelectedPath([])
        setIsDragging(false)
      }
    })
    return () => {
      removeWordResult()
      removeConnected()
      removeRoomUpdate()
    }
  }, [onMessage, playSound, roundNumber, showFeedback])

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

  // Touch/mouse handlers for board interaction
  const handlePointerDown = (e, index) => {
    e.preventDefault()

    if (!canSubmit) return

    // Resume audio context on first user interaction
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume()
    }

    setIsDragging(true)
    setSelectedPath([index])
    showFeedback(null)
    playSound('tile')
  }

  const handlePointerMove = (e) => {
    if (!isDragging || !boardRef.current || !canSubmit) return

    const tiles = boardRef.current.querySelectorAll('[data-tile-index]')
    const point = { x: e.clientX, y: e.clientY }
    const lastIndex = selectedPath[selectedPath.length - 1]
    const adjacentIndices = getAdjacentIndices(lastIndex)

    let selectedIndex = null
    const bufferPercent = 0.15

    // Check if pointer is over any tile
    for (const tile of tiles) {
      const rect = tile.getBoundingClientRect()
      const bufferX = rect.width * bufferPercent
      const bufferY = rect.height * bufferPercent

      if (
        point.x >= rect.left + bufferX &&
        point.x <= rect.right - bufferX &&
        point.y >= rect.top + bufferY &&
        point.y <= rect.bottom - bufferY
      ) {
        const index = parseInt(tile.dataset.tileIndex)
        if (!selectedPath.includes(index) && adjacentIndices.includes(index)) {
          selectedIndex = index
          break
        }
      }
    }

    // Add tile if found
    if (selectedIndex !== null && selectedPath[selectedPath.length - 1] !== selectedIndex) {
      setSelectedPath(prev => {
        if (prev.includes(selectedIndex)) return prev
        return [...prev, selectedIndex]
      })
      playSound('tile')
      if (navigator.vibrate) navigator.vibrate(10)
    }
  }

  const handlePointerUp = () => {
    if (!isDragging) return

    setIsDragging(false)

    if (selectedPath.length >= 3) {
      const word = selectedPath.map(i => board[i]).join('')
      submitWord(word, selectedPath)
    }

    setSelectedPath([])
  }

  const submitWord = (word, path) => {
    if (!canSubmit) return
    const lowerWord = word.toLowerCase()
    if ([...pending.current.values()].some(item => item.word === lowerWord && item.roundNumber === roundNumber)) return
    if (foundWords.has(lowerWord)) {
      showFeedback({ roundNumber, word, status: 'duplicate', message: 'Already used' })
    } else if (!WORD_HUNT_DICTIONARY.has(lowerWord)) {
      showFeedback({ roundNumber, word, status: 'invalid', message: 'Not a word' })
    } else {
      const id = String(++requestSequence.current)
      const submission = { id, word: lowerWord, roundNumber }
      if (!sendMessage({ type: 'submitWord', word: lowerWord, path, requestId: id, roundNumber })) return
      pending.current.set(id, submission)
      showFeedback({ ...submission, status: 'pending' })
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

            {/* Word Feedback */}
            <div className="h-14 flex items-center justify-center" aria-live="polite">
              <div
                className={`rounded-lg px-4 font-bold text-lg tracking-wider transition-all duration-200
                  ${selectedPath.length || wordFeedback ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'}
                  ${(() => {
                    if (selectedPath.length) return 'bg-gray-800 text-white'
                    if (!wordFeedback) return 'bg-gray-800 text-gray-200'
                    if (wordFeedback.status === 'pending') return 'bg-gray-800 text-white'
                    if (wordFeedback.status === 'valid') return 'bg-green-600 text-white'
                    if (wordFeedback.status === 'duplicate') return 'bg-yellow-400 text-gray-900'
                    return 'bg-red-600 text-white'
                  })()}`}
              >
                {selectedPath.length
                  ? selectedPath.map(i => board[i]).join('')
                  : wordFeedback
                    ? wordFeedback.status === 'valid'
                      ? `${wordFeedback.word.toUpperCase()} (+${wordFeedback.points})`
                      : `${wordFeedback.word.toUpperCase()} · ${wordFeedback.status === 'pending' ? 'Checking…' : wordFeedback.message}`
                    : ' '}
              </div>
            </div>

            {/* Game Board */}
            {board.length > 0 && (
              <div
                ref={boardRef}
                className="relative w-full aspect-square bg-gray-800 rounded-2xl p-2 select-none"
                style={{ touchAction: 'none' }}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
                {/* SVG for connecting lines */}
                {selectedPath.length > 1 && (() => {
                  let lineColor = '#3B82F6' // Blue - default
                  if (selectedPath.length >= 3) {
                    const currentWord = selectedPath.map(i => board[i]).join('').toLowerCase()
                    if (foundWords.has(currentWord)) {
                      lineColor = '#EAB308' // Yellow - already used
                    } else if (WORD_HUNT_DICTIONARY.has(currentWord)) {
                      lineColor = '#16A34A' // Green - valid word
                    }
                  }

                  return (
                    <svg className="absolute inset-0 pointer-events-none z-10" style={{ width: '100%', height: '100%' }}>
                      {selectedPath.slice(0, -1).map((fromIndex, i) => {
                        const toIndex = selectedPath[i + 1]
                        const from = getTileCenter(fromIndex)
                        const to = getTileCenter(toIndex)
                        return (
                          <line
                            key={`${fromIndex}-${toIndex}`}
                            x1={`${from.x / 4}%`}
                            y1={`${from.y / 4}%`}
                            x2={`${to.x / 4}%`}
                            y2={`${to.y / 4}%`}
                            stroke={lineColor}
                            strokeWidth="8"
                            strokeLinecap="round"
                          />
                        )
                      })}
                    </svg>
                  )
                })()}

                {/* Grid */}
                <div className="grid grid-cols-4 gap-2 sm:gap-3 h-full">
                  {board.map((letter, index) => {
                    const isSelected = selectedPath.includes(index)

                    let tileColor = 'game-letter-tile'
                    if (isSelected && selectedPath.length >= 3) {
                      const currentWord = selectedPath.map(i => board[i]).join('').toLowerCase()
                      if (foundWords.has(currentWord)) {
                        tileColor = 'bg-yellow-500 text-gray-900'
                      } else if (WORD_HUNT_DICTIONARY.has(currentWord)) {
                        tileColor = 'bg-green-600 text-white'
                      } else {
                        tileColor = 'bg-blue-600 text-white'
                      }
                    } else if (isSelected) {
                      tileColor = 'bg-blue-600 text-white'
                    }

                    return (
                      <div
                        key={index}
                        data-tile-index={index}
                        onPointerDown={(e) => handlePointerDown(e, index)}
                        className={`
                          relative flex items-center justify-center rounded-xl font-black text-3xl
                          transition-all duration-150 cursor-pointer select-none
                          ${isSelected ? 'scale-105 shadow-xl z-10' : 'scale-100 shadow-md'}
                          ${tileColor}
                          ${!canSubmit ? 'opacity-50 cursor-not-allowed' : ''}
                        `}
                        style={{ touchAction: 'none' }}
                      >
                        {letter}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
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
