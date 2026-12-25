import { useEffect, useEffectEvent, useRef, useState } from 'react'
import TableBackdrop from '../components/TableBackdrop'
import { clueCrewDecks, shufflePrompts } from '../game-data/clueCrewDecks'
import './clue-crew-game.css'

const countdownSeconds = 3
const roundSeconds = 60
const radians = Math.PI / 180

function updateClock(round, now) {
  if (!round || round.phase === 'results') return round
  if (now >= round.endsAt) return { ...round, phase: 'results', ending: 'time', seconds: 0 }

  const phase = now < round.startsAt ? 'ready' : 'playing'
  const seconds = Math.ceil(((phase === 'ready' ? round.startsAt : round.endsAt) - now) / 1000)
  return phase === round.phase && seconds === round.seconds ? round : { ...round, phase, seconds }
}

function useRoundWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return

    let lock
    let pending = false
    let disposed = false
    const keepScreenOn = async () => {
      if (document.hidden || pending || (lock && !lock.released)) return
      pending = true
      try {
        lock = await navigator.wakeLock.request('screen')
        if (disposed) await lock.release()
      } catch {
        // The browser can decline a wake lock while the round is still playable.
      } finally {
        pending = false
      }
    }

    keepScreenOn()
    document.addEventListener('visibilitychange', keepScreenOn)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', keepScreenOn)
      if (lock && !lock.released) lock.release().catch(() => {})
    }
  }, [active])
}

function ClueCrewSetup({ deckId, onPickDeck, canTilt, tilt, onToggleTilt, onStart, headingRef }) {
  return (
    <>
      <header className="clue-crew-intro">
        <h1 ref={headingRef} tabIndex={-1}>Clue Crew</h1>
        <p>One player guesses. Everyone else gives clues.</p>
      </header>

      <div className="game-panel clue-crew-setup">
        <fieldset>
          <legend>Choose a deck</legend>
          <div className="clue-crew-decks">
            {clueCrewDecks.map(deck => (
              <label key={deck.id} className="clue-crew-deck">
                <input
                  className="sr-only"
                  type="radio"
                  name="clue-crew-deck"
                  checked={deck.id === deckId}
                  onChange={() => onPickDeck(deck.id)}
                />
                <span className="clue-crew-deck-label">
                  <span aria-hidden="true">{deck.suit}</span>
                  {deck.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="clue-crew-instructions">
          <p>Hold the phone sideways at your forehead, screen facing out. Your friends give clues for 60 seconds.</p>
          <p className="clue-crew-control-help" role="status">
            {tilt === 'on'
              ? 'Screen down for Got it, up for Pass. Bring it upright between cards. Taps work too.'
              : tilt === 'unavailable'
                ? 'Motion access is unavailable. A friend can tap Got it or Pass.'
                : 'A friend taps Got it or Pass for each card.'}
          </p>
        </div>
      </div>

      <div className="clue-crew-setup-actions">
        {canTilt && (
          <button
            type="button"
            className="clue-crew-toggle"
            role="switch"
            aria-checked={tilt === 'on'}
            disabled={tilt === 'requesting'}
            onClick={onToggleTilt}
          >
            Tilt controls <span aria-hidden="true">{tilt === 'on' ? 'On' : 'Off'}</span>
          </button>
        )}
        <button type="button" className="imposter-action" onClick={onStart}>Start Round</button>
      </div>
    </>
  )
}

function ClueCrewResults({ round, onReplay, onChooseDeck, headingRef }) {
  const correct = round.played.filter(card => card.outcome === 'correct').length
  const passed = round.played.length - correct

  return (
    <>
      <div className="clue-crew-summary">
        <header className="clue-crew-intro">
          <h1 ref={headingRef} tabIndex={-1}>{round.ending === 'time' ? 'Time’s up!' : 'Round complete'}</h1>
          <p>{round.ending === 'deck' ? 'You went through the whole deck.' : round.deck.name}</p>
        </header>
        <dl className="clue-crew-score clue-crew-scorecard">
          <div><dt>Correct</dt><dd>{correct}</dd></div>
          <div><dt>Passed</dt><dd>{passed}</dd></div>
        </dl>
        <div className="clue-crew-results-actions">
          <button type="button" className="imposter-action" onClick={onReplay}>Next Turn</button>
          <button type="button" className="page-back" onClick={onChooseDeck}>Choose a Deck</button>
        </div>
      </div>
      {round.played.length > 0 && (
        <ul className="clue-crew-recap" aria-label="Played cards" tabIndex={0}>
          {round.played.map(({ prompt, outcome }) => (
            <li key={prompt} data-outcome={outcome}>
              <span>{prompt}</span>
              <small>{outcome === 'correct' ? '✓ Correct' : '↷ Passed'}</small>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default function ClueCrewGame({ onBack }) {
  const [deckId, setDeckId] = useState(clueCrewDecks[0].id)
  const [tilt, setTilt] = useState('off')
  const [round, setRound] = useState(null)
  const headingRef = useRef(null)
  const unseenByDeck = useRef({})
  const deck = clueCrewDecks.find(item => item.id === deckId)
  const phase = round?.phase ?? 'setup'
  const active = phase === 'ready' || phase === 'playing'
  const canTilt = window.isSecureContext && 'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [phase])

  useEffect(() => {
    if (!active) return
    const tick = () => {
      const now = Date.now()
      setRound(current => updateClock(current, now))
    }
    const timer = window.setInterval(tick, 100)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [active])

  useRoundWakeLock(active)

  const mark = outcome => {
    if (phase !== 'playing') return
    const index = round.played.length
    const now = Date.now()
    setRound(current => {
      if (current?.prompts !== round.prompts || current.played.length !== index) return current
      const fresh = updateClock(current, now)
      if (fresh.phase !== 'playing' || now < fresh.nextMarkAt) return fresh
      const played = [...fresh.played, { prompt: fresh.prompts[index], outcome }]
      return played.length === fresh.prompts.length
        ? { ...fresh, played, phase: 'results', ending: 'deck' }
        : { ...fresh, played, nextMarkAt: now + 250 }
    })
  }

  const markFromTilt = useEffectEvent(mark)
  useEffect(() => {
    if (tilt !== 'on' || phase !== 'playing') return

    let upright = false
    const handleTilt = ({ beta, gamma }) => {
      if (document.hidden || !Number.isFinite(beta) || !Number.isFinite(gamma)) return

      // Vertical component of the screen normal, independent of screen rotation.
      const screenUp = Math.cos(beta * radians) * Math.cos(gamma * radians)
      if (Math.abs(screenUp) < 0.24) upright = true
      if (!upright || Math.abs(screenUp) < 0.55) return

      upright = false
      markFromTilt(screenUp < 0 ? 'correct' : 'passed')
    }
    const resetTilt = () => { upright = false }
    window.addEventListener('deviceorientation', handleTilt)
    document.addEventListener('visibilitychange', resetTilt)
    return () => {
      window.removeEventListener('deviceorientation', handleTilt)
      document.removeEventListener('visibilitychange', resetTilt)
    }
  }, [phase, tilt])

  const toggleTilt = async () => {
    if (tilt === 'on') {
      setTilt('off')
      return
    }
    setTilt('requesting')
    try {
      const { DeviceOrientationEvent } = window
      const permission = typeof DeviceOrientationEvent.requestPermission === 'function'
        ? await DeviceOrientationEvent.requestPermission()
        : 'granted'
      setTilt(permission === 'granted' ? 'on' : 'unavailable')
    } catch {
      setTilt('unavailable')
    }
  }

  const saveUnseen = () => {
    if (!round) return
    const shown = round.played.length + (['time', 'stopped'].includes(round.ending) ? 1 : 0)
    unseenByDeck.current[round.deck.id] = round.prompts.slice(shown)
  }

  const startRound = () => {
    saveUnseen()
    const unseen = unseenByDeck.current[deckId] ?? []
    const unseenSet = new Set(unseen)
    const prompts = [...unseen, ...shufflePrompts(deck.prompts.filter(prompt => !unseenSet.has(prompt)))]
    const startsAt = Date.now() + countdownSeconds * 1000
    setRound({
      deck,
      prompts,
      startsAt,
      endsAt: startsAt + roundSeconds * 1000,
      phase: 'ready',
      seconds: countdownSeconds,
      played: [],
      nextMarkAt: startsAt,
    })
  }

  const openSetup = () => {
    saveUnseen()
    setRound(null)
  }

  const endRound = () => {
    if (phase === 'ready') {
      setRound(null)
      return
    }
    const now = Date.now()
    setRound(current => {
      const fresh = updateClock(current, now)
      return fresh?.phase === 'playing' ? { ...fresh, phase: 'results', ending: 'stopped' } : fresh
    })
  }

  const correct = round?.played.filter(card => card.outcome === 'correct').length
  const latestOutcome = round?.played.at(-1)?.outcome

  return (
    <main className="game-screen with-table-backdrop clue-crew-screen" data-phase={phase}>
      <TableBackdrop />
      <div className="clue-crew-layout">
        <div className="clue-crew-toolbar">
          {active
            ? <button type="button" className="page-back" onClick={endRound}>{phase === 'ready' ? 'Cancel' : 'End Round'}</button>
            : <button type="button" className="page-back" onClick={onBack}>← Games</button>}
          {phase === 'playing' && (
            <>
              <span className="clue-crew-timer" data-low={round.seconds <= 10} role="timer" aria-label={`${round.seconds} seconds left`}>
                {Math.floor(round.seconds / 60)}:{String(round.seconds % 60).padStart(2, '0')}
              </span>
              <span className="clue-crew-count">{correct} correct</span>
            </>
          )}
        </div>

        {phase === 'setup' && (
          <ClueCrewSetup
            deckId={deckId}
            onPickDeck={setDeckId}
            canTilt={canTilt}
            tilt={tilt}
            onToggleTilt={toggleTilt}
            onStart={startRound}
            headingRef={headingRef}
          />
        )}
        {phase === 'ready' && (
          <div className="clue-crew-card clue-crew-card-back">
            <h1 ref={headingRef} tabIndex={-1}>Phone up!</h1>
            <p className="clue-crew-countdown" aria-label={`Starts in ${round.seconds}`}>{round.seconds}</p>
            <p>Screen facing your friends.</p>
          </div>
        )}
        {phase === 'playing' && (
          <>
            <div className="clue-crew-card clue-crew-prompt">
              {latestOutcome && (
                <span
                  key={round.played.length}
                  className="clue-crew-feedback"
                  data-outcome={latestOutcome}
                  aria-hidden="true"
                />
              )}
              <span className="clue-crew-suit" aria-hidden="true">{round.deck.suit}</span>
              <h1 ref={headingRef} tabIndex={-1} aria-live="polite">{round.prompts[round.played.length]}</h1>
              <span className="clue-crew-suit" aria-hidden="true">{round.deck.suit}</span>
            </div>
            <div className="clue-crew-game-actions">
              <button type="button" className="clue-crew-pass" onClick={() => mark('passed')}>↷ Pass</button>
              <button type="button" className="clue-crew-correct" onClick={() => mark('correct')}>✓ Got it</button>
            </div>
          </>
        )}
        {phase === 'results' && (
          <ClueCrewResults round={round} onReplay={startRound} onChooseDeck={openSetup} headingRef={headingRef} />
        )}
      </div>
    </main>
  )
}
