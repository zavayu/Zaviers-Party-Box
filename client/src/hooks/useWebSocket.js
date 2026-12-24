import { useCallback, useRef, useState } from 'react'

const websocketUrl = import.meta.env.VITE_WS_URL || (import.meta.env.PROD
  ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`
  : 'ws://localhost:8080')

const startupWindowMs = 100_000
const reconnectWindowMs = 30_000
const retryDelayMs = 2_000
const handshakeTimeoutMs = 10_000

export function useWebSocket() {
  const [connectionStatus, setConnectionStatus] = useState('connecting')
  const [error, setError] = useState(null)
  const sessionRef = useRef(null)
  const handlersRef = useRef(new Map())
  const hasConnected = useRef(false)

  const disconnect = useCallback(() => {
    const session = sessionRef.current
    sessionRef.current = null
    if (session) {
      clearTimeout(session.retryTimer)
      clearTimeout(session.startupTimer)
      clearTimeout(session.handshakeTimer)
      session.socket?.close(1000)
    }
  }, [])

  const connect = useCallback(() => {
    disconnect()
    setError(null)
    const reconnecting = hasConnected.current
    setConnectionStatus(reconnecting ? 'reconnecting' : 'connecting')
    const session = { socket: null, ready: false, deadline: Date.now() + (reconnecting ? reconnectWindowMs : startupWindowMs) }
    sessionRef.current = session

    if (!reconnecting) {
      session.startupTimer = setTimeout(() => {
        if (sessionRef.current === session && !session.ready) setConnectionStatus('starting')
      }, 3_000)
    }

    const attemptConnection = () => {
      if (sessionRef.current !== session) return
      const remaining = session.deadline - Date.now()
      if (remaining <= 0) {
        disconnect()
        setConnectionStatus('disconnected')
        setError('Could not connect to the game server. Try again.')
        return
      }

      let socket
      try {
        socket = new WebSocket(websocketUrl)
      } catch {
        disconnect()
        setConnectionStatus('disconnected')
        setError('The game server address is invalid.')
        return
      }
      session.socket = socket
      session.handshakeTimer = setTimeout(() => socket.close(), Math.min(remaining, handshakeTimeoutMs))
      const isCurrent = () => sessionRef.current === session && session.socket === socket
      socket.onmessage = event => {
        if (!isCurrent()) return
        let message
        try { message = JSON.parse(event.data) } catch { return }
        if (message.type === 'connected') {
          clearTimeout(session.handshakeTimer)
          clearTimeout(session.startupTimer)
          session.ready = true
          hasConnected.current = true
          setConnectionStatus('connected')
        }
        for (const handler of handlersRef.current.get(message.type) ?? []) handler(message)
      }
      socket.onclose = event => {
        if (!isCurrent()) return
        clearTimeout(session.handshakeTimer)
        session.socket = null
        if (session.ready) {
          session.ready = false
          if (event.code === 1000) {
            setConnectionStatus('disconnected')
            setError(event.reason === 'Session moved' ? 'This room is now open in another tab.' : 'Connection closed.')
            return
          }
          session.deadline = Date.now() + reconnectWindowMs
          setConnectionStatus('reconnecting')
        }
        session.retryTimer = setTimeout(attemptConnection, retryDelayMs)
      }
    }
    attemptConnection()
  }, [disconnect])

  const sendMessage = useCallback(message => {
    const session = sessionRef.current
    if (!session?.ready || session.socket?.readyState !== WebSocket.OPEN) return false
    session.socket.send(JSON.stringify(message))
    return true
  }, [])

  const onMessage = useCallback((type, handler) => {
    const handlers = handlersRef.current
    if (!handlers.has(type)) handlers.set(type, new Set())
    const listeners = handlers.get(type)
    listeners.add(handler)
    return () => listeners.delete(handler)
  }, [])

  return { connectionStatus, error, connect, disconnect, sendMessage, onMessage }
}
