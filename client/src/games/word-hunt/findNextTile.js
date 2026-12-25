import { areAdjacent } from '../../../../shared/wordHuntRules.mjs'

const snapDistance = 50

export function findNextTile(tiles, path, x, y) {
  const lastIndex = path.at(-1)
  let closest = null
  let closestDistance = snapDistance

  for (const tile of tiles) {
    const index = Number(tile.dataset.tileIndex)
    if (path.includes(index) || !areAdjacent(lastIndex, index)) continue

    const { left, right, top, bottom, width, height } = tile.getBoundingClientRect()
    const insetX = width * 0.15
    const insetY = height * 0.15
    if (x >= left + insetX && x <= right - insetX && y >= top + insetY && y <= bottom - insetY) {
      return index
    }

    const distance = Math.hypot(x - (left + width / 2), y - (top + height / 2))
    if (distance < closestDistance) {
      closest = index
      closestDistance = distance
    }
  }

  return closest
}
