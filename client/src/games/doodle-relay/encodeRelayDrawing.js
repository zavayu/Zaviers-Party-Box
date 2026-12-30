import { relayDrawingLimit } from '../../../../shared/onlineRelayRules.mjs'

function encodeRegion(source, top, height, maxWidth, budget) {
  const output = document.createElement('canvas')
  let width = Math.min(source.width, maxWidth)
  while (width >= 1) {
    output.width = Math.floor(width)
    output.height = Math.max(1, Math.round(height * output.width / source.width))
    output.getContext('2d').drawImage(source, 0, top, source.width, height, 0, 0, output.width, output.height)
    const value = output.toDataURL('image/webp', 0.75)
    if (value.length <= budget && value !== 'data:,') return value
    width *= 0.65
  }
  return null
}

export function encodeRelayDrawing(canvas, includeSeam) {
  const seamHeight = Math.max(1, Math.round(canvas.height / 6))
  const seam = includeSeam ? encodeRegion(canvas, canvas.height - seamHeight, seamHeight, 480, 8 * 1024) : null
  const maxWidth = Math.min(480, Math.floor(600 * canvas.width / canvas.height))
  const image = encodeRegion(canvas, 0, canvas.height, maxWidth, relayDrawingLimit - (seam?.length ?? 0))
  return image ? { image, seam } : null
}
