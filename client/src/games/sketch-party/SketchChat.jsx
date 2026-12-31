import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

const emptyChat = []

export default function SketchChat({ game }) {
  const { isConnected, onMessage, sendMessage } = game
  const { chat = emptyChat, drawer, solved, stage, match, turn } = game.gameState
  const prefix = useId()
  const scrollArea = useRef(null)
  const followMessages = useRef(true)
  const request = useRef(null)
  const sequence = useRef(0)
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const drawing = drawer === game.playerId && stage !== 'reveal'
  const held = stage === 'draw' && solved.includes(game.playerId)
  const guessing = stage === 'draw' && game.isInRound && !drawing && !held

  useLayoutEffect(() => {
    const list = scrollArea.current
    if (followMessages.current) list.scrollTop = list.scrollHeight
  }, [chat])

  useEffect(() => {
    const removeResult = onMessage('actionResult', result => {
      if (result.requestId !== request.current) return
      request.current = null
      setPending(false)
      if (result.success) {
        followMessages.current = true
        setText('')
      } else {
        setError(result.error)
      }
    })
    const removeConnected = onMessage('connected', () => {
      request.current = null
      setPending(false)
    })
    return () => { removeResult(); removeConnected() }
  }, [onMessage])

  function submit(event) {
    event.preventDefault()
    if (!isConnected || drawing || !text.trim() || request.current) return
    const requestId = `${prefix}-${++sequence.current}`
    const guessFor = guessing ? { match, turn } : undefined
    if (!sendMessage({ type: 'sketchChat', requestId, text, guessFor })) return
    request.current = requestId
    setPending(true)
    setError('')
  }

  return (
    <aside className="sketch-chat">
      <div className="sketch-chat-log" ref={scrollArea} tabIndex={0} role="log" aria-label="Room messages"
        onScroll={event => {
          const list = event.currentTarget
          followMessages.current = list.scrollHeight - list.scrollTop - list.clientHeight < 24
        }}>
        {chat.length ? <ul>{chat.map(message => (
          message.kind === 'solved'
            ? <li key={message.id} className="sketch-chat-solved">{message.author} guessed the word!</li>
            : message.kind === 'drawing'
              ? <li key={message.id} className="sketch-chat-drawing">{message.author} is drawing now!</li>
              : <li key={message.id}>
                <strong>{message.author}</strong>{message.held && <small>Until reveal</small>}
                <p>{message.text}</p>
              </li>
        ))}</ul> : <p className="sketch-chat-empty">No messages yet.</p>}
      </div>
      {held && <p className="sketch-chat-note" id={`${prefix}-note`}>Only players who know the prompt can see your messages until the reveal.</p>}
      {!drawing && <form className="sketch-chat-form" onSubmit={submit}>
        <input className="online-input" aria-label={guessing ? 'Guess in chat' : 'Chat message'}
          placeholder={guessing ? 'Type your guess here' : 'Message the room'} type="text" value={text}
          autoComplete="off" maxLength={240} disabled={!isConnected} readOnly={pending}
          aria-describedby={held ? `${prefix}-note` : undefined} onChange={event => setText(event.target.value)} />
        <button className="online-button" type="submit" disabled={!isConnected || pending || !text.trim()}>Send</button>
        {error && <p role="alert" className="online-error">{error}</p>}
      </form>}
    </aside>
  )
}
