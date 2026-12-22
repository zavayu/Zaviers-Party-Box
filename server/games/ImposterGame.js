import { BaseGame } from './BaseGame.js'
import { categoryDefinitions, drawImposterWord, getImposterWordCount, imposterCategories } from './imposterCatalog.generated.js'

const onlineCategoryIds = { Video_Games: 'VideoGames', Anime: 'Animes' }
const catalogCategoryIds = new Map(Object.entries(onlineCategoryIds).map(([category, id]) => [id, category]))

export class ImposterGame extends BaseGame {
  constructor(room, broadcastCallback = null) {
    super(room, broadcastCallback)
    this.gameType = 'imposter'
    this.drawHistory = new Map()
    this.wordHint = undefined
    this.roundNumber = 0
  }

  initializeGame(selectedCategory = null) {
    const { imposterCount = 1, wordHints = true } = this.room.gameState
    const catalogCategory = catalogCategoryIds.get(selectedCategory) ?? selectedCategory
    const draw = drawImposterWord(catalogCategory, this.drawHistory)
    const { secretWord, hint } = draw
    const category = onlineCategoryIds[draw.category] ?? draw.category
    const playerIds = [...this.room.players.keys()]
    const count = Math.min(imposterCount, playerIds.length - 1)

    this.drawHistory = draw.history
    this.wordHint = hint

    this.room.gameState = {
      secretWord,
      category,
      imposters: this.shuffleArray(playerIds).slice(0, count),
      votes: {},
      chatMessages: [],
      turnOrder: [],
      selectedCategory,
      imposterCount: count,
      wordHints,
      roundNumber: ++this.roundNumber,
    }

    console.log(`Imposter game initialized in room ${this.room.code} with category: ${category}`)
    return true
  }

  getPlayerGameState(playerId) {
    const isImposter = this.room.gameState.imposters.includes(playerId)
    return {
      isImposter,
      roundNumber: this.room.gameState.roundNumber,
      secretWord: isImposter ? null : this.room.gameState.secretWord,
      wordHint: isImposter && this.room.gameState.wordHints
        ? this.wordHint
        : undefined
    }
  }

  handleGameMessage(playerId, message) {
    switch (message.type) {
      case 'sendChatMessage':
        return this.handleChatMessage(playerId, message.message)
      case 'vote':
        return this.handleVote(playerId, message.votedPlayerId)
      default:
        return { success: false, error: `Unknown message type: ${message.type}` }
    }
  }

  handleChatMessage(playerId, messageText) {
    // Check if in discussion phase
    const { gamePhase } = this.room
    if (gamePhase !== 'clues' && gamePhase !== 'discussion') {
      return { success: false, error: 'Chat is only available during discussion phase' }
    }

    // Check if it's the player's turn
    const cluePlayer = this.getCurrentCluePlayer()
    const isClueRound = cluePlayer !== null
    if (isClueRound && cluePlayer !== playerId) {
      return { success: false, error: 'It is not your turn to chat' }
    }

    // Validate message (single word, no empty messages)
    const trimmedMessage = typeof messageText === 'string' ? messageText.trim() : ''
    if (!trimmedMessage) {
      return { success: false, error: 'Message cannot be empty' }
    }

    // Check if it's a single word (no spaces)
    if (trimmedMessage.length > (isClueRound ? 50 : 300)) {
      return { success: false, error: 'Message is too long' }
    }
    if (isClueRound && /\s/.test(trimmedMessage)) {
      return { success: false, error: 'Please send only one word at a time' }
    }

    // Add message to chat
    const player = this.room.players.get(playerId)
    const chatMessage = {
      playerId,
      playerName: player.name,
      message: trimmedMessage,
      timestamp: Date.now()
    }

    this.room.gameState.chatMessages.push(chatMessage)

    console.log(`Chat message from ${player.name} in room ${this.room.code}: "${trimmedMessage}"`)
    return { success: true }
  }

  handleVote(playerId, votedPlayerId) {
    // Check if voting phase
    if (this.room.gamePhase !== 'voting') {
      return { success: false, error: 'Not in voting phase' }
    }

    // Check if voted player exists
    if (!this.room.players.has(votedPlayerId)) {
      return { success: false, error: 'Invalid player to vote for' }
    }

    // Can't vote for yourself
    if (playerId === votedPlayerId) {
      return { success: false, error: 'Cannot vote for yourself' }
    }

    // Record vote
    this.room.gameState.votes[playerId] = votedPlayerId

    console.log(`Player ${playerId} voted for ${votedPlayerId} in room ${this.room.code}`)
    return { success: true }
  }

  canAdvancePhase(newPhase) {
    switch (newPhase) {
      case 'clues':
        return { canAdvance: this.room.gamePhase === 'roleReveal' }
      case 'discussion':
        return {
          canAdvance: this.room.gamePhase === 'clues' && !this.getCurrentCluePlayer(),
          error: 'Wait for everyone to give a clue.'
        }
      case 'voting':
        return {
          canAdvance: this.room.gamePhase === 'discussion' ||
            (this.room.gamePhase === 'clues' && !this.getCurrentCluePlayer()),
          error: 'Wait for everyone to give a clue.'
        }
      case 'results':
        if (this.room.gamePhase !== 'voting') return { canAdvance: false }
        if ([...this.room.players.values()].some(player => player.isConnected !== false &&
          !this.room.gameState.votes[player.id])) {
          return { canAdvance: false, error: 'Wait for everyone to vote.' }
        }
        return { canAdvance: true }
      default:
        return { canAdvance: false }
    }
  }

  getCurrentCluePlayer() {
    if (this.room.gamePhase !== 'clues') return null
    const { turnOrder, chatMessages } = this.room.gameState
    return turnOrder.find(id => {
      const player = this.room.players.get(id)
      return player && player.isConnected !== false && !chatMessages.some(clue => clue.playerId === id)
    }) ?? null
  }

  onPhaseAdvanced(newPhase) {
    if (newPhase === 'clues') {
      const players = [...this.room.players.values()].filter(player => player.isConnected !== false)
      this.room.gameState.turnOrder = this.shuffleArray(players.map(player => player.id))
    }
  }

  onPlayerReconnected(oldId, newId) {
    const state = this.room.gameState
    if (!state.turnOrder) return
    const replaceId = id => id === oldId ? newId : id
    state.imposters = state.imposters.map(replaceId)
    state.turnOrder = state.turnOrder.map(replaceId)
    state.chatMessages.forEach(message => { message.playerId = replaceId(message.playerId) })
    state.votes = Object.fromEntries(Object.entries(state.votes).map(([from, to]) => [replaceId(from), replaceId(to)]))
  }

  resetGame() {
    this.room.gameState = {}
  }

  getAvailableCategories() {
    return imposterCategories.map(category => ({
      name: onlineCategoryIds[category] ?? category,
      emoji: categoryDefinitions[category].emoji,
      wordCount: getImposterWordCount(category),
    }))
  }
}
