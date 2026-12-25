import { categoryDefinitions, imposterWordKey } from './imposterCatalog.js'
import { clueCrewExtraDecks } from './clueCrewExtraDecks.js'
import { clueCrewImposterAdditions, clueCrewImposterExclusions } from './clueCrewImposterAdditions.js'
import { clueCrewPromptExpansions } from './clueCrewPromptExpansions.js'

function uniquePrompts(prompts) {
  const wordsByKey = new Map()
  for (const word of prompts) {
    const key = imposterWordKey(word)
    if (!wordsByKey.has(key)) wordsByKey.set(key, word)
  }
  return [...wordsByKey.values()]
}

const originalDecks = [
  {
    id: 'everyday',
    name: 'Everyday Things',
    suit: '♦',
    prompts: [
      'Alarm clock', 'Backpack', 'Beach towel', 'Bike helmet', 'Blender', 'Bookshelf',
      'Bubble wrap', 'Calculator', 'Can opener', 'Car keys', 'Cereal box', 'Clothespin',
      'Coffee mug', 'Colander', 'Doorbell', 'Flashlight', 'Fly swatter', 'Garden hose',
      'Hairbrush', 'Ice cube tray', 'Jigsaw puzzle', 'Laundry basket', 'Lunch box',
      'Measuring tape', 'Microwave', 'Mouse pad', 'Oven mitt', 'Paper clip',
      'Pencil sharpener', 'Picture frame', 'Pillowcase', 'Playing cards', 'Rain boots',
      'Remote control', 'Roller skates', 'Rubber band', 'Safety pin', 'Salt shaker',
      'Scissors', 'Shopping cart', 'Smoke alarm', 'Snow globe', 'Soap dispenser',
      'Sunglasses', 'Toothbrush', 'Trash can', 'Umbrella', 'Water bottle',
    ],
  },
  {
    id: 'animals',
    name: 'Animal Kingdom',
    suit: '♠',
    imposterCategory: 'Animals',
    prompts: [
      'Alligator', 'Anteater', 'Armadillo', 'Bald eagle', 'Beaver', 'Bison',
      'Black bear', 'Blue whale', 'Bullfrog', 'Butterfly', 'Camel', 'Chameleon',
      'Cheetah', 'Chipmunk', 'Clownfish', 'Dolphin', 'Elephant', 'Flamingo',
      'Giraffe', 'Gorilla', 'Great white shark', 'Hedgehog', 'Hermit crab',
      'Hippopotamus', 'Hummingbird', 'Jellyfish', 'Kangaroo', 'Koala', 'Ladybug',
      'Lemur', 'Lobster', 'Meerkat', 'Moose', 'Octopus', 'Orangutan', 'Ostrich',
      'Panda', 'Peacock', 'Penguin', 'Platypus', 'Polar bear', 'Porcupine',
      'Raccoon', 'Sea otter', 'Seahorse', 'Sloth', 'Snowy owl', 'Zebra',
    ],
  },
  {
    id: 'food',
    name: 'Food & Drink',
    suit: '♥',
    imposterCategory: 'Food',
    prompts: [
      'Apple pie', 'Avocado toast', 'Bagel', 'Banana bread', 'Blueberry muffin',
      'Breakfast burrito', 'Brownie', 'Bubble tea', 'Candy cane', 'Caramel apple',
      'Carrot cake', 'Cheeseburger', 'Chicken nuggets', 'Chocolate milk',
      'Cinnamon roll', 'Corn on the cob', 'Cotton candy', 'Croissant', 'Cupcake',
      'Deviled eggs', 'Dumplings', 'French fries', 'French toast', 'Fried rice',
      'Garlic bread', 'Gingerbread house', 'Grapefruit', 'Grilled cheese',
      'Guacamole', 'Hot chocolate', 'Hot dog', 'Ice cream cone', 'Jelly beans',
      'Lemonade', 'Mac and cheese', 'Mashed potatoes', 'Milkshake', 'Nachos',
      'Oatmeal', 'Onion rings', 'Pancakes', 'Pepperoni pizza', 'Popcorn',
      'Potato chips', 'Soft pretzel', 'Spaghetti', 'Strawberry jam', 'Waffles',
    ],
  },
  {
    id: 'actions',
    name: 'On the Move',
    suit: '♣',
    prompts: [
      'Arm wrestling', 'Blowing a kiss', 'Bowling', 'Brushing your teeth',
      'Building a sandcastle', 'Catching a fish', 'Changing a tire', 'Climbing a tree',
      'Cracking an egg', 'Doing a cartwheel', 'Drawing a picture', 'Driving a bus',
      'Dusting a shelf', 'Feeding a baby', 'Flying a kite', 'Giving a haircut',
      'Hammering a nail', 'Hanging laundry', 'Hula hooping', 'Ice skating',
      'Juggling', 'Jumping rope', 'Knitting a scarf', 'Making a snow angel',
      'Making the bed', 'Mowing the lawn', 'Opening a present', 'Packing a suitcase',
      'Painting a wall', 'Peeling a banana', 'Playing air guitar', 'Playing drums',
      'Popping a balloon', 'Raking leaves', 'Reading a map', 'Riding a horse',
      'Rowing a boat', 'Shoveling snow', 'Singing karaoke', 'Skipping stones',
      'Taking a selfie', 'Throwing a frisbee', 'Tying a shoelace', 'Vacuuming',
      'Walking a dog', 'Washing dishes', 'Watering plants', 'Whistling',
    ],
  },
  ...clueCrewExtraDecks,
]

const imposterDecks = Object.entries(categoryDefinitions).map(([category, { groups }]) => {
  const existing = originalDecks.find(deck => deck.imposterCategory === category)
  const excludedWords = new Set((clueCrewImposterExclusions[category] ?? []).map(imposterWordKey))
  const sharedPrompts = groups.flatMap(([, words]) => words)
  return {
    id: existing?.id ?? category.toLowerCase().replace(/[ _]/g, '-'),
    name: existing?.name ?? category.replaceAll('_', ' '),
    suit: existing?.suit ?? '♦',
    prompts: [
      ...(existing?.prompts ?? []),
      ...sharedPrompts.filter(word => !excludedWords.has(imposterWordKey(word))),
      ...(clueCrewImposterAdditions[category] ?? []),
    ],
  }
})

export const clueCrewDecks = [
  ...originalDecks.filter(deck => !deck.imposterCategory),
  ...imposterDecks,
].map(deck => ({
  ...deck,
  prompts: uniquePrompts([...deck.prompts, ...(clueCrewPromptExpansions[deck.id] ?? [])]),
}))

const idsByGroup = [
  ['Everyday Life', ['everyday', 'food', 'clothing', 'colors', 'furniture', 'kitchen-tools', 'school', 'school-supplies', 'vehicles']],
  ['Entertainment', ['movies', 'tv-shows', 'celebrities', 'pop-culture', 'spongebob', 'anime', 'superheroes', '1980s', 'gen-z']],
  ['People & Places', ['cities', 'countries', 'current-events', 'professions', 'us-presidents', 'brands']],
  ['Games & Hobbies', ['actions', 'sports', 'hobbies', 'instruments', 'amusement-parks', 'board-games', 'video-games', 'clash-royale']],
  ['Nature & Science', ['animals', 'body', 'nature', 'weather', 'technology', 'camping-gear']],
]

const decksById = new Map(clueCrewDecks.map(deck => [deck.id, deck]))
const groupedIds = new Set(idsByGroup.flatMap(([, ids]) => ids))
const ungroupedDecks = clueCrewDecks.filter(deck => !groupedIds.has(deck.id))

export const clueCrewDeckGroups = idsByGroup.map(([name, ids]) => ({
  name,
  decks: ids.map(id => decksById.get(id)).filter(Boolean),
}))
if (ungroupedDecks.length) {
  clueCrewDeckGroups.push({ name: 'Other Decks', decks: ungroupedDecks })
}

export function shufflePrompts(prompts) {
  const shuffled = [...prompts]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    const prompt = shuffled[index]
    shuffled[index] = shuffled[randomIndex]
    shuffled[randomIndex] = prompt
  }
  return shuffled
}
