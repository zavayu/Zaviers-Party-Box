import wordList from 'word-list-json'
import { wordChainLives, wordChainWordLimit } from '../../shared/wordChainRules.mjs'
import { BaseGame } from './BaseGame.js'

const letters = 'abcdefghijklmnopqrstuvwxyz'
const englishWord = /^[a-z]+$/
const dictionary = new Set(wordList.map(word => word.toLowerCase()).filter(word =>
  word.length >= 2 && word.length <= wordChainWordLimit && englishWord.test(word)))
for (const word of ['a', 'i']) dictionary.add(word)
const sortedWords = [...dictionary].sort()

const openingMs = 10_000
const firstTurnMs = 20_000
const minimumTurnMs = 6_000
const rotationSpeedupMs = 2_000

function lowerBound(prefix) {
  let first = 0
  let end = sortedWords.length
  while (first < end) {
    const middle = Math.floor((first + end) / 2)
    if (sortedWords[middle] < prefix) first = middle + 1
    else end = middle
  }
  return first
}

export class WordChainGame extends BaseGame {
  roundNumber = 0

  initializeGame() {
    this.resetGame()
    this.roundNumber++
    this.turn = 0
    this.order = [...this.room.roundPlayers.keys()]
    this.lives = new Map(this.order.map(id => [id, wordChainLives]))
    this.used = new Set()
    this.lastWord = null
    this.notice = null
    this.feedback = null
    this.winnerId = null
    this.resetDifficulty()
  }

  onRoundStarted() {
    this.offerLetters(this.order[0])
  }

  resetDifficulty() {
    this.targetLength = 1
    this.rotationPending = new Set(this.order.filter(id => this.lives.get(id) > 0))
  }

  advanceRotationIfReady() {
    if (this.rotationPending.size) return
    this.targetLength++
    this.rotationPending = new Set(this.order.filter(id => this.lives.get(id) > 0))
  }

  nextPlayer(after) {
    const start = this.order.indexOf(after)
    for (let offset = 1; offset < this.order.length; offset++) {
      const id = this.order[(start + offset) % this.order.length]
      if (this.lives.get(id) > 0) return id
    }
    return null
  }

  hasAvailableWord(prefix) {
    for (let i = lowerBound(prefix); sortedWords[i]?.startsWith(prefix); i++) {
      if (!this.used.has(sortedWords[i])) return true
    }
    return false
  }

  offerLetters(playerId) {
    const options = this.shuffleArray([...letters].filter(letter => this.hasAvailableWord(letter))).slice(0, 3)
    if (!options.length) return this.finish(null)
    this.beginTurn(playerId, '', options, openingMs)
  }

  beginWord(playerId, prefix) {
    const duration = Math.max(minimumTurnMs, firstTurnMs - (this.targetLength - 1) * rotationSpeedupMs)
    this.beginTurn(playerId, prefix, [], duration)
  }

  beginTurn(playerId, prefix, options, duration) {
    this.resetGame()
    this.turn++
    this.activePlayerId = playerId
    this.prefix = prefix
    this.options = options
    this.draft = prefix
    this.duration = duration
    this.endsAt = Date.now() + duration
    this.timer = setTimeout(() => {
      this.expireTurn()
      this.publish()
    }, duration).unref()
  }

  finish(winnerId) {
    this.resetGame()
    this.winnerId = winnerId
    this.room.gamePhase = 'results'
  }

  finishIfLast() {
    const survivors = this.order.filter(id => this.lives.get(id) > 0)
    if (survivors.length > 1) return false
    this.finish(survivors[0] ?? null)
    return true
  }

  recordFeedback(kind, playerId) {
    this.feedback = { kind, playerId, turn: this.turn, occurredAt: Date.now() }
  }

  expireTurn() {
    const id = this.activePlayerId
    if (this.options.length) {
      this.beginWord(id, this.options[0])
      return
    }

    const lives = this.lives.get(id) - 1
    this.lives.set(id, lives)
    this.notice = { kind: 'timeout', playerId: id }
    this.recordFeedback('timeout', id)
    if (this.finishIfLast()) return
    this.resetDifficulty()
    this.offerLetters(lives > 0 ? id : this.nextPlayer(id))
  }

  onPlayerRemoved(id) {
    if (this.room.gamePhase !== 'playing' || !this.lives.has(id) || this.lives.get(id) === 0) return
    this.lives.set(id, 0)
    this.rotationPending.delete(id)
    if (this.finishIfLast()) return
    this.advanceRotationIfReady()
    if (id === this.activePlayerId) {
      this.notice = { kind: 'left', playerId: id }
      const next = this.nextPlayer(id)
      if (this.prefix) this.beginWord(next, this.prefix)
      else this.offerLetters(next)
    }
  }

  handleGameMessage(id, message) {
    const isCurrent = this.room.gamePhase === 'playing' && message.roundNumber === this.roundNumber
      && message.turn === this.turn && id === this.activePlayerId && Date.now() < this.endsAt
    if (message.type === 'wordChainDraft') {
      if (!isCurrent || !this.prefix || typeof message.word !== 'string') return { success: true, broadcast: false }
      const draft = message.word.slice(0, wordChainWordLimit).toLowerCase()
      if (!draft.startsWith(this.prefix) || !englishWord.test(draft) || draft === this.draft) return { success: true, broadcast: false }
      this.draft = draft
      return { success: true, draft }
    }
    if (!isCurrent) return { success: false, error: 'That turn has ended.' }

    if (message.type === 'chooseWordChainLetter') {
      if (!this.options.includes(message.letter)) return { success: false, error: 'Choose one of the offered letters.' }
      this.beginWord(id, message.letter)
      return { success: true }
    }

    if (message.type !== 'submitWordChainWord' || !this.prefix) {
      return { success: false, error: 'This action is unavailable.' }
    }
    const word = typeof message.word === 'string' ? message.word.trim().toLowerCase() : ''
    if (!word.startsWith(this.prefix)) {
      return { success: false, error: `Start your word with ${this.prefix.toUpperCase()}.` }
    }
    if (!dictionary.has(word)) return { success: false, error: 'That word is outside the English word list.' }
    if (this.used.has(word)) return { success: false, error: 'That word has already been played.' }

    this.used.add(word)
    this.lastWord = word
    this.recordFeedback('accepted', id)
    this.notice = null
    this.rotationPending.delete(id)
    this.advanceRotationIfReady()
    const next = this.nextPlayer(id)
    for (let size = Math.min(this.targetLength, word.length); size > 0; size--) {
      const prefix = word.slice(-size)
      if (this.hasAvailableWord(prefix)) {
        this.beginWord(next, prefix)
        return { success: true }
      }
    }
    this.notice = { kind: 'fresh', playerId: next }
    this.offerLetters(next)
    return { success: true }
  }

  getPublicGameState() {
    if (this.room.gamePhase === 'lobby') return {}
    const state = {
      roundNumber: this.roundNumber, lives: Object.fromEntries(this.lives),
      lastWord: this.lastWord, notice: this.notice,
    }
    if (this.feedback && Date.now() - this.feedback.occurredAt < 1000) {
      const { kind, playerId, turn } = this.feedback
      state.feedback = { kind, playerId, turn }
    }
    if (this.room.gamePhase === 'results') return { ...state, winnerId: this.winnerId }
    return {
      ...state, turn: this.turn, activePlayerId: this.activePlayerId, nextPlayerId: this.nextPlayer(this.activePlayerId),
      prefix: this.prefix, options: this.options, draft: this.draft, targetLength: this.targetLength,
      duration: this.duration, timeRemainingMs: Math.max(0, this.endsAt - Date.now()),
    }
  }

  resetGame() {
    clearTimeout(this.timer)
    this.timer = null
  }
}
