import { decodeAnimalCharacter } from '../../../shared/animalCharacters.mjs'
import AnimalCharacter from './AnimalCharacter'

export default function ImposterPlayerIcon({ icon, showPlaceholder = false }) {
  if (!icon && !showPlaceholder) return null

  const character = decodeAnimalCharacter(icon)
  if (character) {
    return (
      <span className="imposter-player-icon has-animal-character" aria-hidden="true">
        <AnimalCharacter character={character} />
      </span>
    )
  }

  return (
    <span className="imposter-player-icon" aria-hidden="true">
      {icon || (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="12" cy="8" r="3" />
          <path d="M5 20v-1a7 7 0 0 1 14 0v1" />
        </svg>
      )}
    </span>
  )
}
