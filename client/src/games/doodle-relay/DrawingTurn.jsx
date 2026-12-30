import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import DrawingTools, { defaultPencilColor, defaultPencilSize } from './DrawingTools'

function paintSegment(context, { color, size }, point, previous) {
  context.beginPath()
  if (previous) {
    context.lineCap = 'round'
    context.lineWidth = size
    context.strokeStyle = color
    context.moveTo(previous.x, previous.y)
    context.lineTo(point.x, point.y)
    context.stroke()
  } else {
    context.fillStyle = color
    context.arc(point.x, point.y, size / 2, 0, Math.PI * 2)
    context.fill()
  }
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
  for (const stroke of strokes) {
    stroke.points.forEach((point, index) => paintSegment(context, stroke, point, stroke.points[index - 1]))
  }
}

function secondsUntil(endsAt) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
}

export default function DrawingTurn({ prompt, part, seam, endsAt, duration, actionLabel, onSubmit, exportDrawing }) {
  const canvasRef = useRef(null)
  const layout = useRef(null)
  const strokes = useRef([])
  const activePointer = useRef(null)
  const submitted = useRef(false)
  const [strokeCount, setStrokeCount] = useState(0)
  const [seconds, setSeconds] = useState(() => secondsUntil(endsAt))
  const [pencil, setPencil] = useState({ color: defaultPencilColor, size: defaultPencilSize })

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    if (!context) return
    let sheet

    function resizeCanvas() {
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return

      // Keep pen coordinates in the original sheet's space when the viewport changes.
      sheet ??= { width, height }
      const transform = fitDrawing(sheet, strokes.current, width, height)
      const density = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * density)
      canvas.height = Math.round(height * density)
      const { scale, x, y } = transform
      context.setTransform(scale * density, 0, 0, scale * density, x * density, y * density)
      layout.current = transform
      repaint(canvas, context, strokes.current)
    }

    resizeCanvas()
    const observer = new ResizeObserver(resizeCanvas)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  function finishDrawing() {
    if (submitted.current) return
    submitted.current = true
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

  function startStroke(event) {
    if (event.button !== 0 || activePointer.current !== null || !layout.current || Date.now() >= endsAt) return
    const canvas = event.currentTarget
    const context = canvas.getContext('2d')
    if (!context) return

    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
    activePointer.current = event.pointerId
    const point = canvasPoint(canvas, layout.current, event)
    const stroke = { ...pencil, points: [point] }
    strokes.current.push(stroke)
    paintSegment(context, stroke, point)
    setStrokeCount(strokes.current.length)
  }

  function extendStroke(event) {
    if (activePointer.current !== event.pointerId || Date.now() >= endsAt) return
    const canvas = event.currentTarget
    const stroke = strokes.current.at(-1)
    const point = canvasPoint(canvas, layout.current, event)
    paintSegment(canvas.getContext('2d'), stroke, point, stroke.points.at(-1))
    stroke.points.push(point)
  }

  function endStroke(event) {
    if (activePointer.current === event.pointerId) activePointer.current = null
  }

  function undo() {
    if (Date.now() >= endsAt) return
    const canvas = canvasRef.current
    if (activePointer.current !== null) {
      const pointerId = activePointer.current
      activePointer.current = null
      if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
    }
    strokes.current.pop()
    repaint(canvas, canvas.getContext('2d'), strokes.current)
    setStrokeCount(strokes.current.length)
  }

  return (
    <div className="doodle-relay-turn doodle-relay-drawing-turn">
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
      <div className={part ? 'doodle-relay-segment-stage' : 'doodle-relay-canvas-stage'}>
        <div className="doodle-relay-paper doodle-relay-drawing-paper">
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
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            onLostPointerCapture={endStroke}
          />
        </div>
      </div>
      <DrawingTools
        pencil={pencil}
        onPencilChange={setPencil}
        canSubmit={strokeCount > 0}
        onUndo={undo}
        onSubmit={finishDrawing}
        actionLabel={actionLabel}
      />
    </div>
  )
}
