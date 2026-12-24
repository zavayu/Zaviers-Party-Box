import wordList from 'word-list-json'
import { BaseGame } from './BaseGame.js'

const letterPool = 'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ'
const dictionary = new Set(wordList.filter(word => word.length >= 3 && word.length <= 8).map(word => word.toLowerCase()))
const scores = { 3: 100, 4: 400, 5: 800, 6: 1400, 7: 1800, 8: 2000 }

export class WordHuntGame extends BaseGame {
  constructor(room, onUpdate) {
    super(room, onUpdate)
    this.gameDuration = 80
    this.roundNumber = 0
    this.timer = null
  }

  initializeGame() {
    this.room.gameState = {
      board: Array.from({ length: 16 }, () => letterPool[Math.floor(Math.random() * letterPool.length)]),
      playerScores: Object.fromEntries([...this.room.roundPlayers.keys()].map(id => [id, { score: 0, foundWords: [] }])),
      roundNumber: ++this.roundNumber,
      gameStartTime: null,
    }
  }

  startTimer() {
    this.room.gameState.gameStartTime = Date.now()
    this.timer = setTimeout(() => this.endGame(), this.gameDuration * 1000)
  }

  getTimeRemaining() {
    const start = this.room.gameState.gameStartTime
    return start ? Math.max(0, this.gameDuration - Math.floor((Date.now() - start) / 1000)) : this.gameDuration
  }

  getPublicGameState(viewerId) {
    const { board, gameStartTime, roundNumber, playerScores } = this.room.gameState
    if (this.room.gamePhase === 'lobby') return {}
    const playing = this.room.gamePhase === 'playing'
    const ownScore = playerScores[viewerId]
    return {
      roundNumber,
      board: ownScore && playing ? board : undefined,
      gameStartTime,
      gameDuration: this.gameDuration,
      timeRemaining: playing ? this.getTimeRemaining() : 0,
      isGameActive: playing && Boolean(ownScore),
      playerScore: ownScore,
      allPlayerScores: this.room.gamePhase === 'results' ? this.getAllPlayerScores() : undefined,
    }
  }

  getAllPlayerScores() {
    return Object.fromEntries([...this.room.roundPlayers.values()].map(({ id, name }) => {
      const { score, foundWords } = this.room.gameState.playerScores[id]
      return [id, { playerName: name, score, wordCount: foundWords.length, foundWords }]
    }))
  }

  handleGameMessage(playerId, message) {
    if (message.type !== 'submitWord') return { success: false, error: 'Unknown Word Hunt action.' }
    if (message.roundNumber !== this.room.gameState.roundNumber) return { success: false, error: 'This word is from another round.' }
    return this.handleSubmitWord(playerId, message.word, message.path)
  }

  handleSubmitWord(playerId, word, path) {
    if (this.room.gamePhase !== 'playing' || this.getTimeRemaining() === 0) {
      return { success: false, error: 'The round has ended.' }
    }
    const player = this.room.gameState.playerScores[playerId]
    if (!player) return { success: false, error: 'You will join the next round.' }
    if (typeof word !== 'string' || word.length < 3 || word.length > 8) {
      return { success: false, error: 'Choose a word of three to eight letters.' }
    }
    const normalized = word.toLowerCase()
    if (!Array.isArray(path) || path.length !== word.length || !this.validateWordPath(normalized, path)) {
      return { success: false, error: 'Invalid path.' }
    }
    if (player.foundWords.includes(normalized)) return { success: false, error: 'Already used.' }
    if (!dictionary.has(normalized)) return { success: false, error: 'Not a word.' }
    const points = scores[word.length]
    player.foundWords.push(normalized)
    player.score += points
    return { success: true, word: normalized, points, playerScore: player }
  }

  validateWordPath(word, path) {
    const { board } = this.room.gameState
    return new Set(path).size === path.length && path.every((tile, index) => (
      Number.isInteger(tile) && board[tile]?.toLowerCase() === word[index] &&
      (index === 0 || this.areAdjacent(path[index - 1], tile))
    ))
  }

  areAdjacent(first, second) {
    return Math.abs(Math.floor(first / 4) - Math.floor(second / 4)) <= 1 && Math.abs(first % 4 - second % 4) <= 1
  }

  endGame() {
    if (this.room.gamePhase !== 'playing') return
    this.resetGame()
    this.room.gamePhase = 'results'
    this.broadcastToRoom()
  }

  resetGame() {
    clearTimeout(this.timer)
    this.timer = null
  }
}
