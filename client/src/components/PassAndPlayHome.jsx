import GameMenu from './GameMenu'
import { ROUND_SECONDS } from '../../../shared/wordHuntRules.mjs'

const games = [
  { to: '/play/imposter', title: 'Imposter', cover: 'imposter', description: 'Find the player who doesn’t know the secret word.', detail: '3+ players' },
  { to: '/play/wrong-answer', title: 'Wrong Answer', cover: 'outlier', description: 'Spot who got a different question.', detail: '3+ players' },
  { to: '/play/clue-crew', title: 'Clue Crew', cover: 'clue', description: 'Hold the phone to your forehead and guess from everyone’s clues.', detail: '2+ players' },
  { to: '/play/doodle-relay', title: 'Doodle Relay', cover: 'doodle-relay', description: 'Draw a phrase, guess the picture, and see where it ends up.', detail: '2–10 players' },
  { to: '/play/wordle', title: 'Wordle', cover: 'wordle', description: 'Guess the five-letter word in six tries.', detail: 'Solo' },
  { to: '/play/word-hunt', title: 'Word Hunt', cover: 'hunt', description: `Swipe to find as many words as you can in ${ROUND_SECONDS} seconds.`, detail: 'Solo' },
]

export default function PassAndPlayHome() {
  return <GameMenu title="Pass & Play" intro="Pick a game for the table, or play a word game on your own." items={games} />
}
