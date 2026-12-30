import { useEffect, useId, useRef, useState } from 'react'
import OnlinePlayerFields from './OnlinePlayerFields'

export default function OnlineProfileDialog({ profile, onSave, onClose, isConnected }) {
  const [draft, setDraft] = useState(profile)
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    dialog.current.showModal()
  }, [])

  function submit(event) {
    event.preventDefault()
    const name = draft.name.trim()
    if (name && isConnected && onSave({ name, icon: draft.icon })) onClose()
  }

  return (
    <dialog ref={dialog} className="game-panel online-settings" aria-labelledby={titleId} onCancel={onClose}>
      <form className="online-panel" onSubmit={submit}>
        <h2 className="online-heading" id={titleId}>Edit your profile</h2>
        <OnlinePlayerFields profile={draft} onChange={setDraft} />
        <button type="submit" className="imposter-action" disabled={!isConnected || !draft.name.trim()}>Save profile</button>
        <button type="button" className="online-button" onClick={onClose}>Cancel</button>
      </form>
    </dialog>
  )
}
