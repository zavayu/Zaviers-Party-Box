import { defaultSketchSettings, sketchRounds, sketchTimes } from '../../../shared/sketchPartyRules.mjs'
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

function PlayerScores({ players, game, results = false }) {
  const { drawer, solved, scores, turnPoints } = game.gameState
  const connected = new Set(game.players.filter(player => player.isConnected).map(player => player.id))
  const List = results ? 'ol' : 'ul'
  return (
    <List className="sketch-scores" aria-label={results ? 'Final standings' : 'Player scores'}>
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
    </List>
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
        <div className="sketch-stage">
          {stage === 'choose' ? <PromptChoice key={turnKey} game={game} drawerName={drawerName} enabled={enabled} /> : (
            <>
              <SketchCanvas key={`${turnKey}-${stage}-${game.connectionStatus}`} drawing={drawing} isDrawer={isDrawer && stage === 'draw'}
                enabled={drawingEnabled} sendOperation={sendOperation} />
              {stage === 'draw' && !game.isInRound && (
                <p className="sketch-spectating">You’re watching this match. You can play in the next one.</p>
              )}
            </>
          )}
        </div>
        <SketchChat game={game} />
      </div>
    </section>
  )
}

function SketchResults({ game }) {
  const { scores } = game.gameState
  const standings = [...game.roundPlayers].sort((a, b) => scores[b.id] - scores[a.id])
  const topScore = scores[standings[0]?.id] ?? 0
  const leaders = standings.filter(player => scores[player.id] === topScore).map(player => player.name)
  return (
    <section className="game-panel sketch-table sketch-results">
      <h2>Final scores</h2>
      <p>{topScore > 0 ? `${leaders.join(', ')} ${leaders.length === 1 ? 'wins' : 'tie for first'} with ${topScore} points.` : 'The match ended with no points scored.'}</p>
      <PlayerScores players={standings} game={game} results />
    </section>
  )
}

export default function OnlineSketchPartyGame() {
  const game = useOnlineGame('sketch-party')
  return (
    <OnlineRoundRoom game={game} gameType="sketch-party" gameTitle="Sketch Party" className="online-sketch-party"
      gameIcon="sketch-party" rules={rules}
      lobbySettings={<SketchSettings game={game} />} canWatchRound canWatchResults>
      {game.gamePhase === 'playing' && <SketchTurn game={game} />}
      {game.gamePhase === 'results' && <SketchResults game={game} />}
    </OnlineRoundRoom>
  )
}
