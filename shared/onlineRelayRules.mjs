import { drawDoodleRelayPrompt } from './doodleRelayPrompts.mjs'
import { creatureParts, duoPlayerCount, getRelayTurn, quickPasses, sandwichMinPlayers } from './relayRound.mjs'

export const relayDrawingTimes = [30, 45, 60, 90, 120, 180]
export const relayDrawingLimit = 64 * 1024
export const relayPeekMs = 7_000
export const relayTextMs = 45_000
export const defaultRelaySettings = { mode: 'everyone', length: 'quick', drawingSeconds: 60 }
export const onlineRelayModes = {
  classic: { minPlayers: 2 },
  everyone: { minPlayers: 2 },
  duo: { minPlayers: duoPlayerCount, maxPlayers: duoPlayerCount },
  knockoff: { minPlayers: 2 },
  icebreaker: { minPlayers: 2 },
  exquisite: { minPlayers: creatureParts.length },
  sandwich: { minPlayers: sandwichMinPlayers },
}

export function planOnlineRelay(players, settings, excluded = []) {
  const { mode, length } = settings
  const count = players.length
  const chains = []
  const stages = []
  const usedPrompts = [...excluded]
  function chain(owner, generated = false) {
    const prompt = generated ? drawDoodleRelayPrompt(usedPrompts) : null
    if (prompt) usedPrompts.push(prompt)
    return chains.push({ ownerId: players[owner].id, prompt, entries: [] }) - 1
  }
  function task(playerIndex, chainIndex, kind, part) {
    return { playerId: players[playerIndex].id, chainIndex, kind, part }
  }
  function rotatingStage(kind, pass, part) {
    return players.map((_, index) => task((index + pass) % count, index, kind, part))
  }

  if (mode === 'everyone') {
    players.forEach((_, index) => chain(index))
    stages.push(rotatingStage('prompt', 0))
    const passes = length === 'full' ? count - 1 : Math.min(quickPasses, count - 1)
    for (let pass = 1; pass <= passes; pass++) {
      stages.push(rotatingStage(pass % 2 ? 'drawing' : 'guess', pass))
    }
    // Two players still get a guess on the drawing made from their own prompt.
    if (count === 2) stages.push(rotatingStage('guess', 2))
  } else if (mode === 'duo') {
    for (let pair = 0; pair < 2; pair++) {
      const ids = [chain(0, true), chain(1, true)]
      stages.push(ids.map((id, index) => task(index, id, 'drawing')))
      stages.push(ids.map((id, index) => task(1 - index, id, 'guess')))
    }
  } else if (mode === 'icebreaker') {
    chain(0)
    stages.push([task(0, 0, 'prompt')], players.map((_, index) => task(index, 0, 'drawing')))
  } else if (mode === 'exquisite') {
    players.forEach((_, index) => chain(index))
    creatureParts.forEach((part, pass) => stages.push(rotatingStage('drawing', pass, part)))
  } else {
    chain(0, mode === 'classic')
    for (let step = 0; step < count; step++) {
      const turn = getRelayTurn({ mode, players, step })
      stages.push([task(turn.playerIndex, turn.chainIndex, turn.kind)])
    }
  }
  return { chains, stages }
}
