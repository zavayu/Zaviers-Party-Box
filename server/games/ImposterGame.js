import { BaseGame } from './BaseGame.js'
import { categoryDefinitions, drawImposterWord, getImposterWordCount, imposterCategories } from './imposterCatalog.generated.js'

const onlineCategoryIds = { Video_Games: 'VideoGames', Anime: 'Animes' }
const catalogCategoryIds = new Map(Object.entries(onlineCategoryIds).map(([category, id]) => [id, category]))

export class ImposterGame extends BaseGame {
  constructor(room, publishRoom) {
    super(room, publishRoom)
    this.drawHistory = new Map()
    this.wordHint = undefined
    this.roundNumber = 0
  }

  initializeGame() {
    const { selectedCategory = null, imposterCount = 1, wordHints = true } = this.room.gameState
    const catalogCategory = catalogCategoryIds.get(selectedCategory) ?? selectedCategory
    const draw = drawImposterWord(catalogCategory, this.drawHistory)
    const { secretWord, hint } = draw
    const category = onlineCategoryIds[draw.category] ?? draw.category
    const playerIds = [...this.room.roundPlayers.keys()]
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

  getPublicGameState(viewerId) {
    const { secretWord, imposters, votes, ...publicState } = this.room.gameState
    const result = {
      ...publicState,
      availableCategories: this.getAvailableCategories().map(category => category.name),
      currentTurnPlayerId: this.getCurrentCluePlayer(),
    }
    if (this.room.gamePhase === 'voting') {
      result.voteSummary = { cast: Object.keys(votes).length, remaining: this.getPendingVoteCount() }
      result.myVote = votes[viewerId] ?? null
    }
    if (this.room.gamePhase === 'results') {
      result.secretWord = secretWord
      result.imposters = imposters
      result.voteTally = Object.values(votes).reduce((tally, id) => {
        tally[id] = (tally[id] ?? 0) + 1
        return tally
      }, {})
    }
    return result
  }

  getPendingVoteCount() {
    return this.room.connectedRoundPlayers().filter(player => !this.room.gameState.votes[player.id]).length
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

    const messages = this.room.gameState.chatMessages
    if (messages.length >= 250) return { success: false, error: 'This round’s chat is full.' }
    messages.push(chatMessage)

    return { success: true }
  }

  handleVote(playerId, votedPlayerId) {
    // Check if voting phase
    if (this.room.gamePhase !== 'voting') {
      return { success: false, error: 'Not in voting phase' }
    }

    // Check if voted player exists
    if (!this.room.roundPlayers.has(votedPlayerId)) {
      return { success: false, error: 'Invalid player to vote for' }
    }

    // Can't vote for yourself
    if (playerId === votedPlayerId) {
      return { success: false, error: 'Cannot vote for yourself' }
    }

    if (this.room.gameState.votes[playerId]) return { success: false, error: 'Your vote is already locked.' }
    this.room.gameState.votes[playerId] = votedPlayerId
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
        if (this.getPendingVoteCount()) {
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
      return player?.connectionId && !chatMessages.some(clue => clue.playerId === id)
    }) ?? null
  }

  onPhaseAdvanced(newPhase) {
    if (newPhase === 'clues') {
      this.room.gameState.turnOrder = this.shuffleArray([...this.room.roundPlayers.keys()])
    }
  }

  resetGame() {
    this.room.gameState = {}
  }

  updateSettings(settings) {
    const { category, imposterCount, wordHints } = settings
    if (category !== undefined && category !== null && category !== '' && !this.getAvailableCategories().some(option => option.name === category)) {
      return { success: false, error: 'Invalid category selected.' }
    }
    if (imposterCount != null && (!Number.isInteger(imposterCount) || imposterCount < 1 || imposterCount > Math.max(1, this.room.connectedPlayers().length - 1))) {
      return { success: false, error: 'Choose fewer imposters than connected players.' }
    }
    if ('category' in settings) this.room.gameState.selectedCategory = category || null
    if (imposterCount != null) this.room.gameState.imposterCount = imposterCount
    if (typeof wordHints === 'boolean') this.room.gameState.wordHints = wordHints
    return { success: true }
  }

  getAvailableCategories() {
    return imposterCategories.map(category => ({
      name: onlineCategoryIds[category] ?? category,
      emoji: categoryDefinitions[category].emoji,
      wordCount: getImposterWordCount(category),
    }))
  }
}
