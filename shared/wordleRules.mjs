export const wordleLetters = 5
export const wordleAttempts = 6
export const wordleRoundSeconds = 180

export function scoreWordleGuess(guess, answer) {
  const marks = Array(guess.length).fill('absent')
  const unmatched = new Map()
  for (let index = 0; index < guess.length; index++) {
    if (guess[index] === answer[index]) {
      marks[index] = 'correct'
    } else {
      const letter = answer[index]
      unmatched.set(letter, (unmatched.get(letter) ?? 0) + 1)
    }
  }
  for (let index = 0; index < guess.length; index++) {
    const letter = guess[index]
    const count = unmatched.get(letter)
    if (marks[index] === 'correct' || !count) continue
    marks[index] = 'present'
    unmatched.set(letter, count - 1)
  }
  return marks
}
