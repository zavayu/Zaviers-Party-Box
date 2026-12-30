import { useState } from 'react'

export default function RoomInvite({ gameTitle, gameType, roomCode }) {
  const [feedback, setFeedback] = useState('')
  const [manual, setManual] = useState('')
  const url = new URL(`/online/${gameType}/${roomCode}`, window.location.origin).href
  const share = typeof navigator.share === 'function'

  async function copy(value, kind) {
    try {
      await navigator.clipboard.writeText(value)
      setManual('')
      setFeedback(`${kind} copied.`)
    } catch {
      setManual(kind)
      setFeedback('Select and copy the text below.')
    }
  }

  async function shareInvite() {
    try {
      await navigator.share({ title: `Play ${gameTitle}`, text: `Join room ${roomCode} in Zavier’s Party Box.`, url })
    } catch (error) {
      if (error?.name !== 'AbortError') await copy(url, 'Invite link')
    }
  }

  return (
    <section className="online-invite-card">
      <div className="online-invite-heading">
        <div>
          <h2 className="online-heading">Invite players</h2>
          <p className="online-status">Send the link or share this room code.</p>
        </div>
        <code className="online-room-code" aria-label={`Room code ${roomCode}`}>{roomCode}</code>
      </div>
      <div className="online-invite-actions">
        {share && <button type="button" className="online-button" onClick={shareInvite}>Share invite</button>}
        <button type="button" className="online-button" onClick={() => copy(url, 'Invite link')}>Copy invite link</button>
        <button type="button" className="online-button" onClick={() => copy(roomCode, 'Room code')}>Copy code</button>
      </div>
      <p className={feedback ? 'online-status' : 'sr-only'} role="status">{feedback}</p>
      {manual && (
        <label className="online-field">
          {manual}
          <input className="online-input" readOnly value={manual === 'Room code' ? roomCode : url}
            autoFocus onFocus={event => event.target.select()}
          />
        </label>
      )}
    </section>
  )
}
