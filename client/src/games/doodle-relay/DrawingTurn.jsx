import { useEffect, useEffectEvent, useRef, useState } from 'react'

const ink = '#231b22'
const lineWidth = 8

function paintSegment(context, point, previous) {
  context.beginPath()
  if (previous) {
    context.lineCap = 'round'
    context.lineWidth = lineWidth
    context.strokeStyle = ink
    context.moveTo(previous.x, previous.y)
    context.lineTo(point.x, point.y)
    context.stroke()
  } else {
    context.fillStyle = ink
    context.arc(point.x, point.y, lineWidth / 2, 0, Math.PI * 2)
    context.fill()
  }
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  }
}

function secondsUntil(endsAt) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
}

export default function DrawingTurn({ prompt, endsAt, actionLabel, onSubmit }) {
  const canvasRef = useRef(null)
  const strokes = useRef([])
  const activePointer = useRef(null)
  const submitted = useRef(false)
  const [strokeCount, setStrokeCount] = useState(0)
  const [seconds, setSeconds] = useState(() => secondsUntil(endsAt))

  function finishDrawing() {
    if (submitted.current) return
    submitted.current = true
    onSubmit(strokes.current.length ? canvasRef.current.toDataURL() : null)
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
    if (event.button !== 0 || activePointer.current !== null || Date.now() >= endsAt) return
    const canvas = event.currentTarget
    const context = canvas.getContext('2d')
    if (!context) return

    canvas.setPointerCapture(event.pointerId)
    activePointer.current = event.pointerId
    const point = canvasPoint(canvas, event)
    strokes.current.push([point])
    paintSegment(context, point)
    setStrokeCount(strokes.current.length)
  }

  function extendStroke(event) {
    if (activePointer.current !== event.pointerId || Date.now() >= endsAt) return
    const canvas = event.currentTarget
    const stroke = strokes.current.at(-1)
    const point = canvasPoint(canvas, event)
    paintSegment(canvas.getContext('2d'), point, stroke.at(-1))
    stroke.push(point)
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
    const context = canvas.getContext('2d')
    context.clearRect(0, 0, canvas.width, canvas.height)
    for (const stroke of strokes.current) {
      stroke.forEach((point, index) => paintSegment(context, point, stroke[index - 1]))
    }
    setStrokeCount(strokes.current.length)
  }

  return (
    <div className="doodle-relay-turn">
      <div className="doodle-relay-drawing-header">
        <p className="doodle-relay-prompt">{prompt}</p>
        <span className="doodle-relay-timer" role="timer" aria-label="Time left to draw" data-low={seconds <= 10}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
      </div>
      <div className="doodle-relay-paper doodle-relay-drawing-paper">
        <canvas
          ref={canvasRef}
          className="doodle-relay-canvas"
          width="900"
          height="1125"
          aria-label="Drawing canvas"
          onPointerDown={startStroke}
          onPointerMove={extendStroke}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onLostPointerCapture={endStroke}
        />
      </div>
      <div className="doodle-relay-actions">
        <button
          type="button"
          className="doodle-relay-undo"
          aria-label="Undo last stroke"
          onClick={undo}
          disabled={!strokeCount}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="imposter-action"
          onClick={finishDrawing}
          disabled={!strokeCount}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  )
}
