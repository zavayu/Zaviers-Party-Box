const edgeWidth = 24
const controls = 'button, label, input, select, textarea, a'

export function guardDrawingEdges(screen) {
  function onTouchStart(event) {
    const touch = event.changedTouches[0]
    if (!event.cancelable || !touch || event.target?.closest?.(controls)) return

    const viewportWidth = screen.ownerDocument.documentElement.clientWidth
    if (touch.clientX <= edgeWidth || touch.clientX >= viewportWidth - edgeWidth) {
      event.preventDefault()
    }
  }

  // Safari can begin history navigation before the drawing pointer moves.
  screen.addEventListener('touchstart', onTouchStart, { passive: false })
  return () => screen.removeEventListener('touchstart', onTouchStart)
}
