import { createElement, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import ImposterPlayerIcon from '../../components/ImposterPlayerIcon'
import { drawDoodleRelayPrompt } from '../../../../shared/doodleRelayPrompts.mjs'
import promptArt from './art/classic.webp'
import questionArt from './art/icebreaker.webp'

const icebreakerQuestions = [
  'What would your dream treehouse look like?',
  'What would you bring to a picnic on the moon?',
  'What’s your least useful superpower?',
  'What would your pet do on a day off?',
  'What snack would you serve at a monster party?',
  'What would you add to a very boring museum?',
]
export function StarterPromptTurn({ usedPrompts = [], isQuestion, onSubmit, disabled = false, actionLabel = 'Hide & pass phone', headingRef }) {
  const [prompt, setPrompt] = useState('')
  const suggestionLabel = isQuestion ? 'Suggest a question' : 'Generate prompt'

  function randomPrompt() {
    if (!isQuestion) return drawDoodleRelayPrompt([...usedPrompts, prompt])
    const choices = icebreakerQuestions.filter(question => question !== prompt)
    return choices[Math.floor(Math.random() * choices.length)]
  }

  function submitPrompt(event) {
    event.preventDefault()
    if (!disabled && prompt.trim()) onSubmit(prompt.trim())
  }

  return (
    <form className="doodle-relay-starter" onSubmit={submitPrompt}>
      <img className="doodle-relay-starter-art" src={isQuestion ? questionArt : promptArt} alt="" />
      {createElement(headingRef ? 'h1' : 'h2', { ref: headingRef, tabIndex: -1 }, isQuestion ? 'Ask a question' : 'Write a prompt')}
      <div className="doodle-relay-starter-row">
        <div className="doodle-relay-starter-field">
          <input
            aria-label={isQuestion ? 'Your question' : 'Your starting prompt'}
            placeholder={isQuestion ? 'What would you ask?' : 'Give the next player something to draw'}
            type="text"
            value={prompt}
            autoComplete="off"
            maxLength={100}
            readOnly={disabled}
            onChange={event => setPrompt(event.target.value)}
          />
          <button type="button" className="doodle-relay-prompt-suggestion" aria-label={suggestionLabel}
            title={suggestionLabel} disabled={disabled} onClick={() => setPrompt(randomPrompt())}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <rect x="4" y="4" width="16" height="16" rx="3" transform="rotate(12 12 12)" />
              <path d="M9 9h.01m3 3h.01m3 3h.01" strokeWidth="3" />
            </svg>
          </button>
        </div>
        <button type="submit" className="imposter-action" disabled={disabled || !prompt.trim()}>{actionLabel}</button>
      </div>
    </form>
  )
}

export function DrawingPreview({ drawing, label }) {
  return (
    <div className="doodle-relay-paper">
      {drawing ? <img src={drawing} alt={label} /> : (
        <p className="doodle-relay-empty">No drawing was made.</p>
      )}
    </div>
  )
}

export function GuessingTurn({ drawing, actionLabel, onSubmit, disabled = false }) {
  const [guess, setGuess] = useState('')

  function submitGuess(event) {
    event.preventDefault()
    if (!disabled && guess.trim()) onSubmit(guess.trim())
  }

  return (
    <form className="doodle-relay-turn doodle-relay-guess-turn" onSubmit={submitGuess}>
      <DrawingPreview drawing={drawing} label="Drawing from the previous turn" />
      <div className="doodle-relay-guess-controls">
        <label className="doodle-relay-guess">
          Your guess
          <input
            type="text"
            value={guess}
            autoComplete="off"
            maxLength={100}
          readOnly={disabled}
            onChange={event => setGuess(event.target.value)}
          />
        </label>
        <button type="submit" className="imposter-action" disabled={disabled || !guess.trim()}>
          {actionLabel}
        </button>
      </div>
    </form>
  )
}

function AlbumReveal({ messages, pieces, title, headingRef, exit, children, actions, onReveal }) {
  const total = pieces?.length ?? messages.length
  const [visible, setVisible] = useState(1)
  const [skipped, setSkipped] = useState(false)
  const feed = useRef(null)
  const follow = useRef(true)
  const hasMore = visible < total
  const playReveal = useEffectEvent(() => onReveal?.())

  useEffect(() => {
    if (!hasMore) return
    const timer = setTimeout(() => {
      setVisible(visible + 1)
      playReveal()
    }, 1150)
    return () => clearTimeout(timer)
  }, [hasMore, visible])

  function scrollToLatest() {
    if (follow.current) feed.current.scrollTop = feed.current.scrollHeight
  }

  useLayoutEffect(() => {
    const region = feed.current
    if (follow.current) region.scrollTop = region.scrollHeight
  }, [visible])

  useLayoutEffect(() => {
    headingRef?.current?.focus()
  }, [headingRef])

  function onScroll(event) {
    const region = event.currentTarget
    follow.current = region.scrollHeight - region.scrollTop - region.clientHeight < 24
  }

  return (
    <div className="doodle-relay-album-main">
      <header className="doodle-relay-album-header">
        {exit}
        <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
        {hasMore && (
          <button type="button" className="doodle-relay-secondary doodle-relay-album-skip" onClick={() => {
            setSkipped(true)
            setVisible(total)
            feed.current.focus({ preventScroll: true })
          }}>Show all</button>
        )}
      </header>
      <div ref={feed} className="doodle-relay-album-feed" data-animate={!skipped}
        role="region" aria-label="Album entries" tabIndex={0} onScroll={onScroll} onLoadCapture={scrollToLatest}>
        {children}
        <div role="log" aria-label="Revealed entries">
          {pieces ? <CreatureReveal pieces={pieces.slice(0, visible)} /> : (
            <ol className="doodle-relay-chain" role="list">{messages.slice(0, visible)}</ol>
          )}
        </div>
      </div>
      {actions}
    </div>
  )
}

export function RelayAlbumLayout({ players, owner, albumKey, ...reveal }) {
  return (
    <section className="game-panel doodle-relay-pane doodle-relay-album">
      <div className="doodle-relay-album-players">
        <h2>Players</h2>
        <ul>
          {players.map((player, index) => (
            <li key={player.id ?? index} aria-current={player === owner ? 'true' : undefined}>
              <ImposterPlayerIcon icon={player.icon} showPlaceholder />
              <span>{player.name}</span>
            </li>
          ))}
        </ul>
      </div>
      <AlbumReveal key={albumKey} {...reveal} />
    </section>
  )
}

export function RelayAlbumEntry({ player, credit, drawing, text, isDrawing }) {
  return (
    <li className="doodle-relay-album-entry">
      {player && <ImposterPlayerIcon icon={player.icon} showPlaceholder />}
      <div>
        <h2>{player ? `${player.name} · ${credit}` : credit}</h2>
        {isDrawing ? <DrawingPreview drawing={drawing} label={`Drawing by ${player.name}`} /> : <p>{text}</p>}
      </div>
    </li>
  )
}

export function CreatureReveal({ pieces }) {
  return (
    <figure className="doodle-relay-creature">
      <div className="doodle-relay-paper doodle-relay-creature-art">
        {pieces.map(({ part, value, name }) => value
          ? <img key={part} src={value} alt={`Creature’s ${part.toLowerCase()} by ${name}`} />
          : <div key={part} role="img" aria-label={`No ${part.toLowerCase()} drawing`} />)}
      </div>
      <figcaption>
        {pieces.map(({ part, name, icon }) => (
          <p key={part} className="online-player-name"><ImposterPlayerIcon icon={icon} />{part} · {name}</p>
        ))}
      </figcaption>
    </figure>
  )
}
