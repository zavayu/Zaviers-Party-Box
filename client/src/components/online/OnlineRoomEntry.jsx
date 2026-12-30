import { useId, useState } from 'react'
import { GameSetupHeading } from '../GameSetup'
import OnlinePlayerFields from './OnlinePlayerFields'
import { OnlineRoomStatus } from './OnlineRoomStatus'

const roomCodePattern = /^[A-Z0-9]{6}$/

export default function OnlineRoomEntry({ game, gameType, gameTitle, gameIcon, status }) {
  const pickerId = useId()
  const invite = game.urlRoomCode
  const [mode, setMode] = useState(invite ? 'join' : 'create')
  const [code, setCode] = useState('')
  const [profile, setProfile] = useState(() => game.profile)
  const creating = mode === 'create'
  const roomCode = invite || code
  const actionLabel = creating ? 'Create room' : 'Join room'
  const canEnter = game.isConnected && !game.isEntering && profile.name.trim() && (creating || roomCodePattern.test(roomCode))

  function submit(event) {
    event.preventDefault()
    if (canEnter) game.enterRoom({ mode, code: roomCode, name: profile.name.trim(), icon: profile.icon })
  }

  function pasteCode(event) {
    const value = event.clipboardData.getData('text').trim()
    const roomLink = /\/online\/([^/?#]+)\/([a-z0-9]{6})\/?(?:[?#].*)?$/i.exec(value)
    if (!roomLink || roomLink[1].toLowerCase() !== gameType) return
    event.preventDefault()
    setCode(roomLink[2].toUpperCase())
    game.clearError()
  }

  return (
    <section className="online-setup-content">
      <GameSetupHeading icon={gameIcon} title={gameTitle}
        description={invite ? 'You’ve been invited to play.' : 'Play with friends online.'}
      />
      <form className="game-panel online-panel online-entry-card" onSubmit={submit}>
        <OnlineRoomStatus {...status} />
        {invite ? (
          <div className="online-invite-code">
            <span>Joining room</span>
            <strong className="online-room-code">{invite}</strong>
          </div>
        ) : (
          <fieldset className="online-room-choice">
            <legend className="sr-only">How to enter a room</legend>
            <div className="online-room-options">
              {[['create', 'Create a room'], ['join', 'Join a room']].map(([value, label]) => (
                <label className="online-room-option" key={value}>
                  <input type="radio" className="sr-only" name={pickerId}
                    checked={mode === value} disabled={game.isEntering}
                    onChange={() => { setMode(value); game.clearError() }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!invite && (creating ? (
          <p className="online-status">Start a room and share the invite with friends.</p>
        ) : (
          <label className="online-field">
            Room code
            <input className="online-input online-code-input" value={code} maxLength={6} autoComplete="off"
              autoCapitalize="characters" spellCheck={false} placeholder="6 letters or numbers"
              onChange={event => { setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); game.clearError() }}
              onPaste={pasteCode}
            />
          </label>
        ))}
        <OnlinePlayerFields profile={profile} onChange={setProfile} />
        <button type="submit" className="imposter-action" disabled={!canEnter}>
          {game.isEntering ? (creating ? 'Creating room…' : 'Joining room…') : actionLabel}
        </button>
      </form>
    </section>
  )
}
