import { creatureParts, duoPlayerCount, duoRoundCount, sandwichMinPlayers } from '../../../../shared/relayRound.mjs'

export const relayModes = {
  classic: {
    title: 'Classic Relay',
    description: 'One secret prompt goes around the table. See how far it wanders.',
  },
  everyone: {
    title: 'Everyone Starts',
    description: 'Everyone starts a private prompt. Draw and guess your way through each other’s chains.',
  },
  duo: {
    title: 'Doodle Duo',
    description: 'Two players swap drawing and guessing roles across four secret prompts.',
    fixedPlayers: duoPlayerCount,
    details: `Reveal all ${duoRoundCount} rounds together.`,
  },
  knockoff: {
    title: 'Knock-Off',
    description: 'Take a look, hide the drawing, then recreate it from memory. The clock gets shorter with each pass.',
  },
  icebreaker: {
    title: 'Icebreaker',
    description: 'Pick one question for the table. Everyone draws their own answer, then you see them all together.',
  },
  exquisite: {
    title: 'Exquisite Corpse',
    description: 'Three artists build one creature. Each gets a glimpse of the edge where their part joins the last.',
    fixedPlayers: creatureParts.length,
  },
  sandwich: {
    title: 'Sandwich',
    description: 'Write a prompt, pass the drawing through one or more redraws, then ask the last player what they see.',
    minPlayers: sandwichMinPlayers,
  },
}
