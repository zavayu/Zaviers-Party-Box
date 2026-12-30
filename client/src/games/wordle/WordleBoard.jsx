import { wordleAttempts, wordleLetters } from '../../../../shared/wordleRules.mjs'
import '../wordle-game.css'

const tileColors = {
  correct: 'bg-green-700 text-white',
  present: 'bg-yellow-500 text-black',
  absent: 'bg-gray-600 text-white',
}
const tileDescriptions = {
  correct: 'right spot',
  present: 'wrong spot',
  absent: 'not in word',
}
const keyRows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const markPriority = { absent: 1, present: 2, correct: 3 }

export default function WordleBoard({
  guesses, draft, disabled, onLetter, onDelete, onSubmit, invalid, poppingCells, onPop,
}) {
  const keyboardMarks = {}
  for (const { word, marks } of guesses) {
    for (const [index, letter] of [...word.toUpperCase()].entries()) {
      const mark = marks[index]
      if (markPriority[mark] > (markPriority[keyboardMarks[letter]] ?? 0)) keyboardMarks[letter] = mark
    }
  }
  return (
    <>
      <div className="wordle-board" aria-label="Guess board">
        {Array.from({ length: wordleAttempts }, (_, row) => {
          const guess = guesses[row]
          const currentRow = row === guesses.length
          return (
            <div key={row} className="wordle-row">
              {Array.from({ length: wordleLetters }, (_, column) => {
                const letter = (guess?.word[column] ?? (currentRow ? draft[column] : '') ?? '').toUpperCase()
                const mark = guess?.marks[column]
                const pop = currentRow && letter && poppingCells?.has(column)
                const border = currentRow && invalid ? 'border-red-500 animate-shake' : 'border-gray-700'
                return (
                  <div
                    key={column}
                    className={`wordle-tile rounded-md flex items-center justify-center font-bold border-2 ${border} ${tileColors[mark] ?? 'game-letter-tile'} transition-all${pop ? ' wordle-tile-pop' : ''}`}
                    onAnimationEnd={pop ? () => onPop(column) : undefined}
                    role={mark ? 'img' : undefined}
                    aria-label={mark ? `${letter}, ${tileDescriptions[mark]}` : undefined}
                  >
                    {letter}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="wordle-keyboard">
        {keyRows.map((row, index) => (
          <div key={row} className="wordle-key-row">
            {index === 2 && (
              <button type="button" onClick={onSubmit}
                className="wordle-key wordle-key-wide bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold text-xs transition-all disabled:opacity-50"
                disabled={disabled || draft.length !== wordleLetters}
              >
                ENTER
              </button>
            )}
            {[...row].map(letter => (
              <button
                type="button" key={letter} onClick={() => onLetter(letter)} disabled={disabled}
                aria-label={keyboardMarks[letter] ? `${letter}, ${tileDescriptions[keyboardMarks[letter]]}` : undefined}
                className={`wordle-key rounded-md font-bold text-lg transition-all ${tileColors[keyboardMarks[letter]] ?? 'game-letter-tile'}`}
              >
                {letter}
              </button>
            ))}
            {index === 2 && (
              <button type="button" onClick={onDelete} aria-label="Delete letter"
                className="wordle-key wordle-key-wide bg-gray-700 hover:bg-gray-600 text-white rounded-md font-bold text-xl transition-all disabled:opacity-50"
                disabled={disabled || !draft.length}
              >
                ⌫
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
