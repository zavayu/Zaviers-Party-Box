export const sketchSize = { width: 800, height: 600 }
export const sketchRounds = [1, 2, 3]
export const sketchTimes = [30, 45, 60, 90]
export const defaultSketchSettings = { rounds: 2, drawingSeconds: 60 }
export const sketchWordBankMaxLength = 8_000
export const sketchPointBatchLimit = 48
const maxStrokes = 240
const maxPoints = 16_000
const maxStrokePoints = 4096
const freehand = new Set(['pencil', 'eraser'])
const tools = new Set([...freehand, 'line', 'rectangle', 'oval', 'solidRectangle', 'solidOval', 'fill'])

export const emptySketch = { revision: 0, strokes: [], draft: null, undone: [], pointCount: 0 }

function readPoint(point) {
  const { x, y } = point ?? {}
  if (!Number.isInteger(x) || x < 0 || x >= sketchSize.width ||
      !Number.isInteger(y) || y < 0 || y >= sketchSize.height) return null
  return { x, y }
}

export function readSketchOperation(message) {
  const { kind } = message ?? {}
  if (kind === 'start') {
    const { tool, color, size, opacity, point } = message
    const start = readPoint(point)
    if (!start || !tools.has(tool) || typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color) ||
        ![2, 4, 8, 14, 22].includes(size) || !Number.isInteger(opacity) || opacity < 5 || opacity > 100) return null
    return { kind, tool, color, size, opacity, point: start }
  }
  if (kind === 'extend') {
    if (!Array.isArray(message.points) || !message.points.length || message.points.length > sketchPointBatchLimit) return null
    const points = message.points.map(readPoint)
    return points.every(Boolean) ? { kind, points } : null
  }
  return ['finish', 'undo', 'redo'].includes(kind) ? { kind } : null
}

export function finishSketchStroke(board) {
  const { draft } = board
  if (!draft) return board
  const visible = draft.points.length > 1 || freehand.has(draft.tool) || draft.tool === 'line'
  if (!visible) return { ...board, draft: null, pointCount: board.pointCount - draft.points.length }
  return { ...board, draft: null, strokes: [...board.strokes, draft] }
}

export function applySketchOperation(board, operation) {
  const next = { ...board, revision: board.revision + 1 }
  if (operation.kind === 'start') {
    const current = finishSketchStroke(next)
    if (current.strokes.length >= maxStrokes || current.pointCount >= maxPoints) return null
    const { tool, color, size, opacity, point } = operation
    const stroke = { tool, color, size, opacity, points: [point] }
    const started = { ...current, undone: [], pointCount: current.pointCount + 1 }
    return tool === 'fill'
      ? { ...started, strokes: [...started.strokes, stroke] }
      : { ...started, draft: stroke }
  }
  if (operation.kind === 'extend') {
    const { draft, pointCount } = next
    if (!draft) return null
    const last = operation.points.at(-1)
    const points = freehand.has(draft.tool)
      ? [...draft.points, ...operation.points.slice(0, Math.min(maxPoints - pointCount, maxStrokePoints - draft.points.length))]
      : [draft.points[0], last]
    const total = pointCount + points.length - draft.points.length
    if (total > maxPoints || (freehand.has(draft.tool) && points.length === draft.points.length)) return null
    return { ...next, draft: { ...draft, points }, pointCount: total }
  }
  if (operation.kind === 'finish') return board.draft ? finishSketchStroke(next) : null

  const current = finishSketchStroke(next)
  if (operation.kind === 'undo' && current.strokes.length) {
    const stroke = current.strokes.at(-1)
    return { ...current, strokes: current.strokes.slice(0, -1), undone: [...current.undone, stroke],
      pointCount: current.pointCount - stroke.points.length }
  }
  if (operation.kind === 'redo' && current.undone.length) {
    const stroke = current.undone.at(-1)
    return { ...current, strokes: [...current.strokes, stroke], undone: current.undone.slice(0, -1),
      pointCount: current.pointCount + stroke.points.length }
  }
  return null
}

export function normalizeSketchGuess(text) {
  return text.normalize('NFC').toLowerCase().replace(/[-_]+/g, ' ').replace(/’/g, "'").trim().replace(/\s+/g, ' ')
}

export function readSketchWordBank(bank = { text: '', customOnly: false }) {
  if (!bank || typeof bank.text !== 'string' || typeof bank.customOnly !== 'boolean') {
    return { error: 'Enter a comma-separated word bank.' }
  }
  if (bank.text.length > sketchWordBankMaxLength) return { error: 'The word bank is too long.' }

  const words = new Map()
  for (const entry of bank.text.split(',')) {
    const word = entry.normalize('NFC').trim().replace(/\s+/g, ' ')
    if (!word) continue
    if ([...word].length > 48 || !/[\p{L}\p{N}]/u.test(word)) {
      return { error: 'Each prompt needs a letter or number and can be at most 48 characters.' }
    }
    const key = normalizeSketchGuess(word)
    if (!words.has(key)) words.set(key, word)
  }
  if (words.size > 200) return { error: 'Use at most 200 different custom prompts.' }
  if (bank.customOnly && !words.size) return { error: 'Add at least one custom prompt to use custom words only.' }
  return { words: [...words.values()], customOnly: bank.customOnly }
}
