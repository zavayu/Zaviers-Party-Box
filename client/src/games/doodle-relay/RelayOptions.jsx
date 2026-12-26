import { useId } from 'react'
import { duoPlayerCount, duoRoundCount, quickPasses } from './relayRound'

function RelayChoices({ label, value, options, onChange }) {
  const name = useId()

  return (
    <fieldset className="doodle-relay-options">
      <legend>{label}</legend>
      <div className="doodle-relay-choices">
        {options.map(({ id, title, description }) => (
          <label key={id}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
            <span>{title}</span>
            <small>{description}</small>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function RelayOptions({ mode, length, playerCount, onModeChange, onLengthChange }) {
  return (
    <div className="doodle-relay-mode-picker">
      <RelayChoices label="Game mode" value={mode} onChange={onModeChange} options={[
        { id: 'classic', title: 'Classic Relay', description: 'One chain for the table' },
        { id: 'everyone', title: 'Everyone Starts', description: 'One chain per player' },
        { id: 'duo', title: 'Doodle Duo', description: `${duoPlayerCount} players · ${duoRoundCount} rounds` },
      ]} />
      {mode === 'everyone' && (
        <RelayChoices label="Relay length" value={length} onChange={onLengthChange} options={[
          { id: 'quick', title: 'Quick', description: `${quickPasses} passes` },
          { id: 'full', title: 'Full Table', description: `${playerCount - 1} passes` },
        ]} />
      )}
    </div>
  )
}
