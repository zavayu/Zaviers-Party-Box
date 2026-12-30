import './animal-character.css'

const artwork = import.meta.glob('../assets/animal-characters/*.webp', {
  eager: true, import: 'default', query: '?no-inline',
})

export default function AnimalCharacter({ character }) {
  const { animal, color, face, hair, accessory } = character
  const layers = [
    `${animal}-${color}`,
    `face-${face}`,
    hair !== 'none' && `hair-${hair}`,
    accessory !== 'none' && `accessory-${accessory}`,
  ]

  return (
    <span className="animal-character" aria-hidden="true">
      {layers.filter(Boolean).map(layer => (
        <img key={layer} src={artwork[`../assets/animal-characters/${layer}.webp`]} alt="" width="128" height="128" draggable="false" />
      ))}
    </span>
  )
}
