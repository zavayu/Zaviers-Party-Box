export const animalCharacterOptions = {
  animal: { fox: 'Fox', panda: 'Panda', frog: 'Frog', cat: 'Cat' },
  face: { bright: 'Bright', sleepy: 'Sleepy', cheeky: 'Cheeky', grin: 'Grin', surprised: 'Surprised' },
  hair: { none: 'Natural', swoop: 'Swoop', tuft: 'Tuft', mohawk: 'Mohawk', curls: 'Curls', hat: 'Hat', crown: 'Crown' },
  color: { classic: 'Classic', dusk: 'Dusk', mint: 'Mint', berry: 'Berry', sunny: 'Sunny', sky: 'Sky' },
  accessory: { none: 'None', glasses: 'Glasses', bow: 'Bow', scarf: 'Scarf' },
}

const fields = Object.keys(animalCharacterOptions)
const defaults = { animal: 'fox', face: 'bright', hair: 'none', color: 'classic', accessory: 'none' }
const legacyAnimals = new Map([
  ['🐯', 'fox'], ['🐱', 'cat'], ['🦊', 'fox'], ['🐸', 'frog'],
  ['🐼', 'panda'], ['🐙', 'frog'], ['🦉', 'panda'], ['🐵', 'panda'],
])

export function encodeAnimalCharacter(character) {
  return ['animal', ...fields.map(field => character[field])].join(':')
}

export function randomAnimalCharacter() {
  const character = Object.fromEntries(fields.map(field => {
    const options = Object.keys(animalCharacterOptions[field])
    return [field, options[Math.floor(Math.random() * options.length)]]
  }))
  return encodeAnimalCharacter(character)
}

export function decodeAnimalCharacter(icon) {
  if (typeof icon !== 'string' || icon.length > 64 || !icon.startsWith('animal:')) return null
  const values = icon.split(':').slice(1)
  if (values.length !== fields.length || !fields.every((field, index) => Object.hasOwn(animalCharacterOptions[field], values[index]))) {
    return null
  }
  return Object.fromEntries(fields.map((field, index) => [field, values[index]]))
}

export function toAnimalCharacter(icon) {
  if (decodeAnimalCharacter(icon)) return icon
  return encodeAnimalCharacter({ ...defaults, animal: legacyAnimals.get(icon) ?? defaults.animal })
}
