import { useState, useEffect, useEffectEvent, useRef } from 'react'
import GameSetup from '../components/GameSetup'
import { words, allowed } from '../../../shared/wordleData.mjs'
import { scoreWordleGuess } from '../../../shared/wordleRules.mjs'
import WordleBoard from './wordle/WordleBoard'

function WordleResultsModal({ won, guessesCount, targetWord, onPlayAgain, onClose }) {
  const triesLabel = `${guessesCount} ${guessesCount === 1 ? 'try' : 'tries'}`
  const cardRef = useRef(null)

  useEffect(() => {
    cardRef.current?.focus()
  }, [])

  return (
    <div className="wordle-results-backdrop" onClick={onClose}>
      <section
        ref={cardRef}
        tabIndex={-1}
        className="wordle-results-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wordle-results-title"
        aria-describedby="wordle-results-description"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="wordle-results-close"
          aria-label="Close results and view board"
          onClick={onClose}
        >
          ×
        </button>

        <header className="wordle-results-header">
          <span className="wordle-results-kicker">Wordle</span>
          <h2 id="wordle-results-title">{won ? 'You Won!' : 'Game Over!'}</h2>
          <p id="wordle-results-description">
            {won ? `You solved it in ${triesLabel}.` : `Out of tries! The word was:`}
          </p>
        </header>

        <div
          className={`wordle-results-word ${won ? 'is-win' : 'is-loss'}`}
          role="img"
          aria-label={`The word was ${targetWord}`}
        >
          {targetWord.split('').map((letter, index) => (
            <span key={index} className="wordle-result-tile" aria-hidden="true">
              {letter}
            </span>
          ))}
        </div>

        <dl className="wordle-results-stats">
          <div>
            <dt>Guesses</dt>
            <dd>{guessesCount} <span>/ 6</span></dd>
          </div>
          <div>
            <dt>Result</dt>
            <dd>{won ? 'Won' : 'Lost'}</dd>
          </div>
        </dl>

        <button
          type="button"
          className="imposter-action wordle-results-play"
          onClick={onPlayAgain}
        >
          Play Again
        </button>
      </section>
    </div>
  )
}

export default function WordleGame({ onBack }) {
  const [gamePhase, setGamePhase] = useState('home')
  const [targetWord, setTargetWord] = useState('')
  const [guesses, setGuesses] = useState([])
  const [currentGuess, setCurrentGuess] = useState('')
  const [gameStatus, setGameStatus] = useState('playing') // playing, won, lost
  const [invalidWord, setInvalidWord] = useState(false)
  const [showPopup, setShowPopup] = useState(false)
  const [poppingCells, setPoppingCells] = useState(() => new Set())

  const initGame = () => {
    const word = words[Math.floor(Math.random() * words.length)].toUpperCase()
    setTargetWord(word)
    setGuesses([])
    setCurrentGuess('')
    setGameStatus('playing')
    setGamePhase('playing')
    setPoppingCells(new Set())
  }

  const finishPop = (column) => {
    setPoppingCells(prev => {
      if (!prev.has(column)) return prev
      const next = new Set(prev)
      next.delete(column)
      return next
    })
  }

  const typeLetter = (letter) => {
    if (gameStatus !== 'playing' || currentGuess.length >= 5) return
    setPoppingCells(prev => new Set(prev).add(currentGuess.length))
    setCurrentGuess(prev => prev.length < 5 ? prev + letter : prev)
  }

  const deleteLetter = () => {
    if (gameStatus !== 'playing' || currentGuess.length === 0) return
    finishPop(currentGuess.length - 1)
    setCurrentGuess(prev => prev.slice(0, -1))
  }

  const handleGuess = () => {
    if (currentGuess.length !== 5) return
    setPoppingCells(new Set())

    // Check if word exists in dictionary
    if (!allowed.has(currentGuess.toLowerCase())) {
      setInvalidWord(true)
      setTimeout(() => setInvalidWord(false), 500)
      return
    }

    const newGuesses = [...guesses, currentGuess]
    setGuesses(newGuesses)

    if (currentGuess === targetWord) {
      setGameStatus('won')
      setShowPopup(true)
    } else if (newGuesses.length >= 6) {
      setGameStatus('lost')
      setShowPopup(true)
    }

    setCurrentGuess('')
  }

  const handleKeyPress = useEffectEvent((e) => {
    if (gamePhase !== 'playing' || gameStatus !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return

    const key = e.key.toUpperCase()

    if (key === 'ENTER') {
      if (e.target instanceof HTMLElement && e.target.closest('button') && !e.target.closest('.wordle-keyboard')) return
      e.preventDefault()
      handleGuess()
      return
    }

    if (key === 'BACKSPACE') {
      deleteLetter()
      return
    }

    if (/^[A-Z]$/.test(key)) {
      typeLetter(key)
    }
  })

  useEffect(() => {
    const onKeyDown = event => handleKeyPress(event)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!showPopup) return
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowPopup(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [showPopup])

  if (gamePhase === 'home') {
    return (
      <GameSetup
        icon="wordle"
        title="Wordle"
        description="Guess the five-letter word in six tries."
        onBack={onBack}
        rules={<>
          <li>Enter a five-letter word and submit it.</li>
          <li>Use the tile colors to narrow down your next guess.</li>
          <li>Find the word within six tries.</li>
        </>}
        action={<button type="button" className="imposter-action" onClick={initGame}>Start Game</button>}
      >
        <ul className="game-panel game-setup-legend" aria-label="Tile colors">
          <li><span className="bg-green-700 text-white" aria-hidden="true">A</span>Right letter, right spot</li>
          <li><span className="bg-yellow-500 text-black" aria-hidden="true">B</span>Right letter, wrong spot</li>
          <li><span className="bg-gray-600 text-white" aria-hidden="true">C</span>Letter isn’t in the word</li>
        </ul>
      </GameSetup>
    )
  }

  if (gamePhase === 'playing') {
    return (
      <div className="game-screen game-screen-stack wordle-screen">
        <div className="game-toolbar">
          <button onClick={onBack} className="page-back">← Games</button>
          {gameStatus !== 'playing' && !showPopup && (
            <button onClick={initGame} className="page-back">Play Again</button>
          )}
        </div>

        <h1 className="wordle-title">Wordle</h1>

        <WordleBoard
          guesses={guesses.map(word => ({ word, marks: scoreWordleGuess(word, targetWord) }))}
          draft={currentGuess}
          disabled={gameStatus !== 'playing'}
          onLetter={typeLetter}
          onDelete={deleteLetter}
          onSubmit={handleGuess}
          invalid={invalidWord}
          poppingCells={poppingCells}
          onPop={finishPop}
        />

        {/* Results Modal */}
        {showPopup && gameStatus !== 'playing' && (
          <WordleResultsModal
            won={gameStatus === 'won'}
            guessesCount={guesses.length}
            targetWord={targetWord}
            onPlayAgain={initGame}
            onClose={() => setShowPopup(false)}
          />
        )}

      </div>
    )
  }
}
