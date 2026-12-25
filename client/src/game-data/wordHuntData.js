import wordList from 'word-list-json'
import { createDictionary } from '../../../shared/wordHuntRules.mjs'

export const WORD_HUNT_DICTIONARY = createDictionary(wordList)
