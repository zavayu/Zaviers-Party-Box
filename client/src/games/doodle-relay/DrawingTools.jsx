import { useId } from 'react'

export const defaultPencilColor = '#231b22'
export const defaultPencilSize = 4

const colors = [
  ['Black', defaultPencilColor], ['Blue', '#284eaf'], ['Green', '#28764c'], ['Red', '#b02533'], ['Purple', '#7b439f'],
  ['White', '#ffffff'], ['Sky blue', '#48a8d2'], ['Brown', '#78492e'], ['Orange', '#e26d34'], ['Gold', '#efbb32'],
]
const sizes = [2, defaultPencilSize, 8, 14, 22]

const tools = [
  ['pencil', 'Pencil', 'm4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4M4 16l4 4', false],
  ['eraser', 'Eraser', 'm7 19-4-4a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-7 7H7Zm1-12 9 9m-5 3h9', false],
  ['rectangle', 'Outline rectangle', 'M4 6h16v12H4z', false],
  ['oval', 'Outline oval', 'M20 12a8 6 0 1 1-16 0 8 6 0 0 1 16 0Z', false],
  ['solidRectangle', 'Filled rectangle', 'M4 6h16v12H4z', true],
  ['solidOval', 'Filled oval', 'M20 12a8 6 0 1 1-16 0 8 6 0 0 1 16 0Z', true],
  ['line', 'Line', 'm5 19 14-14M5 18a1 1 0 1 1 0 2 1 1 0 0 1 0-2ZM19 4a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z', false],
  ['fill', 'Fill', 'm3 13 8-8 7 7-7 7-8-6Zm1 0h13M8 3l4 4m7 9c-2 3-2 5 0 5s2-2 0-5Z', false],
]
const undoPath = 'M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-2'

function ToolIcon({ path, solid = false, mirrored = false }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={solid ? 'currentColor' : 'none'} aria-hidden="true">
      <path d={path} transform={mirrored ? 'translate(24 0) scale(-1 1)' : undefined}
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function DrawingTools({ pencil, onPencilChange, canSubmit, canRedo, onUndo, onRedo, onSubmit, actionLabel, locked, menu, onMenuChange, onToolChange, className = '' }) {
  const paletteName = useId()
  const [, selectedTool, selectedPath, selectedSolid] = tools.find(([tool]) => tool === pencil.tool) ?? tools[0]

  function closeMenu(container) {
    if (!menu) return
    container.closest('.doodle-relay-drawing-tools').querySelector('[aria-expanded="true"]')?.focus()
    onMenuChange(null)
  }

  return (
    <div className={`doodle-relay-drawing-tools ${className}`} data-menu={locked ? undefined : menu}
      onKeyDown={event => {
        if (event.key === 'Escape') closeMenu(event.currentTarget)
      }}>
      <div className="doodle-relay-compact-toggles">
        {[['tools', `Tools · ${selectedTool}`], ['colors', 'Colors'], ['brush', 'Brush size and opacity']].map(([id, label]) => (
          <button key={id} type="button" className="doodle-relay-tool"
            aria-label={label} title={label}
            aria-controls={`${paletteName}-${id}`} aria-expanded={menu === id && !locked} disabled={locked}
            onClick={() => onMenuChange(menu === id ? null : id)}>
            {id === 'tools' && <ToolIcon path={selectedPath} solid={selectedSolid} />}
            {id === 'colors' && <span className="doodle-relay-current-color" style={{ '--swatch': pencil.color }} aria-hidden="true" />}
            {id === 'brush' && <ToolIcon path="M4 7h4m4 0h8M4 17h10m4 0h2M10 4v6m6 4v6" />}
          </button>
        ))}
      </div>
      <div className="doodle-relay-brush-controls">
        <div id={`${paletteName}-brush`} className="doodle-relay-brush-options">
          <div className="doodle-relay-sizes" role="group" aria-label="Pencil size">
            {sizes.map(size => (
              <button
                type="button"
                key={size}
                className="doodle-relay-tool"
                aria-label={`Pencil size: ${size} pixels`}
                aria-pressed={size === pencil.size}
                disabled={locked}
                onClick={() => onPencilChange(current => ({ ...current, size }))}
              >
                <span className="doodle-relay-size-dot" style={{ '--pencil-size': `${size}px` }} aria-hidden="true" />
              </button>
            ))}
          </div>
          <label className="doodle-relay-opacity">
            <span>Opacity</span>
            <input
              type="range"
              min="5"
              max="100"
              step="1"
              value={pencil.opacity}
              disabled={locked}
              aria-valuetext={`${pencil.opacity}%`}
              onChange={event => {
                const opacity = event.currentTarget.valueAsNumber
                onPencilChange(current => ({ ...current, opacity }))
              }}
            />
            <span className="doodle-relay-opacity-value" aria-hidden="true">{pencil.opacity}%</span>
          </label>
        </div>
        {onSubmit && <button
          type="button"
          className="imposter-action doodle-relay-done"
          aria-label={actionLabel}
          title={actionLabel}
          onClick={onSubmit}
          disabled={locked || !canSubmit}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="doodle-relay-done-label">{actionLabel}</span>
        </button>}
      </div>
      <div className="doodle-relay-tool-palette">
        <div id={`${paletteName}-tools`} className="doodle-relay-tool-options" role="group" aria-label="Drawing tools">
          {tools.map(([tool, label, path, solid]) => (
            <button type="button" className="doodle-relay-tool" key={tool}
              aria-label={label} title={label} aria-pressed={pencil.tool === tool} disabled={locked}
              onClick={event => {
                if (tool !== pencil.tool) onToolChange?.()
                onPencilChange(current => ({ ...current, tool }))
                closeMenu(event.currentTarget)
              }}>
              <ToolIcon path={path} solid={solid} />
            </button>
          ))}
        </div>
        <button type="button" className="doodle-relay-tool" aria-label="Undo last stroke" title="Undo"
          disabled={locked || !canSubmit} onClick={onUndo}>
          <ToolIcon path={undoPath} />
        </button>
        <button type="button" className="doodle-relay-tool" aria-label="Redo last stroke" title="Redo"
          disabled={locked || !canRedo} onClick={onRedo}>
          <ToolIcon path={undoPath} mirrored />
        </button>
      </div>
      <fieldset id={`${paletteName}-colors`} className="doodle-relay-palette" aria-label="Pencil color">
        {colors.map(([name, color]) => (
          <label key={color} className="doodle-relay-color" title={name}>
            <input
              type="radio"
              className="sr-only"
              name={paletteName}
              aria-label={name}
              checked={pencil.color === color}
              disabled={locked}
              onChange={event => {
                onPencilChange(current => ({ ...current, color }))
                closeMenu(event.currentTarget)
              }}
            />
            <span className="doodle-relay-swatch" style={{ '--swatch': color }} aria-hidden="true" />
          </label>
        ))}
      </fieldset>
    </div>
  )
}
