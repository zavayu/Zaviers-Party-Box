const freehandTools = new Set(['pencil', 'eraser'])

export function extendDrawing(stroke, point) {
  if (freehandTools.has(stroke.tool)) stroke.points.push(point)
  else stroke.points[1] = point
}

function paintPath(context, { tool, color, size, opacity, points }) {
  const first = points[0]
  const last = points.at(-1)
  const filled = tool === 'solidRectangle' || tool === 'solidOval'

  context.save()
  context.globalAlpha = opacity / 100
  if (tool === 'eraser') context.globalCompositeOperation = 'destination-out'
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.lineWidth = size
  context.strokeStyle = color
  context.fillStyle = color
  context.beginPath()

  if (points.length === 1) {
    if (freehandTools.has(tool) || tool === 'line') {
      context.arc(first.x, first.y, size / 2, 0, Math.PI * 2)
      context.fill()
    }
  } else if (freehandTools.has(tool) || tool === 'line') {
    context.moveTo(first.x, first.y)
    for (let index = 1; index < points.length; index++) {
      context.lineTo(points[index].x, points[index].y)
    }
    context.stroke()
  } else {
    const left = Math.min(first.x, last.x)
    const top = Math.min(first.y, last.y)
    const width = Math.abs(last.x - first.x)
    const height = Math.abs(last.y - first.y)
    if (tool === 'rectangle' || tool === 'solidRectangle') context.rect(left, top, width, height)
    else context.ellipse(left + width / 2, top + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2)
    if (filled) context.fill()
    else context.stroke()
  }

  context.restore()
}

function floodFill(context, { points: [point], color, opacity }) {
  const { width, height } = context.canvas
  const transform = context.getTransform()
  const x = Math.max(0, Math.min(width - 1, Math.floor(point.x * transform.a + transform.e)))
  const y = Math.max(0, Math.min(height - 1, Math.floor(point.y * transform.d + transform.f)))
  const image = context.getImageData(0, 0, width, height)
  const pixels = image.data
  const start = y * width + x
  const index = start * 4
  const originalAlpha = pixels[index + 3]
  const originalRed = pixels[index] * originalAlpha
  const originalGreen = pixels[index + 1] * originalAlpha
  const originalBlue = pixels[index + 2] * originalAlpha
  const rgb = Number.parseInt(color.slice(1), 16)
  const red = rgb >> 16
  const green = (rgb >> 8) & 255
  const blue = rgb & 255
  const amount = opacity / 100

  if (originalAlpha === 255 && pixels[index] === red && pixels[index + 1] === green && pixels[index + 2] === blue) return false

  const area = width * height
  const queue = new Uint32Array(area)
  const visited = new Uint8Array(area)
  const tolerance = 18
  let length = 0

  function visit(pixel) {
    if (visited[pixel]) return
    visited[pixel] = 1
    const offset = pixel * 4
    const alpha = pixels[offset + 3]
    if (Math.abs(alpha - originalAlpha) > tolerance
      || Math.abs(pixels[offset] * alpha - originalRed) > tolerance * 255
      || Math.abs(pixels[offset + 1] * alpha - originalGreen) > tolerance * 255
      || Math.abs(pixels[offset + 2] * alpha - originalBlue) > tolerance * 255) return
    queue[length++] = pixel
  }

  visit(start)
  for (let position = 0; position < length; position++) {
    const pixel = queue[position]
    const offset = pixel * 4
    const background = (pixels[offset + 3] / 255) * (1 - amount)
    const alpha = amount + background
    pixels[offset] = (red * amount + pixels[offset] * background) / alpha
    pixels[offset + 1] = (green * amount + pixels[offset + 1] * background) / alpha
    pixels[offset + 2] = (blue * amount + pixels[offset + 2] * background) / alpha
    pixels[offset + 3] = alpha * 255

    const column = pixel % width
    if (column > 0) visit(pixel - 1)
    if (column < width - 1) visit(pixel + 1)
    if (pixel >= width) visit(pixel - width)
    if (pixel < area - width) visit(pixel + width)
  }

  context.putImageData(image, 0, 0)
  return true
}

export function paintDrawing(context, stroke) {
  if (stroke.tool === 'fill') return floodFill(context, stroke)
  paintPath(context, stroke)
  return true
}
