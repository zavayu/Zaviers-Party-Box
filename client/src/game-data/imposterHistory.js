const storageKey = 'partybox-imposter-history-v1'

export function readImposterHistory() {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(entries)) {
      return new Map(entries.filter(entry => Array.isArray(entry) && typeof entry[0] === 'string' && Number.isFinite(entry[1])))
    }
  } catch {
    return new Map()
  }
  return new Map()
}

export function saveImposterHistory(history) {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...history]))
    return true
  } catch {
    return false
  }
}
