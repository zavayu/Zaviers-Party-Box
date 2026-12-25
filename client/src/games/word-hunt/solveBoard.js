import { MAX_WORD_LENGTH, MIN_WORD_LENGTH, getAdjacentIndices } from '../../../../shared/wordHuntRules.mjs'
import { WORD_HUNT_DICTIONARY } from '../../game-data/wordHuntData'

// Build a Trie for fast prefix checking
const buildTrie = () => {
  const trie = {}
  for (const word of WORD_HUNT_DICTIONARY) {
    let node = trie
    for (const char of word) {
      if (!node[char]) node[char] = {}
      node = node[char]
    }
    node.isWord = true
  }
  return trie
}

export function findAllPossibleWords(board) {
  const possibleWords = new Set()
  const trie = buildTrie()

  // Helper function to recursively search for words starting from a position
  const searchFromPosition = (index, visited, currentWord, trieNode) => {
    const char = board[index].toLowerCase()

    // If this prefix doesn't exist in trie, stop searching this path
    if (!trieNode[char]) return

    const nextNode = trieNode[char]
    const newWord = currentWord + board[index]

    // Check if current word is valid (3+ letters and is a complete word)
    if (newWord.length >= MIN_WORD_LENGTH && nextNode.isWord) {
      possibleWords.add(newWord.toLowerCase())
    }

    if (newWord.length >= MAX_WORD_LENGTH) return

    // Try extending the word to adjacent tiles
    const adjacent = getAdjacentIndices(index)
    for (const nextIndex of adjacent) {
      if (!visited.has(nextIndex)) {
        visited.add(nextIndex)
        searchFromPosition(nextIndex, visited, newWord, nextNode)
        visited.delete(nextIndex)
      }
    }
  }

  // Start search from each position on the board
  for (let i = 0; i < board.length; i++) {
    const visited = new Set([i])
    searchFromPosition(i, visited, '', trie)
  }

  return Array.from(possibleWords)
}

// Find the path for a specific word on the board
export function findPathForWord(board, targetWord) {
  const target = targetWord.toLowerCase()

  const searchFromPosition = (index, visited, currentWord, path) => {
    const char = board[index].toLowerCase()
    const newWord = currentWord + char
    const newPath = [...path, index]

    // Check if we've formed the target word
    if (newWord === target) {
      return newPath
    }

    // If current word is longer than target or doesn't match prefix, stop
    if (newWord.length >= target.length || !target.startsWith(newWord)) {
      return null
    }

    // Try extending to adjacent tiles
    const adjacent = getAdjacentIndices(index)
    for (const nextIndex of adjacent) {
      if (!visited.has(nextIndex)) {
        visited.add(nextIndex)
        const result = searchFromPosition(nextIndex, visited, newWord, newPath)
        if (result) return result
        visited.delete(nextIndex)
      }
    }

    return null
  }

  // Try starting from each position
  for (let i = 0; i < board.length; i++) {
    const visited = new Set([i])
    const result = searchFromPosition(i, visited, '', [])
    if (result) return result
  }

  return []
}
