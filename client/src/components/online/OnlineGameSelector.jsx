import GameMenu from '../GameMenu'

const games = [
  {
    to: '/online/word-chain',
    title: 'Word Chain',
    cover: 'word-chain',
    description: 'Turn the end of the last word into the start of yours before time runs out.',
    detail: '2–8 players',
  },
  {
    to: '/online/imposter',
    title: 'Imposter',
    cover: 'imposter',
    description: 'Find the player who doesn’t know the secret word.',
    detail: '3–10 players',
  },
  {
    to: '/online/doodle-relay',
    title: 'Doodle Relay',
    cover: 'doodle-relay',
    description: 'Pass drawings and guesses around an online room.',
    detail: '2–10 players',
  },
  {
    to: '/online/sketch-party',
    title: 'Sketch Party',
    cover: 'sketch-party',
    description: 'Draw a secret prompt while your friends race to guess it.',
    detail: '2–8 players',
  },
  {
    to: '/online/wordle',
    title: 'Wordle',
    cover: 'wordle',
    description: 'Race to solve the same five-letter word.',
    detail: '2–8 players',
  },
  {
    to: '/online/word-hunt',
    title: 'Word Hunt',
    cover: 'hunt',
    description: 'Swipe to form words and compete for the highest score.',
    detail: '2–8 players',
  },
]

export default function OnlineGameSelector() {
  return <GameMenu title="Online" intro="Pick a game, then create or join a room." items={games} />
}
