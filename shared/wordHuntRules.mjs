export const ROUND_SECONDS = 80
export const BOARD_WIDTH = 4
export const MIN_WORD_LENGTH = 3
export const MAX_WORD_LENGTH = 8

const letterPool = 'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ'
const scores = [100, 400, 800, 1400, 1800, 2000]
const boardSize = BOARD_WIDTH ** 2

export function hasWordLength(word) {
  return typeof word === 'string' && word.length >= MIN_WORD_LENGTH && word.length <= MAX_WORD_LENGTH
}

export function createDictionary(words) {
  return new Set(words.filter(hasWordLength).map(word => word.toLowerCase()))
}

export function generateBoard(random = Math.random) {
  return Array.from({ length: boardSize }, () => letterPool[Math.floor(random() * letterPool.length)])
}

export function calculateScore(wordLength) {
  return scores[wordLength - MIN_WORD_LENGTH]
}

export function areAdjacent(first, second) {
  return first !== second
    && Math.abs(Math.floor(first / BOARD_WIDTH) - Math.floor(second / BOARD_WIDTH)) <= 1
    && Math.abs(first % BOARD_WIDTH - second % BOARD_WIDTH) <= 1
}

const neighbors = Array.from({ length: boardSize }, (_, first) =>
  Array.from({ length: boardSize }, (_, second) => second).filter(second => areAdjacent(first, second))
)

export function getAdjacentIndices(index) {
  return neighbors[index]
}

export function wordFromPath(board, path) {
  return path.map(index => board[index]).join('')
}

export function validateWordPath(board, word, path) {
  return Array.isArray(path) && path.length === word.length
    && new Set(path).size === path.length
    && path.every((tile, index) => (
      Number.isInteger(tile) && board[tile]?.toLowerCase() === word[index]
      && (index === 0 || areAdjacent(path[index - 1], tile))
    ))
}
