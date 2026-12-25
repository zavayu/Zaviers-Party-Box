import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { categoryLabel } from '../game-data/imposterCategoryLabel'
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

export function ImposterPeekCard({
  children, className = '', label, categoryName, ready = true, isImposter = false, onReveal, onOpenChange, handoff, onCardExit,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)
  const gesture = useRef(null)
  const ignoreClick = useRef(false)
  const faceId = useId()
  const helpId = useId()
  const exiting = handoff === 'exit'
  const canReveal = ready && !exiting
  const revealed = canReveal && isOpen

  useEffect(() => {
    const cover = () => {
      if (gesture.current) ignoreClick.current = true
      gesture.current = null
      setDragOffset(0)
      setIsOpen(false)
      onOpenChange?.(false)
    }
    document.addEventListener('visibilitychange', cover)
    window.addEventListener('blur', cover)
    return () => {
      document.removeEventListener('visibilitychange', cover)
      window.removeEventListener('blur', cover)
    }
  }, [onOpenChange])

  const hide = () => {
    setIsOpen(false)
    onOpenChange?.(false)
  }

  const reveal = () => {
    setIsOpen(true)
    onOpenChange?.(true)
    onReveal?.()
  }

  const startDrag = event => {
    if (!canReveal || !event.isPrimary || event.button !== 0) return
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
    if (revealed && tapped) hide()
    else if (!revealed && (tapped || (rise >= revealDistance && rise > sideways))) reveal()
  }

  const toggle = event => {
    if (event.detail !== 0 && ignoreClick.current) return
    if (revealed) hide()
    else reveal()
  }

  return (
    <div className={`imposter-reveal ${className}`} data-handoff={handoff}>
      <div
        className="imposter-deck"
        data-revealed={revealed}
        data-dragging={dragOffset > 0}
        style={{ '--card-drag': `${-dragOffset}px` }}
        onAnimationEnd={event => {
          if (exiting && event.target === event.currentTarget && event.animationName === 'imposter-card-away') {
            onCardExit?.()
          }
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
            <>
              <div className="imposter-card-content">{children}</div>
              {categoryName && (
                <p className="imposter-card-corner-category">
                  <span className="sr-only">Category: </span>{categoryName}
                </p>
              )}
            </>
          )}
        </div>
        <ImposterCardBack label={label} />
        <button
          className="imposter-card-target"
          type="button"
          disabled={!canReveal}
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
      <p id={helpId} className="imposter-reveal-help" role={!canReveal ? 'status' : undefined}>
        {exiting ? 'Card covered.' : !ready ? 'Waiting for your role…' : revealed ? 'Tap the card to cover it.' : 'Tap the card to reveal.'}
      </p>
    </div>
  )
}

function RevealTitle({ title }) {
  const heading = useRef(null)

  useLayoutEffect(() => {
    const element = heading.current
    const fit = () => {
      element.style.removeProperty('--imposter-fitted-size')
      const width = element.clientWidth
      const longest = Math.max(0, ...Array.from(element.children, word => word.offsetWidth))
      if (width && longest > width) {
        const size = parseFloat(getComputedStyle(element).fontSize)
        element.style.setProperty('--imposter-fitted-size', `${size * (width - 1) / longest}px`)
      }
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [title])

  return (
    <h3 className="imposter-card-word imposter-role-title" ref={heading}>
      {title?.split(/(\s+)/u).map((part, index) => (
        part.trim() ? <span key={index}>{part}</span> : part
      ))}
    </h3>
  )
}

export default function ImposterRoleCard({ category, isImposter, secretWord, wordHint, onReveal, handoff, onCardExit }) {
  return (
    <ImposterPeekCard
      className="imposter-role-reveal"
      label="Tap to reveal"
      categoryName={categoryLabel(category)}
      ready={isImposter != null}
      isImposter={isImposter}
      onReveal={onReveal}
      handoff={handoff}
      onCardExit={onCardExit}
    >
      {!isImposter && <p className="imposter-card-label">Your secret word</p>}
      <RevealTitle title={isImposter ? 'You’re the Imposter!' : secretWord} />
      {isImposter && <p className="imposter-role-description">Try to blend in!</p>}
      {isImposter && wordHint && (
        <p className="imposter-card-hint">Hint: <strong>{wordHint}</strong></p>
      )}
    </ImposterPeekCard>
  )
}
