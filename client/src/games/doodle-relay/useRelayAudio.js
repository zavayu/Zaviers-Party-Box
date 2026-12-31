import { useGameAudio } from '../../hooks/useGameAudio'

const folder = 'sounds/doodle-relay'
const effects = {
  tool: `${folder}/tool.wav`,
  submit: `${folder}/submit.wav`,
  reveal: `${folder}/reveal.wav`,
}

export function useRelayAudio(musicActive) {
  return useGameAudio({ music: `${folder}/loop.wav`, effects, musicActive })
}
