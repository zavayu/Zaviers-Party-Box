import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sketchPointBatchLimit, sketchSize } from '../../../../shared/sketchPartyRules.mjs'
import DrawingTools, { defaultPencilColor, defaultPencilSize } from '../doodle-relay/DrawingTools'
import { extendDrawing, paintDrawing } from '../doodle-relay/paintDrawing'

const { width, height } = sketchSize

function getPoint(event) {
  const rect = event.currentTarget.getBoundingClientRect()
  return {
    x: Math.max(0, Math.min(width - 1, Math.round((event.clientX - rect.left) / rect.width * width))),
    y: Math.max(0, Math.min(height - 1, Math.round((event.clientY - rect.top) / rect.height * height))),
  }
}

export default function SketchCanvas({ drawing, isDrawer, enabled, sendOperation }) {
  const canvas = useRef(null)
  const committed = useRef(null)
  const gesture = useRef(null)
  const flushTimer = useRef(null)
  const [preview, setPreview] = useState(null)
  const [menu, setMenu] = useState(null)
  const [pencil, setPencil] = useState({ color: defaultPencilColor, size: defaultPencilSize, opacity: 100, tool: 'pencil' })

  useLayoutEffect(() => {
    if (!committed.current) {
      const layer = document.createElement('canvas')
      layer.width = width
      layer.height = height
      committed.current = { layer, strokes: [] }
    }
    const { layer, strokes } = committed.current
    const backing = layer.getContext('2d', { willReadFrequently: true })
    const canAppend = strokes.length <= drawing.strokes.length && strokes.every((stroke, index) => stroke === drawing.strokes[index])
    if (!canAppend) backing.clearRect(0, 0, width, height)
    for (const stroke of drawing.strokes.slice(canAppend ? strokes.length : 0)) paintDrawing(backing, stroke)
    committed.current.strokes = drawing.strokes

    const context = canvas.current.getContext('2d')
    context.clearRect(0, 0, width, height)
    context.drawImage(layer, 0, 0)
    const draft = preview ?? drawing.draft
    if (draft) paintDrawing(context, draft)
  }, [drawing, preview])

  useEffect(() => () => clearTimeout(flushTimer.current), [])

  function flush() {
    clearTimeout(flushTimer.current)
    flushTimer.current = null
    const active = gesture.current
    if (!active?.points.length) return
    const points = active.points.splice(0)
    sendOperation({ kind: 'extend', points })
  }

  function begin(event) {
    if (!enabled || event.button !== 0 || gesture.current) return
    const point = getPoint(event)
    if (!sendOperation({ kind: 'start', ...pencil, point })) return
    event.preventDefault()
    setMenu(null)
    if (pencil.tool === 'fill') return
    const stroke = { ...pencil, points: [point] }
    gesture.current = { id: event.pointerId, stroke, points: [] }
    event.currentTarget.setPointerCapture(event.pointerId)
    setPreview(stroke)
  }

  function move(event) {
    const active = gesture.current
    if (!enabled || active?.id !== event.pointerId) return
    const point = getPoint(event)
    const last = active.stroke.points.at(-1)
    if (point.x === last.x && point.y === last.y) return
    const stroke = { ...active.stroke, points: [...active.stroke.points] }
    extendDrawing(stroke, point)
    active.stroke = stroke
    setPreview(stroke)
    active.points.push(point)
    if (active.points.length >= sketchPointBatchLimit) flush()
    else flushTimer.current ??= setTimeout(flush, 32)
  }

  function finish(event) {
    if (gesture.current?.id !== event.pointerId) return
    flush()
    gesture.current = null
    setPreview(null)
    if (enabled) sendOperation({ kind: 'finish' })
  }

  return (
    <>
      <div className="sketch-sheet">
        <canvas ref={canvas} width={width} height={height} className="sketch-canvas"
          data-drawing={enabled} aria-label={isDrawer ? 'Drawing canvas' : 'Shared drawing canvas'}
          onPointerDown={begin} onPointerMove={move} onPointerUp={event => { move(event); finish(event) }}
          onPointerCancel={finish} onLostPointerCapture={finish} />
      </div>
      {isDrawer && (
        <DrawingTools className="sketch-toolbar" pencil={pencil} onPencilChange={setPencil} menu={menu} onMenuChange={setMenu}
          locked={!enabled} canSubmit={Boolean(drawing.strokes.length || drawing.draft)} canRedo={drawing.undone.length > 0}
          onUndo={() => { if (!gesture.current) sendOperation({ kind: 'undo' }) }}
          onRedo={() => { if (!gesture.current) sendOperation({ kind: 'redo' }) }} />
      )}
    </>
  )
}
