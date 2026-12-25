import GameSetup from '../components/GameSetup'
import ImposterActionBar from '../components/ImposterActionBar'
import TableBackdrop from '../components/TableBackdrop'
import WordHuntStats from '../components/WordHuntStats'
import { useState, useEffect, useRef } from 'react'
import { WORD_HUNT_DICTIONARY } from '../game-data/wordHuntData'
import { MIN_WORD_LENGTH, ROUND_SECONDS, calculateScore, generateBoard } from '../../../shared/wordHuntRules.mjs'
import WordHuntBoard from './word-hunt/WordHuntBoard'
import { findAllPossibleWords, findPathForWord } from './word-hunt/solveBoard'
import './word-hunt-game.css'

export default function WordHuntGame({ onBack }) {
  const [gamePhase, setGamePhase] = useState('home') // home, playing, finished
  const [board, setBoard] = useState([])
  const [foundWords, setFoundWords] = useState(new Set())
  const [score, setScore] = useState(0)
  const [displayScore, setDisplayScore] = useState(0) // Animated score for display
  const [timeRemaining, setTimeRemaining] = useState(ROUND_SECONDS)
  const [wordFeedback, setWordFeedback] = useState(null) // { word, status, points }
  const [allPossibleWords, setAllPossibleWords] = useState(null)
  const [showWordPath, setShowWordPath] = useState(null) // { word, path }
  
  const timerRef = useRef(null)
  const audioContextRef = useRef(null)
  const audioBuffersRef = useRef({})

  // Initialize Web Audio API for better mobile performance
  useEffect(() => {
    // Create audio context (must be done after user interaction on mobile)
    const initAudio = async () => {
      try {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)()
        
        // Load and decode all audio files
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
            audioBuffersRef.current[key] = await audioContextRef.current.decodeAudioData(arrayBuffer)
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
      }
    }
  }, [])

  // Animate score changes
  useEffect(() => {
    if (displayScore === score) return

    const startScore = displayScore
    const targetScore = score
    const duration = 200 // milliseconds
    const startTime = performance.now()

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      
      if (progress < 1) {
        const newScore = Math.round(startScore + (targetScore - startScore) * progress)
        setDisplayScore(newScore)
        requestAnimationFrame(animate)
      } else {
        setDisplayScore(targetScore)
      }
    }

    const animationFrame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animationFrame)
  }, [score, displayScore])

  const playDingSound = (wordLength) => {
    let bufferKey
    if (wordLength === 3) {
      bufferKey = 'word1'
    } else if (wordLength === 4) {
      bufferKey = 'word2'
    } else if (wordLength === 5) {
      bufferKey = 'word3'
    } else {
      bufferKey = 'word4'
    }
    
    if (audioContextRef.current && audioBuffersRef.current[bufferKey]) {
      const source = audioContextRef.current.createBufferSource()
      source.buffer = audioBuffersRef.current[bufferKey]
      source.connect(audioContextRef.current.destination)
      source.start(0)
    }
  }

  const playTileSelectSound = () => {
    if (audioContextRef.current && audioBuffersRef.current.tile) {
      const source = audioContextRef.current.createBufferSource()
      source.buffer = audioBuffersRef.current.tile
      source.connect(audioContextRef.current.destination)
      source.start(0)
    }
  }

  const playGameStartSound = () => {
    if (audioContextRef.current && audioBuffersRef.current.gameStart) {
      const source = audioContextRef.current.createBufferSource()
      source.buffer = audioBuffersRef.current.gameStart
      source.connect(audioContextRef.current.destination)
      source.start(0)
    }
  }

  const startRound = (nextBoard) => {
    setBoard(nextBoard)
    setFoundWords(new Set())
    setScore(0)
    setDisplayScore(0)
    setTimeRemaining(ROUND_SECONDS)
    setGamePhase('playing')
    setWordFeedback(null)
    setAllPossibleWords(null)
    setShowWordPath(null)
    playGameStartSound()
  }

  const startGame = () => startRound(generateBoard())

  const replayBoard = () => {
    if (board.length) startRound(board)
  }

  // End game early
  const endGameEarly = () => {
    setGamePhase('finished')
    setTimeRemaining(0)
  }

  // Timer
  useEffect(() => {
    if (gamePhase === 'playing' && timeRemaining > 0) {
      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            setGamePhase('finished')
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [gamePhase, timeRemaining])

  useEffect(() => {
    if (gamePhase !== 'finished' || !board.length) return

    // Let the results screen show its loading state before running the solver.
    const timer = setTimeout(() => {
      const possibleWords = findAllPossibleWords(board)
      setAllPossibleWords(possibleWords.sort((a, b) => b.length - a.length))
    }, 100)
    return () => clearTimeout(timer)
  }, [gamePhase, board])

  useEffect(() => {
    if (!showWordPath) return
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowWordPath(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [showWordPath])

  const startSelection = () => {
    if (audioContextRef.current?.state === 'suspended') audioContextRef.current.resume()
    setWordFeedback(null)
  }

  // Submit word
  const submitWord = (word) => {
    const lowerWord = word.toLowerCase()
    
    // Check if already found
    if (foundWords.has(lowerWord)) {
      setWordFeedback({ word, status: 'duplicate' })
      setTimeout(() => setWordFeedback(null), 1500)
      return
    }
    
    // Check if valid dictionary word
    if (WORD_HUNT_DICTIONARY.has(lowerWord)) {
      const points = calculateScore(word.length)
      setFoundWords(prev => new Set([...prev, lowerWord]))
      setScore(prev => prev + points)
      setWordFeedback({ word, status: 'valid', points })
      playDingSound(word.length)
      setTimeout(() => setWordFeedback(null), 1500)
    } else {
      setWordFeedback({ word, status: 'invalid' })
      setTimeout(() => setWordFeedback(null), 1500)
    }
  }

  if (gamePhase === 'home') {
    return (
      <GameSetup
        icon="hunt"
        title="Word Hunt"
        description="Find as many words as you can before time runs out."
        onBack={onBack}
        rules={<>
          <li>Swipe across adjacent tiles to form words of at least three letters.</li>
          <li>Use each tile once per word.</li>
          <li>Longer words earn more points.</li>
        </>}
        action={<button type="button" className="imposter-action" onClick={startGame}>Start Game</button>}
      >
        <dl className="game-panel game-setup-facts">
          <div><dt>Time limit</dt><dd>{ROUND_SECONDS} seconds</dd></div>
          <div><dt>Minimum length</dt><dd>{MIN_WORD_LENGTH} letters</dd></div>
        </dl>
      </GameSetup>
    )
  }

  if (gamePhase === 'finished') {
    const sortedWords = Array.from(foundWords).sort((a, b) => b.length - a.length)
    const possibleWords = allPossibleWords ?? []
    const missedWords = possibleWords.filter(word => !foundWords.has(word))
    const maxPossibleScore = possibleWords.reduce((sum, word) => sum + calculateScore(word.length), 0)

    return (
      <main className="game-screen game-screen-stack word-hunt-results-screen with-table-backdrop">
        <TableBackdrop />
        <div className="word-hunt-results">
          <div className="game-toolbar">
            <button
              type="button"
              onClick={onBack}
              className="page-back"
            >
              ← Games
            </button>
            <span className="word-hunt-brand">Word Hunt</span>
          </div>

          <header className="word-hunt-results-header">
            <h1>Game Over!</h1>
            <p>Nice hunting! Here’s how you did.</p>
          </header>

          {allPossibleWords === null ? (
            <div className="word-hunt-panel word-hunt-calculating" role="status">
              <span className="word-hunt-spinner" aria-hidden="true" />
              <p>Calculating all possible words…</p>
            </div>
          ) : (
            <>
              <dl className="word-hunt-panel word-hunt-scorecard">
                <div>
                  <dt>Final Score</dt>
                  <dd>
                    {score === 0 ? '0000' : score.toLocaleString()}
                    <small>Max possible: {maxPossibleScore.toLocaleString()}</small>
                  </dd>
                </div>
                <div>
                  <dt>Words Found</dt>
                  <dd>
                    {foundWords.size}
                    <span className="word-hunt-score-total"> / {possibleWords.length}</span>
                  </dd>
                </div>
              </dl>

              {sortedWords.length > 0 && (
                <section className="word-hunt-panel word-hunt-word-panel" aria-labelledby="word-hunt-found-title">
                  <h2 id="word-hunt-found-title">Your Words</h2>
                  <ul className="word-hunt-word-list">
                    {sortedWords.map(word => (
                      <li key={word} className="word-hunt-word">
                        <span>{word.toUpperCase()}</span>
                        <span className="word-hunt-word-points">+{calculateScore(word.length)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {missedWords.length > 0 && (
                <details className="word-hunt-panel word-hunt-missed">
                  <summary>
                    <span>Missed Words</span>
                    <span className="word-hunt-count">{missedWords.length}</span>
                  </summary>
                  <div className="word-hunt-missed-body">
                    <p>Tap a word to see its path on the board.</p>
                    <ul className="word-hunt-word-list">
                      {missedWords.map(word => (
                        <li key={word}>
                          <button
                            type="button"
                            className="word-hunt-word word-hunt-word-button"
                            onClick={() => {
                              const path = findPathForWord(board, word)
                              setShowWordPath({ word, path })
                            }}
                          >
                            <span>{word.toUpperCase()}</span>
                            <span className="word-hunt-word-points">+{calculateScore(word.length)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              )}
            </>
          )}
        </div>

        <ImposterActionBar>
          <div className="word-hunt-results-actions">
            <button
              type="button"
              className="imposter-action"
              onClick={startGame}
            >
              Play Again
            </button>
            <button
              type="button"
              className="word-hunt-secondary"
              onClick={replayBoard}
            >
              Play Board Again
            </button>
          </div>
        </ImposterActionBar>

        {showWordPath && (
          <div
            className="word-hunt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="word-hunt-path-title"
            onClick={() => setShowWordPath(null)}
          >
            <div
              className="word-hunt-modal-card"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="word-hunt-modal-header">
                <h2 id="word-hunt-path-title">
                  {showWordPath.word.toUpperCase()}
                  <span>+{calculateScore(showWordPath.word.length)}</span>
                </h2>
                <button
                  type="button"
                  className="word-hunt-modal-close"
                  aria-label="Close word path"
                  autoFocus
                  onClick={() => setShowWordPath(null)}
                >
                  ×
                </button>
              </div>

              <div
                className="word-hunt-path-board"
                role="img"
                aria-label={`Path for ${showWordPath.word.toUpperCase()} on the board`}
              >
                {board.map((letter, index) => {
                  const isInPath = showWordPath.path.includes(index)
                  const pathIndex = showWordPath.path.indexOf(index)

                  return (
                    <div
                      key={index}
                      className={`word-hunt-path-tile${isInPath ? ' is-in-path' : ''}`}
                      aria-hidden="true"
                    >
                      {letter}
                      {isInPath && (
                        <span className="word-hunt-path-order">{pathIndex + 1}</span>
                      )}
                    </div>
                  )
                })}
              </div>

              <button
                type="button"
                className="imposter-action"
                onClick={() => setShowWordPath(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </main>
    )
  }

  // Playing phase
  return (
    <div className="game-screen game-screen-stack">
      <div className="game-toolbar">
        <button onClick={onBack} className="page-back">← Games</button>
        <button onClick={endGameEarly} className="page-back">End Game</button>
      </div>

      <WordHuntStats wordCount={foundWords.size} score={displayScore} secondsRemaining={timeRemaining} />

      <WordHuntBoard
        board={board}
        foundWords={foundWords}
        feedback={wordFeedback}
        onSelectionStart={startSelection}
        onTileSelect={playTileSelectSound}
        onSubmit={submitWord}
      />
    </div>
  )
}
