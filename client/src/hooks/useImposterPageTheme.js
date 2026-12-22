import { useLayoutEffect } from 'react'

export function useImposterPageTheme(enabled = true) {
  useLayoutEffect(() => {
    if (!enabled) return

    const root = document.documentElement
    const theme = document.querySelector('meta[name="theme-color"]')
    const originalColor = theme?.content
    root.classList.add('imposter-page')
    const tableBlue = getComputedStyle(root).getPropertyValue('--imposter-table-blue').trim()
    if (theme && tableBlue) theme.content = tableBlue

    return () => {
      root.classList.remove('imposter-page')
      if (theme) theme.content = originalColor
    }
  }, [enabled])
}
