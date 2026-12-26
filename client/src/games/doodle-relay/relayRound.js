import { drawDoodleRelayPrompt } from '../../game-data/doodleRelayPrompts.js'

export const quickPasses = 2
export const duoPlayerCount = 2
export const duoRoundCount = 4

export function createRelayRound(players, mode, length, previousPrompts = []) {
  const isDuo = mode === 'duo'
  const excluded = [...previousPrompts]
  return {
    mode,
    view: 'handoff',
    players: isDuo ? players.slice(0, duoPlayerCount) : players,
    step: 0,
    passCount: length === 'full' ? players.length - 1 : quickPasses,
    chains: mode === 'everyone'
      ? players.map(() => ({ prompt: null, entries: [] }))
      : Array.from({ length: isDuo ? duoRoundCount : 1 }, () => {
        const prompt = drawDoodleRelayPrompt(excluded)
        excluded.push(prompt)
        return { prompt, entries: [] }
      }),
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

export function finishRelayTurn(round, value) {
  if (round.view !== 'turn') return round
  const { chainIndex, playerIndex, kind } = getRelayTurn(round)
  const chains = round.chains.map((chain, index) => {
    if (index !== chainIndex) return chain
    if (kind === 'prompt') return { ...chain, prompt: value }
    return { ...chain, entries: [...chain.entries, { kind, value, playerIndex }] }
  })
  const nextRound = { ...round, chains, step: round.step + 1, drawingEndsAt: null }
  return { ...nextRound, view: getRelayTurn(nextRound) ? 'handoff' : 'ready' }
}
