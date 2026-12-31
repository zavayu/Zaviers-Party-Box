import { memo, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { wordChainLives, wordChainWordLimit } from '../../../shared/wordChainRules.mjs'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import GameAudioControls from '../components/GameAudioControls'
import OnlineRoundRoom from '../components/online/OnlineRoundRoom'
import { useGameAudio } from '../hooks/useGameAudio'
import { useOnlineGame } from '../hooks/useOnlineGame'
import './word-chain-game.css'

const soundDirectory = 'sounds/word-chain'
const effects = {
  accepted: `${soundDirectory}/accepted.wav`,
  rejected: `${soundDirectory}/rejected.wav`,
  tick: `${soundDirectory}/tick.wav`,
  timeout: `${soundDirectory}/timeout.wav`,
  win: `${soundDirectory}/win.wav`,
}

function LifeMarkers({ lives }) {
  return (
    <span className="chain-lives" role="img" aria-label={`${lives} of ${wordChainLives} lives remaining`}>
      {Array.from({ length: wordChainLives }, (_, index) => (
        <span key={index} aria-hidden="true" data-filled={index < lives}>{index < lives ? '♥' : '♡'}</span>
      ))}
    </span>
  )
}

const ChainSeats = memo(function ChainSeats({ roundPlayers, viewerId, lives, activePlayerId, nextPlayerId, winnerId, feedback, roundNumber }) {
  return (
    <ul className="chain-seats" role="list" aria-label="Players in turn order">
      {roundPlayers.map(player => {
        const current = player.id === activePlayerId
        const remaining = lives[player.id]
        let status = ''
        if (player.id === winnerId) status = 'Winner'
        else if (current) status = 'Playing'
        else if (player.id === nextPlayerId) status = 'Up next'
        else if (remaining === 0) status = 'Eliminated'
        return (
          <li key={player.id} data-current={current} data-out={remaining === 0} aria-current={current ? 'true' : undefined}>
            <ImposterPlayerIcon icon={player.icon} showPlaceholder />
            <span className="chain-seat-name">{player.name}{player.id === viewerId && ' (you)'}</span>
            <LifeMarkers lives={remaining} />
            {feedback?.playerId === player.id && (
              <span key={`${roundNumber}-${feedback.turn}`} className="chain-seat-pulse" data-outcome={feedback.kind} aria-hidden="true" />
            )}
            <small>{[status, !player.isConnected && 'Offline'].filter(Boolean).join(' · ')}</small>
          </li>
        )
      })}
    </ul>
  )
})

const keyRows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

function press(action) {
  return event => {
    if (event.type === 'pointerdown' || event.detail === 0) action()
  }
}

const HOLD_DELAY_MS = 400
const REPEAT_MS = 60

function ChainKeyboard({ disabled, canDelete, onLetter, onDelete, onSubmit }) {
  const deleteRef = useRef(null)
  const holds = useRef(new Map())

  const stopHold = useCallback(pointerId => {
    const hold = holds.current.get(pointerId)
    if (!hold) return
    clearTimeout(hold.delay)
    clearInterval(hold.repeat)
    holds.current.delete(pointerId)
  }, [])

  const stopAllHolds = useCallback(() => {
    for (const pointerId of [...holds.current.keys()]) stopHold(pointerId)
  }, [stopHold])

  useEffect(() => {
    deleteRef.current = onDelete
  })

  useEffect(() => {
    const release = event => stopHold(event.pointerId)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      stopAllHolds()
    }
  }, [stopHold, stopAllHolds])

  useEffect(() => {
    if (disabled || !canDelete) stopAllHolds()
  }, [disabled, canDelete, stopAllHolds])

  const startHold = useCallback(pointerId => {
    const delay = setTimeout(() => {
      const repeat = setInterval(() => deleteRef.current?.(), REPEAT_MS)
      holds.current.set(pointerId, { delay: null, repeat })
    }, HOLD_DELAY_MS)
    holds.current.set(pointerId, { delay, repeat: null })
  }, [])

  function deletePress(event) {
    press(onDelete)(event)
    if (event.type === 'pointerdown') startHold(event.pointerId)
  }

  return (
    <fieldset className="chain-keyboard" disabled={disabled}>
      <legend className="sr-only">Word Chain keyboard</legend>
      {keyRows.map((row, index) => (
        <div key={row} className="chain-key-row">
          {index === 2 && (
            <button type="button" className="chain-key-action chain-key-play"
              onPointerDown={press(onSubmit)} onClick={press(onSubmit)}>
              Play
            </button>
          )}
          {[...row].map(letter => (
            <button type="button" key={letter}
              onPointerDown={press(() => onLetter(letter))} onClick={press(() => onLetter(letter))}>
              {letter}
            </button>
          ))}
          {index === 2 && (
            <button type="button" className="chain-key-action" aria-label="Delete letter"
              onPointerDown={deletePress} onClick={press(onDelete)} disabled={!canDelete}>
              ⌫
            </button>
          )}
        </div>
      ))}
    </fieldset>
  )
}

const ChainClock = memo(function ChainClock({ deadline, duration, icon, tickEnabled, play }) {
  const [now, setNow] = useState(() => Date.now())
  const remaining = Math.max(0, Math.min(duration, deadline - now))
  const seconds = Math.ceil(remaining / 1000)
  const lastTick = useRef(4)
  const tick = useEffectEvent(() => play('tick'))

  useEffect(() => {
    if (tickEnabled && seconds > 0 && seconds < lastTick.current) {
      lastTick.current = seconds
      tick()
    }
  }, [seconds, tickEnabled])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 80)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="chain-clock" data-urgent={remaining <= 5000} style={{ '--chain-progress': `${100 * remaining / duration}%` }}>
      <ImposterPlayerIcon icon={icon} showPlaceholder />
      <span className="chain-seconds" role="timer" aria-label={`${seconds} seconds remaining`}>{seconds}s</span>
    </div>
  )
})

function ChainTurn({ game, play }) {
  const { gameState: state, onMessage, receivedAt, sendMessage } = game
  const { activePlayerId, duration, options, prefix, roundNumber, timeRemainingMs, turn } = state
  const sharedDraft = state.draft.startsWith(prefix) ? state.draft : prefix
  const [word, setWord] = useState(sharedDraft)
  const [error, setError] = useState(null)
  const [expiredDeadline, setExpiredDeadline] = useState(null)
  const latestWord = useRef(sharedDraft)
  const draftFrame = useRef(null)
  const request = useRef({ count: 0, id: null })
  const activePlayer = game.roundPlayers.find(player => player.id === activePlayerId)
  const myTurn = activePlayerId === game.playerId
  const choosing = options.length > 0
  const deadline = receivedAt + timeRemainingMs
  const disabled = !myTurn || !game.isConnected || expiredDeadline === deadline
  const keyboardDisabled = disabled || choosing
  const playCue = useEffectEvent(cue => play(cue))

  useEffect(() => {
    const timer = setTimeout(() => setExpiredDeadline(deadline), Math.max(0, deadline - Date.now()))
    return () => clearTimeout(timer)
  }, [deadline])

  useEffect(() => () => cancelAnimationFrame(draftFrame.current), [])

  useEffect(() => onMessage('actionResult', result => {
    if (result.requestId === request.current.id) {
      request.current.id = null
      if (!result.success) {
        setError({ id: result.requestId, message: result.error })
        playCue('rejected')
      }
    }
  }), [onMessage])

  useEffect(() => {
    if (!game.isConnected) request.current.id = null
  }, [game.isConnected])

  function act(type, payload) {
    if (disabled || Date.now() >= deadline || request.current.id) return
    const requestId = `chain-${roundNumber}-${turn}-${++request.current.count}`
    setError(null)
    if (sendMessage({ type, ...payload, roundNumber, turn, requestId })) request.current.id = requestId
  }

  function sendDraft() {
    draftFrame.current = null
    sendMessage({ type: 'wordChainDraft', word: latestWord.current, roundNumber, turn })
  }

  function updateDraft(next) {
    if (keyboardDisabled || Date.now() >= deadline || next === latestWord.current
      || !next.startsWith(prefix) || next.length > wordChainWordLimit) return
    latestWord.current = next
    setWord(next)
    setError(null)
    if (draftFrame.current === null) draftFrame.current = requestAnimationFrame(sendDraft)
  }

  function addLetter(letter) {
    updateDraft(latestWord.current + letter.toLowerCase())
  }

  function deleteLetter() {
    updateDraft(latestWord.current.slice(0, -1))
  }

  function submit() {
    if (keyboardDisabled || Date.now() >= deadline || !latestWord.current || request.current.id) return
    if (draftFrame.current !== null) {
      cancelAnimationFrame(draftFrame.current)
      sendDraft()
    }
    act('submitWordChainWord', { word: latestWord.current })
  }

  const handleKey = useEffectEvent(event => {
    if (keyboardDisabled || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
    const target = event.target
    if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]')) return
    if (event.key === 'Enter' && !(target instanceof HTMLElement && target.closest('button, a'))) {
      event.preventDefault()
      submit()
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      deleteLetter()
    } else if (/^[a-z]$/i.test(event.key)) {
      addLetter(event.key)
    }
  })

  useEffect(() => {
    const listener = event => handleKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const draft = myTurn ? word : sharedDraft
  const restarted = state.notice?.kind === 'timeout' || state.notice?.kind === 'fresh'
  const previous = restarted ? null : state.lastWord
  const noticePlayer = game.roundPlayers.find(player => player.id === state.notice?.playerId)
  let notice = ''
  if (state.notice?.kind === 'timeout') {
    notice = state.lives[noticePlayer.id] ? `${noticePlayer.name} lost a life. The chain restarts.` : `${noticePlayer.name} ran out of lives.`
  } else if (state.notice?.kind === 'left') notice = `${noticePlayer.name} left the round.`
  else if (state.notice?.kind === 'fresh') notice = 'The chain has no available suffix. Pick a fresh letter.'

  return (
    <section className="chain-board" aria-label="Current turn">
      <p className="chain-turn-label">{myTurn ? 'Your turn' : `${activePlayer.name}’s turn`}</p>
      <div className="chain-stage">
        {choosing ? (
          <div className="chain-letter-options" role="group" aria-label="Starting letter choices">
            {options.map(letter => myTurn ? (
              <button key={letter} type="button" onClick={() => act('chooseWordChainLetter', { letter })} disabled={disabled}>{letter}</button>
            ) : <span key={letter}>{letter}</span>)}
          </div>
        ) : (
          <div key={error?.id} className="chain-draft" data-rejected={Boolean(error)} aria-label={`Current draft: ${draft}`}>
            <strong>{prefix}</strong>{draft.slice(prefix.length)}
            {draft === prefix && <span className="chain-draft-empty" aria-hidden="true">…</span>}
          </div>
        )}
        <ChainClock key={choosing ? 'choice' : 'word'} deadline={deadline} duration={duration} icon={activePlayer.icon}
          tickEnabled={!disabled} play={play} />
      </div>
      <p className="chain-instruction" role="status">
        {choosing ? (myTurn ? 'Pick a starting letter before the clock picks for you.' : 'Choosing a starting letter.')
          : <>Starts with <b>{prefix.toUpperCase()}</b>{previous?.endsWith(prefix) && <> · Last word <b>{previous.toUpperCase()}</b></>}</>}
      </p>
      {error && <p className="chain-feedback chain-error" role="alert">{error.message}</p>}
      {notice && <p className="chain-feedback" role="status">{notice}</p>}
      <div className="chain-keyboard-dock">
        <ChainKeyboard
          disabled={keyboardDisabled}
          canDelete={word.length > prefix.length}
          onLetter={addLetter}
          onDelete={deleteLetter}
          onSubmit={submit}
        />
      </div>
    </section>
  )
}

function ChainResults({ game }) {
  const winner = game.roundPlayers.find(player => player.id === game.gameState.winnerId)
  return (
    <section className="chain-board chain-results" aria-label="Round results">
      {winner && <ImposterPlayerIcon icon={winner.icon} showPlaceholder />}
      <h2>{winner ? (winner.id === game.playerId ? 'You win!' : `${winner.name} wins!`) : 'The word list ran out'}</h2>
      <p>{winner ? 'Last player with a life remaining.' : 'The round ends in a draw.'}</p>
    </section>
  )
}

export default function OnlineWordChainGame() {
  const game = useOnlineGame('word-chain')
  const { lives, activePlayerId, nextPlayerId, winnerId, feedback, roundNumber } = game.gameState
  const audio = useGameAudio({
    music: `${soundDirectory}/loop.wav`,
    effects,
    musicActive: game.gamePhase === 'playing' && game.isConnected,
  })
  const playCue = useEffectEvent(cue => audio.play(cue))
  const feedbackTurn = feedback?.turn
  const feedbackKind = feedback?.kind
  const lastFeedback = useRef(null)
  const won = game.gamePhase === 'results' && Boolean(winnerId)

  useEffect(() => {
    if (!feedbackKind || won) return
    const key = `${game.roomCode}-${roundNumber}-${feedbackTurn}-${feedbackKind}`
    if (lastFeedback.current === key) return
    lastFeedback.current = key
    playCue(feedbackKind)
  }, [feedbackKind, feedbackTurn, game.roomCode, roundNumber, won])

  useEffect(() => {
    if (won) playCue('win')
  }, [won, roundNumber])

  return (
    <OnlineRoundRoom game={game} gameType="word-chain" gameTitle="Word Chain" gameIcon="word-chain" canWatchRound canWatchResults
      toolbarControls={<GameAudioControls preferences={audio.preferences} toggle={audio.toggle} />}
      className={game.gamePhase === 'playing' ? 'chain-playing-screen' : ''}
      rules={
        <>
          <li>Start your word with the end of the last one.</li>
          <li>Every trip around the table adds a letter and cuts the clock.</li>
          <li>You have three lives.</li>
          <li>Words can only be played once per round.</li>
        </>
      }
    >
      <div className="chain-table">
        {game.gamePhase === 'results' ? <ChainResults game={game} /> : (
          <ChainTurn key={`${game.gameState.roundNumber}-${game.gameState.turn}`} game={game} play={audio.play} />
        )}
        <ChainSeats roundPlayers={game.roundPlayers} viewerId={game.playerId}
          {...{ lives, activePlayerId, nextPlayerId, winnerId, feedback, roundNumber }}
        />
        {feedback && (
          <span key={`${roundNumber}-${feedback.turn}`} className="chain-board-pulse" data-outcome={feedback.kind} aria-hidden="true" />
        )}
      </div>
    </OnlineRoundRoom>
  )
}
