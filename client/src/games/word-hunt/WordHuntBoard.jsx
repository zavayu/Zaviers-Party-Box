import { useState } from 'react'
import { BOARD_WIDTH, MIN_WORD_LENGTH, wordFromPath } from '../../../../shared/wordHuntRules.mjs'
import { WORD_HUNT_DICTIONARY } from '../../game-data/wordHuntData'
import { findNextTile } from './findNextTile'

const selectionColors = {
  incomplete: { tile: 'bg-blue-600 text-white', line: '#3B82F6' },
  invalid: { tile: 'bg-blue-600 text-white', line: '#3B82F6' },
  duplicate: { tile: 'bg-yellow-500 text-gray-900', line: '#EAB308' },
  valid: { tile: 'bg-green-600 text-white', line: '#16A34A' },
}

const feedbackColors = {
  valid: 'bg-green-600 text-white',
  duplicate: 'bg-yellow-400 text-gray-900',
  invalid: 'bg-red-600 text-white',
}

function WordPreview({ word, feedback }) {
  let label = word || ' '
  let color = word ? 'bg-gray-800 text-white' : 'bg-gray-800 text-gray-200'

  if (!word && feedback) {
    label = feedback.word.toUpperCase()
    color = feedbackColors[feedback.status]
    if (feedback.status === 'valid') label += ` (+${feedback.points})`
  }

  return (
    <div className="mx-auto w-fit max-w-full" aria-live="polite">
      <div className={`h-14 flex items-center justify-center rounded-lg px-4 font-bold text-lg tracking-wider transition-all duration-200
        ${word || feedback ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'}
        ${color}`}
      >
        {label}
      </div>
    </div>
  )
}

function tileCenter(index) {
  return {
    x: `${(index % BOARD_WIDTH + 0.5) * 100 / BOARD_WIDTH}%`,
    y: `${(Math.floor(index / BOARD_WIDTH) + 0.5) * 100 / BOARD_WIDTH}%`,
  }
}

function PathLines({ path, color }) {
  return (
    <svg className="absolute inset-0 pointer-events-none z-10" style={{ width: '100%', height: '100%' }}>
      {path.slice(1).map((toIndex, index) => {
        const fromIndex = path[index]
        const from = tileCenter(fromIndex)
        const to = tileCenter(toIndex)
        return (
          <line
            key={`${fromIndex}-${toIndex}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
          />
        )
      })}
    </svg>
  )
}

export default function WordHuntBoard({
  board, foundWords, feedback, canSubmit = true,
  onSelectionStart, onTileSelect, onSubmit,
}) {
  const [path, setPath] = useState([])
  const word = wordFromPath(board, path)
  const normalized = word.toLowerCase()
  let status = 'incomplete'
  if (path.length >= MIN_WORD_LENGTH) {
    if (foundWords.has(normalized)) status = 'duplicate'
    else status = WORD_HUNT_DICTIONARY.has(normalized) ? 'valid' : 'invalid'
  }
  const colors = selectionColors[status]

  function startPath(event, index) {
    event.preventDefault()
    if (!canSubmit) return
    onSelectionStart()
    setPath([index])
    onTileSelect()
  }

  function extendPath(event) {
    if (!path.length || !canSubmit) return
    const tiles = event.currentTarget.querySelectorAll('[data-tile-index]')
    const index = findNextTile(tiles, path, event.clientX, event.clientY)
    if (index === null) return
    setPath(previous => previous.includes(index) ? previous : [...previous, index])
    onTileSelect()
    navigator.vibrate?.(10)
  }

  function finishPath() {
    if (!path.length) return
    if (canSubmit && path.length >= MIN_WORD_LENGTH) onSubmit(word, path)
    setPath([])
  }

  return (
    <>
      <WordPreview word={word} feedback={feedback} />
      {board.length > 0 && (
        <div
          className="relative w-full max-w-md aspect-square bg-gray-800 rounded-2xl p-2 select-none"
          style={{ touchAction: 'none' }}
          onPointerMove={extendPath}
          onPointerUp={finishPath}
          onPointerLeave={finishPath}
        >
          {path.length > 1 && <PathLines path={path} color={colors.line} />}
          <div className="grid grid-cols-4 gap-2 sm:gap-3 h-full">
            {board.map((letter, index) => {
              const selected = path.includes(index)
              return (
                <div
                  key={index}
                  data-tile-index={index}
                  onPointerDown={event => startPath(event, index)}
                  className={`relative flex items-center justify-center rounded-xl font-black text-3xl
                    transition-all duration-150 cursor-pointer select-none
                    ${selected ? 'scale-105 shadow-xl z-10' : 'scale-100 shadow-md'}
                    ${selected ? colors.tile : 'game-letter-tile'}
                    ${canSubmit ? '' : 'opacity-50 cursor-not-allowed'}`}
                  style={{ touchAction: 'none' }}
                >
                  {letter}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </>
  )
}
