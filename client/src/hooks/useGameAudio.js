import { useCallback, useEffect, useRef, useState } from 'react'

const preferenceKey = 'party-box-audio'
let context
const buffers = new Map()

function loadAudio(path) {
  if (!buffers.has(path)) {
    const buffer = fetch(`${import.meta.env.BASE_URL}${path}`)
      .then(response => {
        if (!response.ok) throw new Error('Audio unavailable')
        return response.arrayBuffer()
      })
      .then(bytes => context.decodeAudioData(bytes))
      .catch(error => {
        buffers.delete(path)
        throw error
      })
    buffers.set(path, buffer)
  }
  return buffers.get(path)
}

export function useGameAudio({ music, effects, musicActive }) {
  const [preferences, setPreferences] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey))
      return { music: saved?.music !== false, effects: saved?.effects !== false }
    } catch {
      return { music: true, effects: true }
    }
  })
  const [ready, setReady] = useState(false)
  const activeEffects = useRef(new Set())

  useEffect(() => {
    function unlock() {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return
      try {
        context ??= new AudioContext()
        context.resume().then(() => setReady(context.state === 'running')).catch(() => {})
      } catch {
        // Audio is optional when the browser cannot initialize it.
      }
    }
    window.addEventListener('click', unlock, true)
    window.addEventListener('keydown', unlock, true)
    if (context?.state === 'running') unlock()
    return () => {
      window.removeEventListener('click', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(preferences))
    } catch {
      // Keep the in-memory setting when storage is unavailable.
    }
  }, [preferences])

  useEffect(() => {
    if (!ready || !preferences.music || !musicActive || !music) return
    let cancelled = false
    let source
    let gain
    loadAudio(music).then(buffer => {
      if (cancelled) return
      source = context.createBufferSource()
      gain = context.createGain()
      source.buffer = buffer
      source.loop = true
      gain.gain.value = 0.12
      source.connect(gain).connect(context.destination)
      source.start()
    }).catch(() => {})
    return () => {
      cancelled = true
      source?.stop()
      gain?.disconnect()
    }
  }, [music, musicActive, preferences.music, ready])

  useEffect(() => {
    if (!ready || !preferences.effects) return
    const sources = activeEffects.current
    for (const path of Object.values(effects)) loadAudio(path).catch(() => {})
    return () => {
      for (const source of sources) source.stop()
      sources.clear()
      activeEffects.current = new Set()
    }
  }, [effects, preferences.effects, ready])

  const play = useCallback(cue => {
    if (!ready || !preferences.effects || context.state !== 'running' || !effects[cue]) return
    const startedAt = performance.now()
    const sources = activeEffects.current
    loadAudio(effects[cue]).then(buffer => {
      if (performance.now() - startedAt > 250 || sources !== activeEffects.current) return
      const source = context.createBufferSource()
      const gain = context.createGain()
      gain.gain.value = 0.38
      source.buffer = buffer
      source.connect(gain).connect(context.destination)
      sources.add(source)
      source.onended = () => {
        sources.delete(source)
        gain.disconnect()
      }
      source.start()
    }).catch(() => {})
  }, [effects, preferences.effects, ready])

  function toggle(channel) {
    setPreferences(current => ({ ...current, [channel]: !current[channel] }))
  }

  return { preferences, toggle, play }
}
