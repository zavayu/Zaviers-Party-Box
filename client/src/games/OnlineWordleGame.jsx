import { useEffect, useEffectEvent, useState } from 'react'
import { wordleAttempts, wordleLetters } from '../../../shared/wordleRules.mjs'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import OnlineRoundRoom from '../components/online/OnlineRoundRoom'
import { useOnlineGame } from '../hooks/useOnlineGame'
import { useRoundAction } from '../hooks/useRoundAction'
import { formatCountdown, useRoundCountdown } from '../hooks/useRoundCountdown'
import WordleBoard from './wordle/WordleBoard'

const playerStatus = {
  playing: 'Solving', solved: 'Solved', out: 'Out of guesses', timeout: 'Time up', left: 'Left the round',
}

function WordleStandings({ players, profiles, results }) {
  return (
    <section className="game-panel online-panel">
      <h2 className="online-heading">{results ? 'Standings' : 'Player progress'}</h2>
      <ol className="online-roster" role="list">
        {players.map(({ id, name, status, attempts, elapsedMs }) => (
          <li key={id}>
            <ImposterPlayerIcon icon={profiles.find(player => player.id === id)?.icon} showPlaceholder />
            <span className="online-name">{name}</span>
            <span>{playerStatus[status]} · {attempts}/{wordleAttempts}{elapsedMs !== undefined && ` · ${(elapsedMs / 1000).toFixed(1)}s`}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function WordleRaceBoard({ game, seconds }) {
  const { own, roundNumber } = game.gameState
  const [draft, setDraft] = useState('')
  const action = useRoundAction(game)
  const inactive = own.status !== 'playing' || game.gamePhase !== 'playing' || seconds === 0
  const disabled = inactive || !game.isConnected || action.pending

  function typeLetter(letter) {
    if (!disabled) setDraft(text => text.length < wordleLetters ? text + letter : text)
  }

  function deleteLetter() {
    if (!disabled) setDraft(text => text.slice(0, -1))
  }

  function submit() {
    if (!disabled && draft.length === wordleLetters) {
      action.send({ type: 'submitGuess', word: draft, attempt: own.guesses.length, roundNumber })
    }
  }

  const handleKey = useEffectEvent(event => {
    if (disabled || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
    if (event.key === 'Enter') {
      if (event.target instanceof HTMLElement && event.target.closest('button') && !event.target.closest('.wordle-keyboard')) return
      event.preventDefault()
      submit()
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      deleteLetter()
    } else if (/^[a-z]$/i.test(event.key)) {
      typeLetter(event.key.toUpperCase())
    }
  })

  useEffect(() => {
    const listener = event => handleKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  return (
    <>
      {action.error && <p role="alert" className="online-error">{action.error}</p>}
      <WordleBoard guesses={own.guesses} draft={inactive ? '' : draft} disabled={disabled}
        invalid={Boolean(action.error)} onLetter={typeLetter} onDelete={deleteLetter} onSubmit={submit}
      />
    </>
  )
}

function WordleRace({ game }) {
  const { gameState, gamePhase, receivedAt } = game
  const { roundNumber, timeRemainingMs, players, own, answer } = gameState
  const results = gamePhase === 'results'
  const seconds = useRoundCountdown(receivedAt + timeRemainingMs)
  const winner = results && players.find(player => player.status === 'solved')

  return (
    <>
      <section className="game-panel online-panel">
        <div className="online-round-status">
          <h1 className="online-heading">{results ? (winner ? `${winner.name} wins` : 'Round over') : 'Wordle race'}</h1>
          {!results && <time role="timer" aria-label="Time remaining">{formatCountdown(seconds)}</time>}
        </div>
        {results
          ? <p>The word was <strong>{answer?.toUpperCase()}</strong>.</p>
          : own.status === 'playing'
            ? <p>Everyone has the same word. Fewest guesses wins, with solve time breaking ties.</p>
            : <p>{own.status === 'solved' ? 'You solved it.' : 'You’re out of guesses.'} Waiting for the other players.</p>}
      </section>
      <WordleRaceBoard key={`${roundNumber}-${own.guesses.length}`} game={game} seconds={seconds} />
      <WordleStandings players={players} profiles={game.roundPlayers} results={results} />
    </>
  )
}

export default function OnlineWordleGame() {
  const game = useOnlineGame('wordle')
  return (
    <OnlineRoundRoom game={game} gameType="wordle" gameTitle="Wordle" gameIcon="wordle"
      className={['playing', 'results'].includes(game.gamePhase) ? 'wordle-screen' : ''}
      lobbySettings={<p className="online-status">Race to solve the same five-letter word in three minutes.</p>}
    >
      {game.gameState.own && <WordleRace game={game} />}
    </OnlineRoundRoom>
  )
}
