import { useMemo, useState } from 'react'
import { defaultSketchSettings, readSketchWordBank, sketchRounds, sketchTimes, sketchWordBankMaxLength } from '../../../shared/sketchPartyRules.mjs'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import OnlineRoundRoom from '../components/online/OnlineRoundRoom'
import { useOnlineGame } from '../hooks/useOnlineGame'
import { useRoundAction } from '../hooks/useRoundAction'
import { formatCountdown, useRoundCountdown } from '../hooks/useRoundCountdown'
import SketchCanvas from './sketch-party/SketchCanvas'
import SketchChat from './sketch-party/SketchChat'
import './doodle-relay/doodle-relay.css'
import './sketch-party/sketch-party.css'

const rules = [
  <li key="draw">Take turns choosing a prompt and drawing it live. Leave letters and numbers off the sketch.</li>,
  <li key="guess">Guess in the message field. A few letters appear as time runs down. Correct guesses earn 100–200 points depending on speed.</li>,
  <li key="score">The drawer earns 50 points for each player who gets it. Everyone draws once per round.</li>,
]

const wordBankStorageKey = 'partybox-sketch-party-word-bank'

function loadWordBank() {
  try {
    const saved = JSON.parse(localStorage.getItem(wordBankStorageKey))
    if (typeof saved?.text === 'string') {
      return { text: saved.text.slice(0, sketchWordBankMaxLength), customOnly: saved.customOnly === true }
    }
  } catch {
    // A blocked or unavailable browser store still allows editing for this visit.
  }
  return { text: '', customOnly: false }
}

function SketchSettings({ game }) {
  const { rounds, drawingSeconds } = game.gameState.settings ?? defaultSketchSettings
  const disabled = !game.isHost || !game.isConnected
  return (
    <div className="sketch-settings">
      <label className="online-field">Rounds
        <select className="online-input" value={rounds} disabled={disabled}
          onChange={event => game.updateGameSettings({ rounds: Number(event.target.value) })}>
          {sketchRounds.map(count => <option key={count}>{count}</option>)}
        </select>
      </label>
      <label className="online-field">Drawing time
        <select className="online-input" value={drawingSeconds} disabled={disabled}
          onChange={event => game.updateGameSettings({ drawingSeconds: Number(event.target.value) })}>
          {sketchTimes.map(seconds => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
        </select>
      </label>
    </div>
  )
}

function SketchWordBank({ wordBank, onChange, validation }) {
  const count = validation.words?.length
  return (
    <div className="sketch-word-bank">
      <label className="online-field">Custom words
        <textarea className="online-input" rows={3} maxLength={sketchWordBankMaxLength} spellCheck={false}
          placeholder="campfire, paper airplane, snow globe" aria-describedby="sketch-word-bank-help"
          aria-invalid={Boolean(validation.error)} value={wordBank.text}
          onChange={event => onChange({ ...wordBank, text: event.target.value })} />
      </label>
      <p className="online-status" id="sketch-word-bank-help">Separate words and phrases with commas.{count > 0 && ` ${count} custom ${count === 1 ? 'prompt' : 'prompts'}.`}</p>
      <label className="online-field">Word bank
        <select className="online-input" value={wordBank.customOnly ? 'custom' : 'mixed'}
          onChange={event => onChange({ ...wordBank, customOnly: event.target.value === 'custom' })}>
          <option value="mixed">Mix custom and default words</option>
          <option value="custom">Custom words only</option>
        </select>
      </label>
      {validation.error && <p className="online-error" role="alert">{validation.error}</p>}
    </div>
  )
}

function PlayerScores({ players, game }) {
  const { drawer, solved, scores, turnPoints } = game.gameState
  const connected = new Set(game.players.filter(player => player.isConnected).map(player => player.id))
  return (
    <ul className="sketch-scores" aria-label="Player scores">
      {players.map(({ id, name, icon }) => {
        const state = id === drawer ? 'Drawing' : solved?.includes(id) ? 'Solved' : ''
        const detail = [state, !connected.has(id) && 'Away'].filter(Boolean).join(' · ')
        return (
          <li key={id} data-solved={state === 'Solved'}>
            <ImposterPlayerIcon icon={icon} showPlaceholder />
            <div className="sketch-player-name"><strong>{name}{id === game.playerId ? ' (you)' : ''}</strong>
              {detail && <small>{detail}</small>}
            </div>
            <span className="sketch-score"><b>{scores[id]} pts</b>
              {turnPoints?.[id] > 0 && <small>+{turnPoints[id]}</small>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function PromptChoice({ game, drawerName, enabled }) {
  const action = useRoundAction(game)
  const { match, turn, options } = game.gameState
  return (
    <div className="sketch-prompts">
      <h2>{options ? 'Pick something to draw' : `${drawerName} is picking a prompt`}</h2>
      {options && (
        <div className="sketch-prompt-options">
          {options.map((word, index) => (
            <button className="online-button" type="button" key={word} disabled={!enabled || action.pending}
              onClick={() => action.send({ type: 'sketchChoose', match, turn, index })}>{word}</button>
          ))}
        </div>
      )}
      {action.error && <p className="online-error" role="alert">{action.error}</p>}
    </div>
  )
}

function SketchTurn({ game }) {
  const { round, match, turn, stage, drawer, settings, drawing, answer, hint, timeRemainingMs } = game.gameState
  const spokenHint = typeof hint === 'string'
    ? hint.split(' ').map(word => [...word].map(letter => letter === '_' ? 'blank' : letter).join(' ')).join(', ')
    : ''
  const drawerName = game.roundPlayers.find(player => player.id === drawer)?.name ?? 'The drawer'
  const isDrawer = drawer === game.playerId
  const seconds = useRoundCountdown(game.receivedAt + timeRemainingMs)
  const enabled = game.isConnected && seconds > 0
  const drawingEnabled = stage === 'draw' && isDrawer && enabled
  const turnKey = `${match}-${turn}`

  function sendOperation(operation) {
    return drawingEnabled && game.sendMessage({ type: 'sketchDraw', match, turn, operation })
  }

  return (
    <section className="game-panel sketch-table sketch-table-in-play">
      <div className="sketch-play-layout">
        <header className="sketch-turn-header">
          <div className="sketch-turn-meta">
            <span className="sketch-clock" role="timer" aria-label={`${seconds} seconds remaining`} data-low={seconds <= 10}>
              {formatCountdown(seconds)}
            </span>
            <span>Round {round} of {settings.rounds}</span>
          </div>
          {stage !== 'choose' && (
            <div className="sketch-round-prompt" aria-live="polite">
              {stage === 'reveal' ? <h2>The prompt was <strong>{answer}</strong></h2>
                : isDrawer && <h2>Draw <strong>{answer}</strong></h2>}
              {spokenHint && <p aria-label={`Hint: ${spokenHint}`}>{hint}</p>}
            </div>
          )}
        </header>
        <PlayerScores players={game.roundPlayers} game={game} />
        {stage === 'choose' ? <PromptChoice key={turnKey} game={game} drawerName={drawerName} enabled={enabled} /> : (
          <SketchCanvas key={`${turnKey}-${stage}-${game.connectionStatus}`} drawing={drawing} isDrawer={isDrawer && stage === 'draw'}
            enabled={drawingEnabled} sendOperation={sendOperation} />
        )}
        {stage === 'draw' && !game.isInRound && (
          <p className="sketch-spectating">You’re watching this match. You can play in the next one.</p>
        )}
        <SketchChat game={game} />
      </div>
    </section>
  )
}

function SketchResults({ game }) {
  const { scores } = game.gameState
  const standings = [...game.roundPlayers].sort((a, b) => scores[b.id] - scores[a.id])
  const topScore = scores[standings[0]?.id] ?? 0
  const leaders = topScore > 0 ? standings.filter(player => scores[player.id] === topScore) : []
  const ranks = standings.map(player => 1 + standings.findIndex(entry => scores[entry.id] === scores[player.id]))
  return (
    <section className="game-panel sketch-results" aria-labelledby="sketch-results-title">
      <header className="sketch-results-winner">
        <h1 id="sketch-results-title">Final scores</h1>
        {leaders.length > 0 ? (
          <>
            <div className="sketch-results-avatars">
              {leaders.map(player => <ImposterPlayerIcon key={player.id} icon={player.icon} showPlaceholder />)}
            </div>
            <h2>{leaders.map(player => player.name).join(', ')} {leaders.length === 1 ? 'wins' : 'tie for first'}!</h2>
            <p className="sketch-winning-score"><strong>{topScore}</strong> points</p>
          </>
        ) : <h2>No points scored</h2>}
      </header>
      <div className="sketch-results-standings">
        <h2>Standings</h2>
        <ol className="sketch-results-ranks" role="list" aria-label="Final standings">
          {standings.map(({ id, name, icon }, index) => (
            <li key={id} data-leading={topScore > 0 && ranks[index] === 1}>
              <span className="sketch-results-rank"><span className="sr-only">Place </span>{ranks[index]}</span>
              <ImposterPlayerIcon icon={icon} showPlaceholder />
              <strong>{name}{id === game.playerId && <small> (you)</small>}</strong>
              <span className="sketch-results-score"><b>{scores[id]}</b> pts</span>
            </li>
          ))}
        </ol>
        {game.isHost ? (
          <button type="button" className="imposter-action" disabled={!game.isConnected}
            onClick={() => game.sendMessage({ type: 'playAgain' })}>Back to lobby</button>
        ) : <p className="sketch-results-waiting" role="status">Waiting for the host to return to the lobby.</p>}
      </div>
    </section>
  )
}

export default function OnlineSketchPartyGame() {
  const game = useOnlineGame('sketch-party')
  const [wordBank, setWordBank] = useState(loadWordBank)
  const validation = useMemo(() => readSketchWordBank(wordBank), [wordBank])

  function saveWordBank(next) {
    setWordBank(next)
    try {
      localStorage.setItem(wordBankStorageKey, JSON.stringify(next))
    } catch {
      // Keep the current draft usable even if browser storage is unavailable.
    }
  }

  return (
    <OnlineRoundRoom game={{ ...game, startGame: () => game.sendMessage({ type: 'startGame', wordBank }) }}
      gameType="sketch-party" gameTitle="Sketch Party" className="online-sketch-party"
      gameIcon="sketch-party" rules={rules}
      startDisabled={Boolean(validation.error)} lobbySettings={<>
        <SketchSettings game={game} />
        {game.isHost && <SketchWordBank wordBank={wordBank} onChange={saveWordBank} validation={validation} />}
      </>} canWatchRound canWatchResults showReplay={false}>
      {game.gamePhase === 'playing' && <SketchTurn game={game} />}
      {game.gamePhase === 'results' && <SketchResults game={game} />}
    </OnlineRoundRoom>
  )
}
