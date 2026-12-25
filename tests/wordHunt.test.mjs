import assert from 'node:assert/strict'
import test from 'node:test'
import { findNextTile } from '../client/src/games/word-hunt/findNextTile.js'
import { WordHuntGame } from '../server/games/WordHuntGame.js'
import {
  ROUND_SECONDS, calculateScore, createDictionary, generateBoard, getAdjacentIndices, validateWordPath, wordFromPath,
} from '../shared/wordHuntRules.mjs'

const board = [...'CATXDOGXXXXXXXXX']

test('Word Hunt uses the same board dimensions, dictionary limits, and point values', () => {
  assert.equal(ROUND_SECONDS, 80)
  assert.deepEqual(generateBoard(() => 0), Array(16).fill('A'))
  assert.deepEqual(generateBoard(() => 0.999), Array(16).fill('Z'))
  assert.deepEqual([...createDictionary(['AT', 'CAT', 'Elephant', 'ELEPHANTS'])], ['cat', 'elephant'])
  assert.deepEqual([3, 4, 5, 6, 7, 8].map(calculateScore), [100, 400, 800, 1400, 1800, 2000])
  assert.deepEqual(getAdjacentIndices(3), [2, 6, 7])
})

test('a submitted path must match the word and use each adjacent tile once', () => {
  assert.equal(wordFromPath(board, [0, 1, 2]), 'CAT')
  assert.equal(validateWordPath(board, 'cat', [0, 1, 2]), true)
  assert.equal(validateWordPath(board, 'dat', [4, 1, 2]), true)
  assert.equal(validateWordPath(board, 'tad', [2, 1, 4]), true)
  assert.equal(validateWordPath(board, 'cac', [0, 1, 0]), false)
  assert.equal(validateWordPath(board, 'xda', [3, 4, 1]), false)
  assert.equal(validateWordPath(board, 'dog', [0, 1, 2]), false)
  assert.equal(validateWordPath(board, 'cat', [0, 1, 16]), false)
  assert.equal(validateWordPath(board, 'cat', [0, 1]), false)
})

test('the shared board snaps from the gap to a nearby unused neighbor', () => {
  const tiles = [0, 1, 2].map(index => ({
    dataset: { tileIndex: String(index) },
    getBoundingClientRect: () => ({
      left: index * 64, right: index * 64 + 60, top: 0, bottom: 60, width: 60, height: 60,
    }),
  }))
  assert.equal(findNextTile(tiles, [0], 94, 30), 1)
  assert.equal(findNextTile(tiles, [0], 62, 30), 1)
  assert.equal(findNextTile(tiles, [0], 94, 80), null)
  assert.equal(findNextTile(tiles, [0, 1], 30, 30), null)
  assert.equal(findNextTile(tiles, [0], 158, 30), null)
})

test('the online server remains authoritative for round, path, and duplicate checks', () => {
  const room = {
    gamePhase: 'playing',
    roundPlayers: new Map([['player', { id: 'player', name: 'Player' }]]),
  }
  const game = new WordHuntGame(room)
  game.initializeGame()
  room.gameState.board = board
  const submit = (overrides = {}) => game.handleGameMessage('player', {
    type: 'submitWord', roundNumber: 1, word: 'CAT', path: [0, 1, 2], ...overrides,
  })

  assert.match(submit({ roundNumber: 0 }).error, /another round/)
  assert.equal(submit({ path: [0, 1, 0] }).error, 'Invalid path.')
  assert.equal(submit({ word: 'XXX', path: [8, 9, 10] }).error, 'Not a word.')
  assert.deepEqual(submit(), {
    success: true, word: 'cat', points: 100, playerScore: { score: 100, foundWords: ['cat'] },
  })
  assert.equal(submit().error, 'Already used.')
  game.endGame()
  assert.equal(submit().error, 'The round has ended.')
  assert.equal(game.getPublicGameState('player').allPlayerScores.player.score, 100)
})
