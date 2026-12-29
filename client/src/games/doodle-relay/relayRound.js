import { drawDoodleRelayPrompt } from '../../game-data/doodleRelayPrompts.js'

export const quickPasses = 2
export const duoPlayerCount = 2
export const duoRoundCount = 4
export const creatureParts = ['Head', 'Body', 'Feet']
export const sandwichMinPlayers = 4

export function createRelayRound(players, mode, length, previousPrompts = []) {
  const roundPlayers = mode === 'duo' ? players.slice(0, duoPlayerCount)
    : mode === 'exquisite' ? players.slice(0, creatureParts.length)
      : players
  const excluded = [...previousPrompts]
  const chains = Array.from({ length: mode === 'everyone' ? roundPlayers.length : mode === 'duo' ? duoRoundCount : 1 }, () => {
    const prompt = mode === 'classic' || mode === 'duo' ? drawDoodleRelayPrompt(excluded) : null
    if (prompt) excluded.push(prompt)
    return { prompt, entries: [] }
  })
  return {
    mode,
    view: 'handoff',
    players: roundPlayers,
    step: 0,
    passCount: length === 'full' ? players.length - 1 : quickPasses,
    chains,
  }
}

export function getRelayTurn(round) {
  const { mode, players, step, passCount } = round
  const count = players.length
  if (mode === 'duo') {
    const chainIndex = Math.floor(step / 2)
    if (chainIndex >= round.chains.length) return null
    return {
      chainIndex,
      playerIndex: (chainIndex + step % 2) % duoPlayerCount,
      kind: step % 2 === 0 ? 'drawing' : 'guess',
    }
  }

  if (mode === 'classic') {
    if (step >= count) return null
    return { playerIndex: step, chainIndex: 0, kind: step % 2 === 0 ? 'drawing' : 'guess' }
  }

  if (mode === 'knockoff') {
    if (step >= count) return null
    return { playerIndex: step, chainIndex: 0, kind: step === 0 ? 'drawing' : 'redraw' }
  }

  if (mode === 'icebreaker') {
    if (step > count) return null
    return { playerIndex: step % count, chainIndex: 0, kind: step === 0 ? 'prompt' : 'drawing' }
  }

  if (mode === 'exquisite') {
    if (step >= count) return null
    return { playerIndex: step, chainIndex: 0, kind: 'drawing', part: creatureParts[step] }
  }

  if (mode === 'sandwich') {
    if (step >= count) return null
    const kind = step === 0 ? 'prompt' : step === 1 ? 'drawing' : step === count - 1 ? 'guess' : 'redraw'
    return { playerIndex: step, chainIndex: 0, kind }
  }

  if (step < count) return { playerIndex: step, chainIndex: step, kind: 'prompt' }

  const playStep = step - count
  const pass = Math.floor(playStep / count) + 1
  if (pass > passCount) return null

  const playerIndex = playStep % count
  return {
    playerIndex,
    chainIndex: (playerIndex + count - pass) % count,
    kind: pass % 2 === 1 ? 'drawing' : 'guess',
    pass,
  }
}

export function getRelayDrawingSeconds(round, startingSeconds) {
  if (round?.mode !== 'knockoff') return startingSeconds
  return Math.max(Math.min(10, startingSeconds), Math.round(startingSeconds * 0.8 ** round.step))
}

export function finishRelayTurn(round, value) {
  if (round.view !== 'turn') return round
  const turn = getRelayTurn(round)
  if (!turn) return round
  const { chainIndex, playerIndex, kind } = turn
  const chains = round.chains.map((chain, index) => {
    if (index !== chainIndex) return chain
    if (kind === 'prompt') return { ...chain, prompt: value }
    return { ...chain, entries: [...chain.entries, { kind, value, playerIndex }] }
  })
  const nextRound = { ...round, chains, step: round.step + 1, drawingEndsAt: null }
  return { ...nextRound, view: getRelayTurn(nextRound) ? 'handoff' : 'ready' }
}
