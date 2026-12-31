import { useCallback, useEffect, useRef } from 'react'

const cueFiles = {
  correct: 'valid.wav',
  passed: 'clue-crew/pass.wav',
  timeout: 'clue-crew/timeout.wav',
}

export default function useClueCrewSounds() {
  const audioRef = useRef(null)

  useEffect(() => () => {
    const audio = audioRef.current
    audioRef.current = null
    audio?.context.close().catch(() => {})
  }, [])

  const prepare = () => {
    if (!audioRef.current) {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return

      try {
        const audio = { context: new AudioContext(), buffers: {}, source: null }
        audioRef.current = audio
        for (const [cue, filename] of Object.entries(cueFiles)) {
          fetch(`${import.meta.env.BASE_URL}sounds/${filename}`)
            .then(response => {
              if (!response.ok) throw new Error('Sound is unavailable')
              return response.arrayBuffer()
            })
            .then(bytes => audio.context.decodeAudioData(bytes))
            .then(buffer => { audio.buffers[cue] = buffer })
            .catch(() => {})
        }
      } catch {
        // Scoring and the timer still work when audio is unavailable.
        return
      }
    }

    const { context } = audioRef.current
    if (context.state !== 'running') context.resume().catch(() => {})
  }

  const play = useCallback(cue => {
    const audio = audioRef.current
    const buffer = audio?.buffers[cue]
    if (!buffer || audio.context.state !== 'running') return

    const source = audio.context.createBufferSource()
    source.buffer = buffer
    source.connect(audio.context.destination)
    source.onended = () => {
      source.disconnect()
      if (audio.source === source) audio.source = null
    }
    audio.source?.stop()
    audio.source = source
    source.start()
  }, [])

  return { prepare, play }
}
