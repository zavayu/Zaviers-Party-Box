import { useId } from 'react'
import {
  animalCharacterOptions, decodeAnimalCharacter, encodeAnimalCharacter, toAnimalCharacter,
} from '../../../../shared/animalCharacters.mjs'
import AnimalCharacter from '../AnimalCharacter'

const customizationFields = [
  {
    field: 'face', label: 'Face',
    icon: <><circle cx="12" cy="12" r="8.5" /><path d="M9 14a3.5 3.5 0 0 0 6 0M9 10h.01M15 10h.01" /></>,
  },
  {
    field: 'hair', label: 'Hair',
    icon: <><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="m8 8 12 12M8 16 20 4" /></>,
  },
  {
    field: 'color', label: 'Fur or skin color',
    icon: <><path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z" /><path d="M7 12h.01M10 7.5h.01M15 7.5h.01" /></>,
  },
  {
    field: 'accessory', label: 'Accessory',
    icon: <><circle cx="6.5" cy="13.5" r="3.5" /><circle cx="17.5" cy="13.5" r="3.5" /><path d="M10 13c.7-2 3.3-2 4 0M3 12l1-5m17 5-1-5" /></>,
  },
]

function CharacterOption({ field, label, icon, value, onChange }) {
  const options = Object.entries(animalCharacterOptions[field])
  const index = options.findIndex(([id]) => id === value)
  const [previous] = options[(index + options.length - 1) % options.length]
  const [next] = options[(index + 1) % options.length]

  return (
    <div className="online-character-option" role="group" aria-label={label}>
      <button type="button" aria-label={`Previous ${label.toLowerCase()} option`} onClick={() => onChange(field, previous)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
      </button>
      <div className="online-character-value">
        <svg viewBox="0 0 24 24" aria-hidden="true"><title>{label}</title>{icon}</svg>
        <span role="status"><span className="sr-only">{label}: </span>{options[index][1]}</span>
      </div>
      <button type="button" aria-label={`Next ${label.toLowerCase()} option`} onClick={() => onChange(field, next)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
      </button>
    </div>
  )
}

export default function OnlinePlayerFields({ profile, onChange }) {
  const fieldId = useId()
  const character = decodeAnimalCharacter(toAnimalCharacter(profile.icon))

  function choose(field, value) {
    onChange({ ...profile, icon: encodeAnimalCharacter({ ...character, [field]: value }) })
  }

  return (
    <>
      <label className="online-field">
        Your name
        <input className="online-input" value={profile.name} maxLength={20} autoComplete="nickname"
          onChange={event => onChange({ ...profile, name: event.target.value })}
        />
      </label>
      <fieldset className="online-character-field">
        <legend>Your character</legend>
        <div className="online-character-preview" aria-hidden="true">
          <AnimalCharacter character={character} />
        </div>
        <div className="online-animal-choices" role="group" aria-label="Animal">
          {Object.entries(animalCharacterOptions.animal).map(([animal, label]) => (
            <label key={animal} className="online-animal-choice">
              <input type="radio" className="sr-only" name={fieldId} checked={character.animal === animal}
                onChange={() => choose('animal', animal)}
              />
              {label}
            </label>
          ))}
        </div>
        <div className="online-character-options">
          {customizationFields.map(option => (
            <CharacterOption key={option.field} {...option} value={character[option.field]} onChange={choose} />
          ))}
        </div>
      </fieldset>
    </>
  )
}
