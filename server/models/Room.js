import { randomBytes, randomUUID } from 'node:crypto'

export class Room {
  constructor(code, gameType) {
    this.code = code
    this.gameType = gameType
    this.hostId = null
    this.players = new Map()
    this.roundPlayers = new Map()
    this.gamePhase = 'lobby'
    this.gameState = {}
    this.gameInstance = null
  }

  addPlayer(connectionId, name, icon = null) {
    const player = {
      id: randomUUID(),
      name,
      icon,
      connectionId,
      reconnectToken: randomBytes(32).toString('base64url'),
    }
    this.players.set(player.id, player)
    this.hostId ??= player.id
    return player
  }

  reconnectPlayer(connectionId, reconnectToken) {
    if (typeof reconnectToken !== 'string' || !reconnectToken) return null
    const player = [...this.players.values()].find(candidate => candidate.reconnectToken === reconnectToken)
    if (!player) return null
    const oldConnectionId = player.connectionId
    player.connectionId = connectionId
    player.disconnectMarker = null
    return { player, oldConnectionId }
  }

  disconnectPlayer(playerId, connectionId) {
    const player = this.players.get(playerId)
    if (player?.connectionId !== connectionId) return null
    player.connectionId = null
    player.disconnectMarker = Symbol()
    return player.disconnectMarker
  }

  removePlayer(playerId) {
    this.players.delete(playerId)
    if (this.hostId === playerId) {
      this.hostId = this.connectedPlayers()[0]?.id ?? this.players.keys().next().value ?? null
    }
  }

  connectedPlayers() {
    return [...this.players.values()].filter(player => player.connectionId !== null)
  }

  startRound(players) {
    this.roundPlayers = new Map(players.map(({ id, name, icon }) => [id, { id, name, icon }]))
  }

  connectedRoundPlayers() {
    return this.connectedPlayers().filter(player => this.roundPlayers.has(player.id))
  }

  getPublicPlayer({ id, name, icon }) {
    return { id, name, icon, isHost: this.isHost(id), isConnected: Boolean(this.players.get(id)?.connectionId) }
  }

  getRoomState(viewerId) {
    return {
      code: this.code,
      gameType: this.gameType,
      players: [...this.players.values()].map(player => this.getPublicPlayer(player)),
      roundPlayers: [...this.roundPlayers.values()].map(player => this.getPublicPlayer(player)),
      gamePhase: this.gamePhase,
      gameState: this.gameInstance?.getPublicGameState(viewerId) ?? {},
    }
  }

  isHost(playerId) {
    return this.hostId === playerId
  }

  resetForNewGame() {
    this.gameInstance?.resetGame()
    this.gamePhase = 'lobby'
    this.roundPlayers.clear()
    this.gameState = {}
  }
}
