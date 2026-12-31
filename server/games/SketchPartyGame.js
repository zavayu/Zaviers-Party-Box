import {
  applySketchOperation, defaultSketchSettings, emptySketch, finishSketchStroke, normalizeSketchGuess,
  readSketchOperation, readSketchWordBank, sketchRounds, sketchTimes,
} from '../../shared/sketchPartyRules.mjs'
import { BaseGame } from './BaseGame.js'

const prompts = [
  'airplane', 'alarm clock', 'apple', 'astronaut', 'backpack', 'banana peel', 'bathtub', 'beach ball',
  'beehive', 'bicycle', 'birthday cake', 'bowling pin', 'bubble gum', 'cactus', 'campfire', 'canoe',
  'castle', 'cheese', 'chess board', 'cloud', 'coffee mug', 'compass', 'crab', 'crown', 'cupcake',
  'dandelion', 'dinosaur', 'dolphin', 'dragon', 'drum', 'duck', 'elevator', 'envelope', 'fire truck',
  'flashlight', 'flower pot', 'fly swatter', 'forklift', 'fortune cookie', 'fountain', 'frog', 'ghost',
  'giraffe', 'globe', 'guitar', 'hammer', 'hammock', 'hedgehog', 'helicopter', 'hot air balloon',
  'hot dog', 'hourglass', 'ice skate', 'igloo', 'jellyfish', 'kangaroo', 'kite', 'ladder', 'ladybug',
  'lantern', 'lemonade', 'lighthouse', 'lollipop', 'mailbox', 'mermaid', 'microphone', 'moon',
  'mushroom', 'necklace', 'octopus', 'owl', 'paintbrush', 'pancakes', 'paper airplane', 'parachute',
  'penguin', 'picnic basket', 'pineapple', 'pinwheel', 'pizza', 'popcorn', 'popsicle', 'rain boots',
  'rainbow', 'record player', 'robot', 'rocket', 'roller skate', 'sailboat', 'sandcastle', 'scarecrow',
  'scissors', 'seahorse', 'shopping cart', 'skateboard', 'sleeping bag', 'snail', 'snow globe',
  'snowman', 'soccer ball', 'spider web', 'squirrel', 'starfish', 'submarine', 'sunglasses',
  'taco', 'teapot', 'telescope', 'tent', 'toaster', 'toothbrush', 'traffic light', 'train',
  'treasure chest', 'trophy', 'turtle', 'umbrella', 'unicorn', 'vacuum cleaner', 'volcano',
  'waffle', 'watering can', 'whale', 'windmill', 'yo yo', 'zebra', 'zipper',
]
const chooseMs = 12_000
const revealMs = 5_000
const hintTimes = [1 / 3, 2 / 3, 5 / 6]
const drawerPoints = 50
const chatLimit = 50
const chatCooldownMs = 800
const unavailable = { success: false, error: 'That action is unavailable for this turn.' }
const unchanged = { success: true, broadcast: false }
const chatWords = value => normalizeSketchGuess(value).match(/[\p{L}\p{M}\p{N}]+/gu)?.join(' ') ?? ''

export class SketchPartyGame extends BaseGame {
  settings = defaultSketchSettings
  match = 0
  timer = null
  hintTimers = []
  chat = []
  chatSequence = 0
  lastChat = new Map()

  updateSettings(settings) {
    const updated = { ...this.settings, ...settings }
    if (!sketchRounds.includes(updated.rounds) || !sketchTimes.includes(updated.drawingSeconds)) {
      return { success: false, error: 'Choose a valid number of rounds and drawing time.' }
    }
    this.settings = { rounds: updated.rounds, drawingSeconds: updated.drawingSeconds }
    return { success: true }
  }

  prepareRound({ wordBank } = {}) {
    return readSketchWordBank(wordBank)
  }

  initializeGame({ words = [], customOnly = false } = {}) {
    this.resetGame()
    this.chat = []
    this.lastChat.clear()
    this.match++
    this.order = [...this.room.roundPlayers.keys()]
    this.scores = new Map(this.order.map(id => [id, 0]))
    this.deck = this.shuffleArray(prompts)
    this.customWords = words
    this.customDeck = this.shuffleArray(words)
    this.customOnly = customOnly
    this.turn = -1
  }

  onRoundStarted() {
    this.advanceTurn()
  }

  setStage(stage, duration, expire) {
    this.clearTimers()
    this.stage = stage
    this.endsAt = Date.now() + duration
    this.timer = setTimeout(() => {
      expire()
      this.publish()
    }, duration).unref()
  }

  advanceTurn() {
    const turnLimit = this.order.length * this.settings.rounds
    while (++this.turn < turnLimit) {
      const drawer = this.order[this.turn % this.order.length]
      if (!this.room.players.has(drawer)) continue
      this.drawer = drawer
      this.drawing = emptySketch
      this.answer = null
      this.options = this.offerPrompts()
      this.solved = new Set()
      this.turnPoints = new Map()
      this.setStage('choose', chooseMs, () => this.beginDrawing(this.options[0]))
      return
    }
    this.finishMatch()
  }

  offerPrompts() {
    if (this.customOnly) {
      if (!this.customDeck.length) this.customDeck = this.shuffleArray(this.customWords)
      return this.customDeck.slice(0, 3)
    }
    const custom = this.customDeck.shift()
    if (!custom) return this.deck.splice(0, 3)
    this.customDeck.push(custom)
    const key = normalizeSketchGuess(custom)
    const duplicate = this.deck.findIndex(word => normalizeSketchGuess(word) === key)
    if (duplicate !== -1) this.deck.splice(duplicate, 1)
    return this.shuffleArray([custom, ...this.deck.splice(0, 2)])
  }

  beginDrawing(answer) {
    const key = normalizeSketchGuess(answer)
    const customIndex = this.customDeck.findIndex(word => normalizeSketchGuess(word) === key)
    if (customIndex !== -1) this.customDeck.splice(customIndex, 1)
    this.answer = answer
    this.revealedLetters = 0
    const positions = [...answer].flatMap((character, index) => /[\p{L}\p{N}]/u.test(character) ? [index] : [])
    const hintCount = Math.min(hintTimes.length, Math.floor(positions.length / 3))
    this.hintOrder = this.shuffleArray(positions).slice(0, hintCount)
    const duration = this.settings.drawingSeconds * 1000
    this.addChat({ author: this.room.roundPlayers.get(this.drawer).name, kind: 'drawing' })
    this.setStage('draw', duration, () => this.reveal())
    this.hintTimers = this.hintOrder.map((_, index) => setTimeout(() => {
      this.revealedLetters = index + 1
      this.publish()
    }, Math.round(duration * hintTimes[index])).unref())
  }

  getHint() {
    const revealed = new Set(this.hintOrder.slice(0, this.revealedLetters))
    return [...this.answer].map((character, index) => character === ' ' || revealed.has(index) ? character : '_').join('')
  }

  reveal() {
    this.drawing = finishSketchStroke(this.drawing)
    this.setStage('reveal', revealMs, () => this.advanceTurn())
  }

  finishMatch() {
    this.resetGame()
    this.room.gamePhase = 'results'
  }

  clearTimers() {
    clearTimeout(this.timer)
    this.timer = null
    for (const timer of this.hintTimers) clearTimeout(timer)
    this.hintTimers = []
  }

  resetGame() {
    this.clearTimers()
    this.drawing = emptySketch
  }

  remainingGuessers() {
    return this.order.some(id => id !== this.drawer && this.room.players.has(id) && !this.solved.has(id))
  }

  onPlayerRemoved(id) {
    this.lastChat.delete(id)
    if (this.room.gamePhase !== 'playing' || !this.scores.has(id)) return
    if (this.order.filter(player => this.room.players.has(player)).length < 2) return this.finishMatch()
    if (id === this.drawer && this.stage === 'choose') this.advanceTurn()
    else if (this.stage === 'draw' && (id === this.drawer || !this.remainingGuessers())) this.reveal()
  }

  chatTurn() {
    return this.room.gamePhase === 'playing' && this.stage !== 'reveal' ? `${this.match}-${this.turn}` : null
  }

  knowsAnswer(id) {
    return id === this.drawer || this.solved?.has(id)
  }

  postChat(id, { text: value, guessFor }) {
    if (this.room.gamePhase !== 'playing') return { success: false, error: 'Messages are available during the match.' }
    const turn = this.chatTurn()
    if (turn && id === this.drawer) return { success: false, error: 'The drawer can read messages during their turn.' }
    const text = typeof value === 'string' ? value.trim() : ''
    if (!text || text.length > 240) return { success: false, error: 'Enter a message of 1 to 240 characters.' }
    const now = Date.now()
    const knowsAnswer = turn && this.knowsAnswer(id)
    const guessing = turn && this.stage === 'draw' && now < this.endsAt && this.room.roundPlayers.has(id) && !knowsAnswer
    if (guessFor && (!guessing || guessFor.match !== this.match || guessFor.turn !== this.turn)) return unavailable
    if (now - (this.lastChat.get(id) ?? -Infinity) < (guessing ? 250 : chatCooldownMs)) {
      return { success: false, error: 'Wait a moment before sending another message.' }
    }
    if (turn && !guessing && !knowsAnswer && this.answer && ` ${chatWords(text)} `.includes(` ${chatWords(this.answer)} `)) {
      return { success: false, error: 'The prompt is still hidden.' }
    }
    const author = this.room.players.get(id).name
    this.lastChat.set(id, now)
    if (guessing && normalizeSketchGuess(text) === normalizeSketchGuess(this.answer)) {
      this.addChat({ author, kind: 'solved' })
      this.scoreGuess(id, now)
      return { success: true, correct: true }
    }
    this.addChat({ author, text, hiddenUntilReveal: knowsAnswer ? turn : null })
    return { success: true }
  }

  addChat(entry) {
    this.chat.push({ id: ++this.chatSequence, ...entry })
    if (this.chat.length > chatLimit) this.chat.shift()
  }

  getChat(viewerId) {
    const turn = this.chatTurn()
    return this.chat.filter(message => !message.hiddenUntilReveal || message.hiddenUntilReveal !== turn || this.knowsAnswer(viewerId))
      .map(({ hiddenUntilReveal, ...entry }) => ({ ...entry, held: Boolean(turn && hiddenUntilReveal === turn) }))
  }

  award(id, points) {
    this.scores.set(id, this.scores.get(id) + points)
    this.turnPoints.set(id, (this.turnPoints.get(id) ?? 0) + points)
  }

  scoreGuess(id, now) {
    const remaining = (this.endsAt - now) / (this.settings.drawingSeconds * 1000)
    this.solved.add(id)
    this.award(id, 100 + Math.round(100 * Math.max(0, Math.min(1, remaining))))
    this.award(this.drawer, drawerPoints)
    if (!this.remainingGuessers()) this.reveal()
  }

  handleGameMessage(id, message) {
    const current = this.room.gamePhase === 'playing' && message.match === this.match &&
      message.turn === this.turn && this.scores.has(id) && this.room.players.has(id) && Date.now() < this.endsAt
    if (message.type === 'sketchDraw') {
      if (!current || this.stage !== 'draw' || id !== this.drawer) return unavailable
      const operation = readSketchOperation(message.operation)
      if (!operation) return { success: false, error: 'Invalid drawing action.' }
      const drawing = applySketchOperation(this.drawing, operation)
      if (!drawing) return unchanged
      this.drawing = drawing
      return { ...unchanged, sketchUpdate: { match: this.match, turn: this.turn, revision: drawing.revision, operation } }
    }
    if (!current) return unavailable
    if (message.type === 'sketchChoose' && this.stage === 'choose' && id === this.drawer &&
        Number.isInteger(message.index) && this.options[message.index]) {
      this.beginDrawing(this.options[message.index])
      return { success: true }
    }
    return unavailable
  }

  getPublicGameState(viewerId) {
    if (this.room.gamePhase === 'lobby') return { settings: this.settings }
    const state = { settings: this.settings, match: this.match, scores: Object.fromEntries(this.scores) }
    if (this.room.gamePhase === 'results') return state
    const stateForTurn = {
      ...state, stage: this.stage, turn: this.turn, drawer: this.drawer, solved: [...this.solved],
      round: Math.floor(this.turn / this.order.length) + 1, timeRemainingMs: Math.max(0, this.endsAt - Date.now()),
      drawing: this.drawing, chat: this.getChat(viewerId),
    }
    if (this.stage === 'choose' && viewerId === this.drawer) stateForTurn.options = this.options
    if (this.stage === 'draw') {
      if (viewerId === this.drawer) stateForTurn.answer = this.answer
      else stateForTurn.hint = this.getHint()
    }
    if (this.stage === 'reveal') {
      stateForTurn.answer = this.answer
      stateForTurn.turnPoints = Object.fromEntries(this.turnPoints)
    }
    return stateForTurn
  }
}
