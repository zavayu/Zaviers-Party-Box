import { useState } from 'react'

export default function RoomInvite({ gameTitle, gameType, roomCode, compact }) {
  const [feedback, setFeedback] = useState('')
  const [manual, setManual] = useState(false)
  const url = new URL(`/online/${gameType}/${roomCode}`, window.location.origin).href
  const share = typeof navigator.share === 'function'

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setManual(false)
      setFeedback('Invite link copied.')
    } catch {
      setManual(true)
      setFeedback('Select and copy the link below.')
    }
  }

  async function shareInvite() {
    try {
      await navigator.share({ title: `Play ${gameTitle}`, text: `Join room ${roomCode} in Zavier’s Party Box.`, url })
    } catch (error) {
      if (error?.name !== 'AbortError') await copyLink()
    }
  }

  return (
    <section className="online-invite-card">
      <div className="online-invite-heading">
        <div>
          {compact ? <h3>Invite players</h3> : (
            <>
              <h2 className="online-heading">Invite players</h2>
              <p className="online-status">Send the link or share this room code.</p>
            </>
          )}
        </div>
        <code className="online-room-code" aria-label={`Room code ${roomCode}`}>{roomCode}</code>
      </div>
      <div className="online-invite-actions">
        {share && <button type="button" className="online-button" onClick={shareInvite}>Share invite</button>}
        <button type="button" className="online-button" onClick={copyLink}>Copy invite link</button>
      </div>
      <p className={feedback ? 'online-status' : 'sr-only'} role="status">{feedback}</p>
      {manual && (
        <label className="online-field">
          Invite link
          <input className="online-input" readOnly value={url}
            autoFocus onFocus={event => event.target.select()}
          />
        </label>
      )}
    </section>
  )
}
