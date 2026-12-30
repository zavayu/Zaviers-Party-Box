import { drawDoodleRelayPrompt } from '../../shared/doodleRelayPrompts.mjs'
import { getRelayDrawingSeconds } from '../../shared/relayRound.mjs'
import {
  defaultRelaySettings, onlineRelayModes, planOnlineRelay, relayDrawingLimit, relayDrawingTimes, relayPeekMs, relayTextMs,
} from '../../shared/onlineRelayRules.mjs'
import { BaseGame } from './BaseGame.js'

const questionFallback = 'What would you bring on a trip to the moon?'
const isTextTurn = kind => kind === 'prompt' || kind === 'guess'

function validImage(value) {
  if (value === null) return true
  if (typeof value !== 'string' || value.length > relayDrawingLimit) return false
  const match = /^data:image\/(png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match) return false
  const bytes = Buffer.from(match[2], 'base64')
  if (match[1] === 'png') {
    return bytes.length > 32 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
      && bytes.toString('ascii', 12, 16) === 'IHDR'
      && bytes.readUInt32BE(16) <= 480 && bytes.readUInt32BE(20) <= 600
  }
  if (bytes.length < 30 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') return false
  switch (bytes.toString('ascii', 12, 16)) {
    case 'VP8X':
      return !(bytes[20] & 2) && bytes.readUIntLE(24, 3) < 480 && bytes.readUIntLE(27, 3) < 600
    case 'VP8L': {
      const dimensions = bytes.readUInt32LE(21)
      return bytes[20] === 0x2f && (dimensions & 0x3fff) < 480 && ((dimensions >>> 14) & 0x3fff) < 600
    }
    case 'VP8 ':
      return bytes.subarray(23, 26).toString('hex') === '9d012a'
        && (bytes.readUInt16LE(26) & 0x3fff) <= 480 && (bytes.readUInt16LE(28) & 0x3fff) <= 600
    default:
      return false
  }
}

function validDrawing(value) {
  return value === null || (value && typeof value.image === 'string' && validImage(value.image)
    && validImage(value.seam) && value.image.length + (value.seam?.length ?? 0) <= relayDrawingLimit)
}

export class DoodleRelayGame extends BaseGame {
  constructor(room, onUpdate) {
    super(room, onUpdate)
    this.settings = { ...defaultRelaySettings }
    this.roundNumber = 0
  }

  getPlayerLimits() {
    return onlineRelayModes[this.settings.mode]
  }

  updateSettings({ mode, length, drawingSeconds }) {
    if (!Object.hasOwn(onlineRelayModes, mode) || !['quick', 'full'].includes(length) || !relayDrawingTimes.includes(drawingSeconds)) {
      return { success: false, error: 'Choose a valid preset, relay length, and drawing time.' }
    }
    this.settings = { mode, length, drawingSeconds }
    return { success: true }
  }

  initializeGame() {
    const previous = this.chains?.map(chain => chain.prompt) ?? []
    const plan = planOnlineRelay([...this.room.roundPlayers.values()], this.settings, previous)
    this.chains = plan.chains
    this.stages = plan.stages
    this.roundNumber++
    this.stage = -1
    this.albumIndex = 0
  }

  onRoundStarted() {
    this.nextStage()
  }

  nextStage() {
    this.resetGame()
    while (++this.stage < this.stages.length) {
      const tasks = this.stages[this.stage]
      this.pending = new Map(tasks.map(task => [task.playerId, task]))
      for (const task of tasks) {
        if (!this.room.players.has(task.playerId)) this.complete(task, null)
      }
      if (!this.pending.size) continue

      const kind = tasks[0].kind
      const duration = isTextTurn(kind)
        ? relayTextMs
        : 1000 * getRelayDrawingSeconds({ mode: this.settings.mode, step: this.stage }, this.settings.drawingSeconds)
      const preview = kind === 'redraw' ? relayPeekMs : 0
      const now = Date.now()
      this.peekEndsAt = now + preview
      this.endsAt = now + duration + preview
      this.timer = setTimeout(() => {
        for (const task of this.pending.values()) this.complete(task, null)
        this.nextStage()
        this.publish()
      }, duration + preview).unref()
      return
    }
    this.room.gamePhase = 'results'
  }

  complete(task, value) {
    this.pending.delete(task.playerId)
    const chain = this.chains[task.chainIndex]
    if (task.kind === 'prompt') {
      chain.prompt = value ?? (this.settings.mode === 'icebreaker'
        ? questionFallback
        : drawDoodleRelayPrompt(this.chains.map(item => item.prompt)))
    } else {
      const entry = { playerId: task.playerId, kind: task.kind, part: task.part }
      if (isTextTurn(task.kind)) entry.value = value
      else {
        entry.value = value?.image ?? null
        if (task.part) entry.seam = value?.seam ?? null
      }
      chain.entries.push(entry)
    }
  }

  onPlayerRemoved(playerId) {
    if (this.room.gamePhase !== 'playing') return
    const task = this.pending.get(playerId)
    if (!task) return
    this.complete(task, null)
    if (!this.pending.size) this.nextStage()
  }

  handleGameMessage(playerId, message) {
    if (message.roundNumber !== this.roundNumber) return { success: false, error: 'This action is from another round.' }
    if (message.type === 'showRelayAlbum') {
      const index = message.index
      if (this.room.gamePhase !== 'results' || !this.room.isHost(playerId) || !Number.isInteger(index) || !this.chains[index]) {
        return { success: false, error: 'This album is unavailable.' }
      }
      this.albumIndex = index
      return { success: true }
    }
    if (message.type !== 'submitRelayTurn') return { success: false, error: 'Unknown Doodle Relay action.' }
    const task = this.pending?.get(playerId)
    if (this.room.gamePhase !== 'playing' || message.stage !== this.stage || !task || Date.now() >= this.endsAt) {
      return { success: false, error: 'That turn has ended.' }
    }
    const value = isTextTurn(task.kind) && typeof message.value === 'string' ? message.value.trim() : message.value
    if (isTextTurn(task.kind) ? typeof value !== 'string' || !value.length || value.length > 100 : !validDrawing(value)) {
      return { success: false, error: 'This entry could not be saved.' }
    }
    this.complete(task, value)
    if (!this.pending.size) this.nextStage()
    return { success: true }
  }

  getPublicGameState(viewerId) {
    const state = { settings: this.settings, roundNumber: this.roundNumber }
    if (this.room.gamePhase === 'lobby') return state
    if (this.room.gamePhase === 'results') {
      const { ownerId, prompt, entries } = this.chains[this.albumIndex]
      state.album = {
        index: this.albumIndex, count: this.chains.length, ownerId, prompt,
        entries: entries.map(({ playerId, kind, part, value }) => ({ playerId, kind, part, value })),
      }
      return state
    }
    const now = Date.now()
    const task = this.pending.get(viewerId)
    const tasks = this.stages[this.stage]
    const chain = task && this.chains[task.chainIndex]
    const previous = chain?.entries.at(-1)
    const peekRemainingMs = Math.max(0, this.peekEndsAt - now)
    return {
      ...state,
      stage: this.stage,
      stageCount: this.stages.length,
      completedCount: tasks.length - this.pending.size,
      taskCount: tasks.length,
      activePlayerId: this.pending.size === 1 && tasks.length === 1 ? this.pending.keys().next().value : undefined,
      timeRemainingMs: Math.max(0, this.endsAt - now),
      task: task && {
        kind: task.kind,
        part: task.part,
        prompt: task.kind === 'drawing' && !task.part
          ? (this.settings.mode === 'icebreaker' ? chain.prompt : previous ? previous.value : chain.prompt)
          : undefined,
        drawing: task.part ? previous?.seam
          : task.kind === 'guess' || (task.kind === 'redraw' && peekRemainingMs > 0) ? previous?.value : undefined,
        peekRemainingMs,
      },
    }
  }

  resetGame() {
    clearTimeout(this.timer)
    this.timer = null
  }
}
