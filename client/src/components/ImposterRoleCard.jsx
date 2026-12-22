import { useEffect, useId, useRef, useState } from 'react'
import { categoryLabel } from './ImposterSetupFields'
import './imposter-deck.css'

const revealDistance = 44
const tapSlop = 9

export function ImposterCardBack({ label = 'Imposter' }) {
  return (
    <div className="imposter-deck-back" aria-hidden="true">
      <span className="imposter-deck-mark"><span>?</span></span>
      <span>{label}</span>
    </div>
  )
}

export default function ImposterRoleCard({ category, isImposter, secretWord, wordHint, onReveal, handoff, onCardExit }) {
  const [isOpen, setIsOpen] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)
  const gesture = useRef(null)
  const ignoreClick = useRef(false)
  const faceId = useId()
  const helpId = useId()
  const label = categoryLabel(category)
  const exiting = handoff === 'exit'
  const ready = isImposter != null && !exiting
  const revealed = ready && isOpen

  useEffect(() => {
    const cover = () => {
      if (gesture.current) ignoreClick.current = true
      gesture.current = null
      setDragOffset(0)
      setIsOpen(false)
    }
    document.addEventListener('visibilitychange', cover)
    window.addEventListener('blur', cover)
    return () => {
      document.removeEventListener('visibilitychange', cover)
      window.removeEventListener('blur', cover)
    }
  }, [])

  const reveal = () => {
    setIsOpen(true)
    onReveal?.()
  }

  const startDrag = event => {
    if (!ready || !event.isPrimary || event.button !== 0) return
    ignoreClick.current = false
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveDrag = event => {
    const start = gesture.current
    if (start?.id !== event.pointerId) return
    const rise = start.y - event.clientY
    if (!start.moved && Math.hypot(event.clientX - start.x, rise) < tapSlop) return
    start.moved = true
    if (!revealed) setDragOffset(Math.min(88, Math.max(0, rise)))
  }

  const finishDrag = (event, cancelled) => {
    const start = gesture.current
    if (start?.id !== event.pointerId) return
    const rise = start.y - event.clientY
    const sideways = Math.abs(event.clientX - start.x)
    ignoreClick.current = true
    gesture.current = null
    setDragOffset(0)
    if (cancelled) return
    const tapped = !start.moved && Math.hypot(sideways, rise) < tapSlop
    if (revealed && tapped) setIsOpen(false)
    else if (!revealed && (tapped || (rise >= revealDistance && rise > sideways))) reveal()
  }

  const toggle = event => {
    if (event.detail !== 0 && ignoreClick.current) return
    if (revealed) setIsOpen(false)
    else reveal()
  }

  return (
    <div className="imposter-reveal" data-handoff={handoff}>
      <div
        className="imposter-deck"
        data-revealed={revealed}
        data-dragging={dragOffset > 0}
        style={{ '--card-drag': `${-dragOffset}px` }}
        onAnimationEnd={event => {
          if (exiting && event.target === event.currentTarget) onCardExit?.()
        }}
      >
        <div
          id={faceId}
          className="imposter-deck-face"
          data-imposter={revealed && isImposter}
          aria-live="polite"
          aria-atomic="true"
        >
          {revealed && (
            <div className="imposter-card-content">
              {!isImposter && <p className="imposter-card-label">Your secret word</p>}
              <h3 className="imposter-card-word">{isImposter ? 'You’re the Imposter!' : secretWord}</h3>
              {isImposter && <p>Blend in without knowing the word.</p>}
              {label && <p className="imposter-card-category">{label}</p>}
              {isImposter && wordHint && (
                <p className="imposter-card-hint">Private hint: <strong>{wordHint}</strong></p>
              )}
            </div>
          )}
        </div>
        <ImposterCardBack />
        <button
          className="imposter-card-target"
          type="button"
          disabled={!ready}
          aria-label={revealed ? 'Hide card' : 'Reveal card'}
          aria-controls={faceId}
          aria-expanded={revealed}
          aria-describedby={helpId}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={event => finishDrag(event, false)}
          onPointerCancel={event => finishDrag(event, true)}
          onLostPointerCapture={event => finishDrag(event, true)}
          onContextMenu={event => event.preventDefault()}
          onClick={toggle}
        />
      </div>
      <p id={helpId} className="imposter-reveal-help" role={!ready ? 'status' : undefined}>
        {exiting ? 'Card covered.' : !ready ? 'Waiting for your role…' : revealed ? 'Tap the card to cover it.' : 'Drag up or tap the card to reveal.'}
      </p>
    </div>
  )
}
