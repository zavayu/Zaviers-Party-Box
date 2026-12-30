import { useEffect, useId, useRef, useState } from 'react'

export function useRoundAction({ onMessage, sendMessage }) {
  const prefix = useId()
  const sequence = useRef(0)
  const active = useRef(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const removeResult = onMessage('actionResult', result => {
      if (result.requestId !== active.current || result.success) return
      active.current = null
      setPending(false)
      setError(result.error)
    })
    const removeConnected = onMessage('connected', () => {
      active.current = null
      setPending(false)
      setError('')
    })
    return () => { removeResult(); removeConnected() }
  }, [onMessage])

  function send(message) {
    if (active.current !== null) return false
    const requestId = `${prefix}-${++sequence.current}`
    if (!sendMessage({ ...message, requestId })) {
      setError('Reconnect to submit this turn.')
      return false
    }
    active.current = requestId
    setError('')
    setPending(true)
    return true
  }

  return { send, pending, error }
}
