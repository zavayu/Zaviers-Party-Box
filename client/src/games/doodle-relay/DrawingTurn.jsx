import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import DrawingTools, { defaultPencilColor, defaultPencilSize } from './DrawingTools'

import { extendDrawing, paintDrawing } from './paintDrawing'

function saveStrokeBackground(canvas, background) {
  background.width = canvas.width
  background.height = canvas.height
  background.getContext('2d').drawImage(canvas, 0, 0)
}

function fitDrawing(sheet, strokes, width, height) {
  let left = 0
  let top = 0
  let right = sheet.width
  let bottom = sheet.height

  for (const stroke of strokes) {
    for (const { x, y } of stroke.points) {
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }

  const scale = Math.min(width / (right - left), height / (bottom - top))
  return { scale, x: (width - (left + right) * scale) / 2, y: (height - (top + bottom) * scale) / 2 }
}

function canvasPoint(canvas, layout, event) {
  const rect = canvas.getBoundingClientRect()
  const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left))
  const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top))
  return {
    x: (x - layout.x) / layout.scale,
    y: (y - layout.y) / layout.scale,
  }
}

function repaint(canvas, context, strokes) {
  context.save()
  context.resetTransform()
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.restore()
  for (const stroke of strokes) paintDrawing(context, stroke)
}

function secondsUntil(endsAt) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
}

export default function DrawingTurn({ prompt, part, seam, endsAt, duration, actionLabel, onSubmit, exportDrawing, onToolChange, online = false, locked = false }) {
  const canvasRef = useRef(null)
  const viewportRef = useRef(null)
  const layout = useRef(null)
  const strokes = useRef([])
  const undone = useRef([])
  const draft = useRef(null)
  const strokeBackground = useRef(null)
  const submitted = useRef(false)
  const [strokeCount, setStrokeCount] = useState(0)
  const [redoCount, setRedoCount] = useState(0)
  const [menu, setMenu] = useState(null)
  const [scrollWidth, setScrollWidth] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)
  const [seconds, setSeconds] = useState(() => secondsUntil(endsAt))
  const [pencil, setPencil] = useState({ color: defaultPencilColor, size: defaultPencilSize, opacity: 100, tool: 'pencil' })

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    if (!context) return
    let sheet = online ? { width: 960, height: part ? 480 : 540 } : null
    const viewport = viewportRef.current

    function resizeCanvas() {
      if (viewport) {
        setScrollWidth(viewport.scrollWidth - viewport.clientWidth)
        setScrollLeft(viewport.scrollLeft)
      }
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return

      // Keep pen coordinates in the original sheet's space when the viewport changes.
      sheet ??= { width, height }
      const currentStrokes = draft.current ? [...strokes.current, draft.current.stroke] : strokes.current
      const transform = fitDrawing(sheet, currentStrokes, width, height)
      const density = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * density)
      canvas.height = Math.round(height * density)
      const { scale, x, y } = transform
      context.setTransform(scale * density, 0, 0, scale * density, x * density, y * density)
      layout.current = transform
      repaint(canvas, context, strokes.current)
      if (draft.current) {
        saveStrokeBackground(canvas, strokeBackground.current)
        paintDrawing(context, draft.current.stroke)
      }
    }

    resizeCanvas()
    const observer = new ResizeObserver(resizeCanvas)
    observer.observe(canvas)
    if (viewport) observer.observe(viewport)
    return () => observer.disconnect()
  }, [online, part])

  function finishDrawing() {
    if (submitted.current) return
    submitted.current = true
    finishStroke()
    const canvas = canvasRef.current
    onSubmit(strokes.current.length ? (exportDrawing ? exportDrawing(canvas) : canvas.toDataURL()) : null)
  }

  const finishOnTimeout = useEffectEvent(finishDrawing)

  useEffect(() => {
    function tick() {
      const remaining = secondsUntil(endsAt)
      if (remaining === 0) finishOnTimeout()
      else setSeconds(remaining)
    }

    const interval = setInterval(tick, 200)
    const deadline = setTimeout(tick, Math.max(0, endsAt - Date.now()))
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(interval)
      clearTimeout(deadline)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [endsAt])

  function recordStroke(stroke) {
    strokes.current.push(stroke)
    undone.current.length = 0
    setStrokeCount(strokes.current.length)
    setRedoCount(0)
  }

  function finishStroke() {
    if (!draft.current) return
    const { stroke } = draft.current
    draft.current = null
    if (stroke.points.length > 1 || ['pencil', 'eraser', 'line'].includes(stroke.tool)) recordStroke(stroke)
  }

  function startStroke(event) {
    if (locked || submitted.current || event.button !== 0 || draft.current || !layout.current || Date.now() >= endsAt) return
    const canvas = event.currentTarget
    const context = canvas.getContext('2d')
    if (!context) return

    event.preventDefault()
    setMenu(null)
    const point = canvasPoint(canvas, layout.current, event)
    const stroke = { ...pencil, points: [point] }
    if (stroke.tool === 'fill') {
      if (paintDrawing(context, stroke)) recordStroke(stroke)
      return
    }

    canvas.setPointerCapture(event.pointerId)
    draft.current = { pointerId: event.pointerId, stroke }
    strokeBackground.current ??= document.createElement('canvas')
    saveStrokeBackground(canvas, strokeBackground.current)
    paintDrawing(context, stroke)
  }

  function extendStroke(event) {
    if (locked || submitted.current || draft.current?.pointerId !== event.pointerId || Date.now() >= endsAt) return
    const canvas = event.currentTarget
    const context = canvas.getContext('2d')
    const { stroke } = draft.current
    const point = canvasPoint(canvas, layout.current, event)
    const previous = stroke.points.at(-1)
    if (point.x === previous.x && point.y === previous.y) return
    extendDrawing(stroke, point)
    context.save()
    context.resetTransform()
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(strokeBackground.current, 0, 0)
    context.restore()
    paintDrawing(context, stroke)
  }

  function endStroke(event) {
    if (draft.current?.pointerId === event.pointerId) finishStroke()
  }

  function releaseStroke(event) {
    extendStroke(event)
    endStroke(event)
  }

  function undo() {
    if (locked || submitted.current || draft.current || !strokes.current.length || Date.now() >= endsAt) return
    const canvas = canvasRef.current
    undone.current.push(strokes.current.pop())
    repaint(canvas, canvas.getContext('2d'), strokes.current)
    setRedoCount(undone.current.length)
    setStrokeCount(strokes.current.length)
  }

  function redo() {
    if (locked || submitted.current || draft.current || !undone.current.length || Date.now() >= endsAt) return
    const canvas = canvasRef.current
    const stroke = undone.current.pop()
    strokes.current.push(stroke)
    paintDrawing(canvas.getContext('2d'), stroke)
    setStrokeCount(strokes.current.length)
    setRedoCount(undone.current.length)
  }

  return (
    <div className="doodle-relay-turn doodle-relay-drawing-turn">
      <div className="doodle-relay-drawing-board">
        <div className="doodle-relay-drawing-header">
          <p className="doodle-relay-prompt">{prompt}</p>
          <span
            className="doodle-relay-timer"
            role="timer"
            aria-label="Time left to draw"
            data-low={seconds <= 10}
            style={{ '--elapsed': `${100 * (1 - Math.min(seconds / duration, 1))}%` }}
          >
            <span className="sr-only">{seconds} seconds remaining</span>
          </span>
        </div>
        <div className={online ? 'doodle-relay-wide-stage' : 'doodle-relay-local-stage'}>
          <div
            ref={online ? viewportRef : undefined}
            className={online ? 'doodle-relay-canvas-viewport' : part ? 'doodle-relay-segment-stage' : 'doodle-relay-canvas-stage'}
            onScroll={online ? event => setScrollLeft(event.currentTarget.scrollLeft) : undefined}
          >
            <div className="doodle-relay-paper doodle-relay-drawing-paper" data-segment={Boolean(part)}>
              {seam && (
                <div className="doodle-relay-seam">
                  <img src={seam} alt="Joining edge of the previous drawing" />
                </div>
              )}
              <canvas
                ref={canvasRef}
                className="doodle-relay-canvas"
                width="900"
                height={part ? 450 : 1125}
                aria-label="Drawing canvas"
                onPointerDown={startStroke}
                onPointerMove={extendStroke}
                onPointerUp={releaseStroke}
                onPointerCancel={endStroke}
                onLostPointerCapture={endStroke}
              />
            </div>
          </div>
          {online && scrollWidth > 0 && (
            <input
              className="doodle-relay-canvas-scroll"
              type="range"
              aria-label="Scroll drawing area horizontally"
              min="0"
              max={scrollWidth}
              value={scrollLeft}
              onChange={event => { viewportRef.current.scrollLeft = event.currentTarget.valueAsNumber }}
            />
          )}
        </div>
      </div>
      <DrawingTools
        onToolChange={onToolChange}
        menu={menu}
        onMenuChange={setMenu}
        locked={locked}
        pencil={pencil}
        onPencilChange={setPencil}
        canSubmit={strokeCount > 0}
        onUndo={undo}
        canRedo={redoCount > 0}
        onRedo={redo}
        onSubmit={finishDrawing}
        actionLabel={actionLabel}
      />
    </div>
  )
}
