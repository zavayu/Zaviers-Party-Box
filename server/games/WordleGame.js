import { randomInt } from 'node:crypto'
import { allowed, words } from '../../shared/wordleData.mjs'
import { scoreWordleGuess, wordleAttempts, wordleRoundSeconds } from '../../shared/wordleRules.mjs'
import { BaseGame } from './BaseGame.js'

function chooseAnswer(previous) {
  const candidates = words.filter(word => word !== previous)
  return candidates[randomInt(candidates.length)]
}

export class WordleGame extends BaseGame {
  constructor(room, onUpdate, selectAnswer = chooseAnswer) {
    super(room, onUpdate)
    this.selectAnswer = selectAnswer
    this.roundNumber = 0
  }

  initializeGame() {
    this.answer = this.selectAnswer(this.answer)
    this.roundNumber++
    this.entries = new Map([...this.room.roundPlayers.keys()].map(id => [id, { guesses: [], status: 'playing' }]))
  }

  onRoundStarted() {
    this.startedAt = Date.now()
    this.endsAt = this.startedAt + wordleRoundSeconds * 1000
    this.timer = setTimeout(() => {
      this.finish()
      this.publish()
    }, wordleRoundSeconds * 1000).unref()
  }

  handleGameMessage(playerId, message) {
    if (message.type !== 'submitGuess') return { success: false, error: 'Unknown Wordle action.' }
    if (this.room.gamePhase !== 'playing' || Date.now() >= this.endsAt) {
      return { success: false, error: 'This round has ended.' }
    }
    const player = this.entries.get(playerId)
    if (!player || message.roundNumber !== this.roundNumber || message.attempt !== player.guesses.length || player.status !== 'playing') {
      return { success: false, error: 'This guess is no longer current.' }
    }
    const word = typeof message.word === 'string' ? message.word.toLowerCase() : ''
    if (!/^[a-z]{5}$/.test(word) || !allowed.has(word)) return { success: false, error: 'Enter a valid five-letter word.' }
    if (player.guesses.some(guess => guess.word === word)) return { success: false, error: 'You already tried that word.' }

    player.guesses.push({ word, marks: scoreWordleGuess(word, this.answer) })
    if (word === this.answer) {
      player.status = 'solved'
      player.elapsedMs = Date.now() - this.startedAt
    } else if (player.guesses.length === wordleAttempts) {
      player.status = 'out'
    }
    this.finishIfDone()
    return { success: true }
  }

  onPlayerRemoved(playerId) {
    const player = this.entries?.get(playerId)
    if (this.room.gamePhase !== 'playing' || player?.status !== 'playing') return
    player.status = 'left'
    this.finishIfDone()
  }

  getPublicGameState(viewerId) {
    if (this.room.gamePhase === 'lobby') return {}
    const results = this.room.gamePhase === 'results'
    const own = this.entries.get(viewerId)
    const players = [...this.room.roundPlayers.values()].map(({ id, name }) => {
      const entry = this.entries.get(id)
      return {
        id, name, status: entry.status, attempts: entry.guesses.length,
        elapsedMs: results ? entry.elapsedMs : undefined,
      }
    })
    if (results) {
      players.sort((a, b) => Number(b.status === 'solved') - Number(a.status === 'solved')
        || (a.status === 'solved' && b.status === 'solved' ? a.attempts - b.attempts || a.elapsedMs - b.elapsedMs : 0))
    }
    return {
      roundNumber: this.roundNumber,
      timeRemainingMs: results ? 0 : Math.max(0, this.endsAt - Date.now()),
      players,
      own,
      answer: results && own ? this.answer : undefined,
    }
  }

  finishIfDone() {
    if ([...this.entries.values()].every(player => player.status !== 'playing')) this.finish()
  }

  finish() {
    this.resetGame()
    for (const entry of this.entries.values()) {
      if (entry.status === 'playing') entry.status = 'timeout'
    }
    this.room.gamePhase = 'results'
  }

  resetGame() {
    clearTimeout(this.timer)
    this.timer = null
  }
}
