import { useEffect, useId, useRef, useState } from 'react'

export const defaultPencilColor = '#231b22'
export const defaultPencilSize = 4

const colors = [
  ['Black', defaultPencilColor], ['Blue', '#284eaf'], ['Green', '#28764c'], ['Red', '#b02533'], ['Purple', '#7b439f'],
  ['White', '#ffffff'], ['Sky blue', '#48a8d2'], ['Brown', '#78492e'], ['Orange', '#e26d34'], ['Gold', '#efbb32'],
]
const sizes = [2, defaultPencilSize, 8, 14, 22]

export default function DrawingTools({ pencil, onPencilChange, canSubmit, onUndo, onSubmit, actionLabel }) {
  const [showSizes, setShowSizes] = useState(false)
  const sizePicker = useRef(null)
  const sizeButton = useRef(null)
  const sizesId = useId()
  const paletteName = useId()

  useEffect(() => {
    if (!showSizes) return
    function dismissOutside(event) {
      if (!sizePicker.current?.contains(event.target)) setShowSizes(false)
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [showSizes])

  function closeSizes() {
    setShowSizes(false)
    sizeButton.current?.focus()
  }

  return (
    <div className="doodle-relay-drawing-tools">
      <button
        type="button"
        className="doodle-relay-tool"
        aria-label="Undo last stroke"
        title="Undo last stroke"
        onClick={onUndo}
        disabled={!canSubmit}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        ref={sizePicker}
        className="doodle-relay-size-picker"
        onKeyDown={event => {
          if (event.key === 'Escape' && showSizes) closeSizes()
        }}
      >
        <button
          ref={sizeButton}
          type="button"
          className="doodle-relay-tool doodle-relay-size-toggle"
          aria-label={`Pencil size: ${pencil.size} pixels`}
          title="Pencil size"
          aria-expanded={showSizes}
          aria-controls={sizesId}
          onClick={() => setShowSizes(open => !open)}
        >
          <span className="doodle-relay-size-dot" style={{ '--pencil-size': `${pencil.size}px` }} aria-hidden="true" />
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="m2 3 3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="doodle-relay-sizes" id={sizesId} role="group" aria-label="Pencil sizes" hidden={!showSizes}>
          {sizes.map(size => (
            <button
              type="button"
              key={size}
              className="doodle-relay-tool"
              aria-label={`${size} pixels`}
              aria-pressed={size === pencil.size}
              onClick={() => {
                onPencilChange({ ...pencil, size })
                closeSizes()
              }}
            >
              <span className="doodle-relay-size-dot" style={{ '--pencil-size': `${size}px` }} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <fieldset className="doodle-relay-palette" aria-label="Pencil color">
        {colors.map(([name, color]) => (
          <label key={color} className="doodle-relay-color" title={name}>
            <input
              type="radio"
              className="sr-only"
              name={paletteName}
              aria-label={name}
              checked={pencil.color === color}
              onChange={() => onPencilChange({ ...pencil, color })}
            />
            <span className="doodle-relay-swatch" style={{ '--swatch': color }} aria-hidden="true" />
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="imposter-action doodle-relay-done"
        aria-label={actionLabel}
        title={actionLabel}
        onClick={onSubmit}
        disabled={!canSubmit}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}
