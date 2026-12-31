import { DoodleRelayGame } from './DoodleRelayGame.js'
import { ImposterGame } from './ImposterGame.js'
import { SketchPartyGame } from './SketchPartyGame.js'
import { WordChainGame } from './WordChainGame.js'
import { WordHuntGame } from './WordHuntGame.js'
import { WordleGame } from './WordleGame.js'

const games = new Map([
  ['imposter', { name: 'Imposter', minPlayers: 3, maxPlayers: 10, phase: 'roleReveal', Game: ImposterGame }],
  ['word-chain', { name: 'Word Chain', minPlayers: 2, maxPlayers: 8, phase: 'playing', Game: WordChainGame }],
  ['word-hunt', { name: 'Word Hunt', minPlayers: 2, maxPlayers: 8, phase: 'playing', Game: WordHuntGame }],
  ['wordle', { name: 'Wordle', minPlayers: 2, maxPlayers: 8, phase: 'playing', Game: WordleGame }],
  ['doodle-relay', { name: 'Doodle Relay', minPlayers: 2, maxPlayers: 10, phase: 'playing', Game: DoodleRelayGame }],
  ['sketch-party', { name: 'Sketch Party', minPlayers: 2, maxPlayers: 8, phase: 'playing', Game: SketchPartyGame }],
])

export const getGameConfig = gameType => games.get(gameType)
