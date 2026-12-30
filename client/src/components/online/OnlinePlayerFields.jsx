import { useId } from 'react'
import { playerAvatars } from '../../../../shared/playerAvatars.mjs'
import ImposterPlayerIcon from '../ImposterPlayerIcon'

const avatarOptions = [{ icon: null, label: 'Default avatar' }, ...playerAvatars]

export default function OnlinePlayerFields({ profile, onChange }) {
  const fieldId = useId()
  return (
    <>
      <label className="online-field">
        Your name
        <input className="online-input" value={profile.name} maxLength={20} autoComplete="nickname"
          onChange={event => onChange({ ...profile, name: event.target.value })}
        />
      </label>
      <fieldset className="online-avatar-field">
        <legend>Your avatar</legend>
        <div className="online-avatar-options">
          {avatarOptions.map(({ icon, label }) => (
            <label key={label} className="online-avatar-choice" title={label}>
              <input type="radio" className="sr-only" name={`${fieldId}-avatar`}
                aria-label={label} checked={profile.icon === icon}
                onChange={() => onChange({ ...profile, icon })}
              />
              <ImposterPlayerIcon icon={icon} showPlaceholder />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  )
}
