import wordList from 'word-list-json'
import { BaseGame } from './BaseGame.js'
import {
  ROUND_SECONDS, calculateScore, createDictionary, generateBoard, hasWordLength, validateWordPath,
} from '../../shared/wordHuntRules.mjs'

const dictionary = createDictionary(wordList)

export class WordHuntGame extends BaseGame {
  constructor(room, onUpdate) {
    super(room, onUpdate)
    this.gameDuration = ROUND_SECONDS
    this.roundNumber = 0
    this.timer = null
  }

  initializeGame() {
    this.room.gameState = {
      board: generateBoard(),
      playerScores: Object.fromEntries([...this.room.roundPlayers.keys()].map(id => [id, { score: 0, foundWords: [] }])),
      roundNumber: ++this.roundNumber,
      gameStartTime: null,
    }
  }

  onRoundStarted() {
    this.room.gameState.gameStartTime = Date.now()
    this.timer = setTimeout(() => this.endGame(), this.gameDuration * 1000).unref()
  }

  getTimeRemaining() {
    const start = this.room.gameState.gameStartTime
    return start ? Math.max(0, Math.ceil((start + this.gameDuration * 1000 - Date.now()) / 1000)) : this.gameDuration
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
    if (!hasWordLength(word)) {
      return { success: false, error: 'Choose a word of three to eight letters.' }
    }
    const normalized = word.toLowerCase()
    if (!validateWordPath(this.room.gameState.board, normalized, path)) {
      return { success: false, error: 'Invalid path.' }
    }
    if (player.foundWords.includes(normalized)) return { success: false, error: 'Already used.' }
    if (!dictionary.has(normalized)) return { success: false, error: 'Not a word.' }
    const points = calculateScore(word.length)
    player.foundWords.push(normalized)
    player.score += points
    return { success: true, word: normalized, points, playerScore: player }
  }

  endGame() {
    if (this.room.gamePhase !== 'playing') return
    this.resetGame()
    this.room.gamePhase = 'results'
    this.publish()
  }

  resetGame() {
    clearTimeout(this.timer)
    this.timer = null
  }
}
