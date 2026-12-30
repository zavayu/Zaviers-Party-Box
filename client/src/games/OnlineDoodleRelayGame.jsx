import { useEffect, useRef, useState } from 'react'
import { defaultRelaySettings, onlineRelayModes, relayDrawingTimes } from '../../../shared/onlineRelayRules.mjs'
import { getRelayDrawingSeconds } from '../../../shared/relayRound.mjs'
import OnlineRoundRoom from '../components/online/OnlineRoundRoom'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import { useOnlineGame } from '../hooks/useOnlineGame'
import { useRoundAction } from '../hooks/useRoundAction'
import { formatCountdown, useRoundCountdown } from '../hooks/useRoundCountdown'
import DrawingTurn from './doodle-relay/DrawingTurn'
import { encodeRelayDrawing } from './doodle-relay/encodeRelayDrawing'
import { CreatureReveal, DrawingPreview, GuessingTurn, StarterPromptTurn } from './doodle-relay/RelayTurns'
import RelayOptions from './doodle-relay/RelayOptions'
import { relayModes } from './doodle-relay/relayModes'
import './doodle-relay/doodle-relay.css'

const onlineDescriptions = {
  everyone: 'Everyone starts a prompt. Draw or guess on a different chain at the same time.',
  duo: 'Two players draw at the same time, then swap to guess. Play two sets with fresh prompts.',
  exquisite: 'Everyone draws a head, then adds a body and feet to other creatures using only the joining edge.',
}

const onlinePresets = Object.fromEntries(Object.entries(relayModes).map(([id, preset]) => [
  id, {
    ...preset,
    description: onlineDescriptions[id] ?? preset.description,
    minPlayers: onlineRelayModes[id].minPlayers > 2 ? onlineRelayModes[id].minPlayers : undefined,
  },
]))

function RelaySettingsDialog({ game, settings, onClose }) {
  const [draft, setDraft] = useState(settings)
  const dialog = useRef(null)
  const playerCount = game.players.filter(player => player.isConnected).length

  useEffect(() => {
    dialog.current.showModal()
  }, [])

  function submit(event) {
    event.preventDefault()
    if (game.isConnected && game.updateGameSettings(draft)) onClose()
  }

  return (
    <dialog ref={dialog} className="game-panel online-settings online-relay-settings"
      aria-labelledby="online-relay-settings-title" onCancel={onClose}>
      <form className="online-panel" onSubmit={submit}>
        <h2 className="online-heading" id="online-relay-settings-title">Doodle Relay settings</h2>
        <RelayOptions mode={draft.mode} length={draft.length} modes={onlinePresets} playerCount={playerCount}
          fullPasses={Math.max(2, playerCount - 1)}
          onModeChange={mode => setDraft({ ...draft, mode })}
          onLengthChange={length => setDraft({ ...draft, length })}
        >
          <label className="doodle-relay-time-setting">
            {draft.mode === 'knockoff' ? 'Time for first doodle' : 'Drawing time'}
            <select value={draft.drawingSeconds} onChange={event => setDraft({ ...draft, drawingSeconds: Number(event.target.value) })}>
              {relayDrawingTimes.map(time => <option key={time} value={time}>{time} seconds</option>)}
            </select>
          </label>
        </RelayOptions>
        <div className="online-settings-actions">
          <button type="button" className="online-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="imposter-action" disabled={!game.isConnected}>Save settings</button>
        </div>
      </form>
    </dialog>
  )
}

function RelayLobbySettings({ game, settings }) {
  const [open, setOpen] = useState(false)
  const { mode, length, drawingSeconds } = settings
  return (
    <>
      <div className="online-lobby-heading">
        <div>
          <h2 className="online-heading">{onlinePresets[mode].title}</h2>
          <p className="online-status">
            {drawingSeconds}s {mode === 'knockoff' ? 'for the first doodle' : 'per drawing'}
            {mode === 'everyone' && (length === 'full' ? ' · Full Table' : ' · Quick')}
          </p>
        </div>
        {game.isHost && (
          <button type="button" className="online-button" disabled={!game.isConnected} onClick={() => setOpen(true)}>Game settings</button>
        )}
      </div>
      <p className="online-status">{onlinePresets[mode].description}</p>
      {open && game.isHost && <RelaySettingsDialog game={game} settings={settings} onClose={() => setOpen(false)} />}
    </>
  )
}

function OnlineRelayTask({ game, task, seconds }) {
  const { roundNumber, stage, timeRemainingMs, settings } = game.gameState
  const action = useRoundAction(game)
  const [saved, setSaved] = useState(null)
  const [hidden, setHidden] = useState(false)
  const [deadlines] = useState(() => ({
    draw: game.receivedAt + timeRemainingMs - 1000,
    peek: game.receivedAt + task.peekRemainingMs,
  }))
  const peekSeconds = useRoundCountdown(deadlines.peek)
  const canSubmit = game.isConnected && !action.pending && seconds > 0
  const isQuestion = settings.mode === 'icebreaker'

  function send(value) {
    return action.send({ type: 'submitRelayTurn', value, roundNumber, stage })
  }

  function saveDrawing(value) {
    setSaved({ value })
    send(value)
  }

  const peek = task.kind === 'redraw' && !hidden && peekSeconds > 0
  const title = {
    prompt: isQuestion ? 'Ask the room a question' : 'Write a prompt',
    guess: 'Guess this drawing',
    redraw: peek ? 'Memorize the last drawing' : 'Redraw from memory',
    drawing: task.part ? `Draw the ${task.part.toLowerCase()}` : isQuestion ? 'Draw your answer' : 'Draw this',
  }[task.kind]
  const prompt = task.part
    ? task.part === 'Head' ? 'Draw down to the bottom edge.' : 'Continue from the edge above.'
    : task.kind === 'redraw' ? 'Draw what you remember.' : task.prompt ?? 'Draw anything for the next player.'
  const drawingDuration = getRelayDrawingSeconds({ mode: settings.mode, step: stage }, settings.drawingSeconds)

  return (
    <section className="game-panel doodle-relay-pane doodle-relay-play online-doodle-turn">
      <h2>{title}</h2>
      {action.error && <p className="online-error" role="alert">{action.error}</p>}
      {task.kind === 'prompt' && (
        <StarterPromptTurn isQuestion={isQuestion} disabled={!canSubmit} actionLabel="Submit" onSubmit={send} />
      )}
      {task.kind === 'guess' && (
        <GuessingTurn drawing={task.drawing} disabled={!canSubmit} actionLabel="Submit guess" onSubmit={send} />
      )}
      {peek && (
        <div className="doodle-relay-turn">
          <DrawingPreview drawing={task.drawing} label="Drawing to memorize" />
          <button type="button" className="imposter-action" onClick={() => setHidden(true)}>
            Hide &amp; draw ({peekSeconds})
          </button>
        </div>
      )}
      {!peek && !saved && ['drawing', 'redraw'].includes(task.kind) && (
        <DrawingTurn
          prompt={prompt} part={task.part} seam={task.part ? task.drawing : undefined}
          endsAt={deadlines.draw} duration={drawingDuration}
          actionLabel="Submit drawing" onSubmit={saveDrawing}
          exportDrawing={canvas => encodeRelayDrawing(canvas, Boolean(task.part && task.part !== 'Feet'))}
        />
      )}
      {saved && (action.pending
        ? <p role="status">Saving drawing…</p>
        : <button type="button" className="imposter-action" disabled={!canSubmit} onClick={() => send(saved.value)}>Send drawing again</button>)}
    </section>
  )
}

function RelayRound({ game }) {
  const state = game.gameState
  const seconds = useRoundCountdown(game.receivedAt + state.timeRemainingMs)
  const active = game.roundPlayers.find(player => player.id === state.activePlayerId)
  return (
    <>
      <section className="game-panel online-panel">
        <div className="online-round-status">
          <h1 className="online-heading">{relayModes[state.settings.mode].title}</h1>
          <time role="timer" aria-label="Time remaining">{formatCountdown(seconds)}</time>
        </div>
        <p>Turn {state.stage + 1} of {state.stageCount} · {state.completedCount}/{state.taskCount} submitted</p>
        {!state.task && <p role="status">{active ? `Waiting for ${active.name}…` : 'Waiting for the other players…'}</p>}
      </section>
      {state.task && <OnlineRelayTask key={`${state.roundNumber}-${state.stage}`} game={game} task={state.task} seconds={seconds} />}
    </>
  )
}

function RelayAlbum({ game }) {
  const { album, roundNumber, settings } = game.gameState
  const playerFor = id => game.roundPlayers.find(player => player.id === id) ?? { name: 'Player' }
  const isCreature = settings.mode === 'exquisite'
  const isSandwich = settings.mode === 'sandwich'
  const entries = isSandwich ? album.entries.slice(0, -1) : album.entries
  const move = index => game.sendMessage({ type: 'showRelayAlbum', index, roundNumber })
  return (
    <section className="game-panel doodle-relay-pane online-panel">
      <h1 className="online-heading">{isCreature ? 'Meet your creatures' : 'The reveal'}</h1>
      {album.count > 1 && <p role="status">{playerFor(album.ownerId).name}’s album · {album.index + 1} of {album.count}</p>}
      {isCreature ? (
        <CreatureReveal pieces={entries.map(entry => ({ ...entry, name: playerFor(entry.playerId).name, icon: playerFor(entry.playerId).icon }))} />
      ) : (
        <>
          {isSandwich && (
            <dl className="doodle-relay-sandwich-reveal">
              <div><dt>Starting prompt</dt><dd>{album.prompt}</dd></div>
              <div><dt>Final guess</dt><dd>{album.entries.at(-1)?.value ?? 'No guess submitted'}</dd></div>
            </dl>
          )}
          <ol className="doodle-relay-chain" role="list">
            {album.prompt && !isSandwich && <li><h2>Starting prompt</h2><p>{album.prompt}</p></li>}
            {entries.map(({ kind, value, playerId }, index) => (
              <li key={index}>
                <h2 className="online-player-name">
                  <ImposterPlayerIcon icon={playerFor(playerId).icon} showPlaceholder />
                  {playerFor(playerId).name} {kind === 'guess' ? 'guessed' : kind === 'redraw' ? 'redrew' : 'drew'}
                </h2>
                {kind === 'guess' ? <p>{value ?? 'No guess submitted'}</p> : <DrawingPreview drawing={value} label={`Drawing by ${playerFor(playerId).name}`} />}
              </li>
            ))}
          </ol>
        </>
      )}
      {album.count > 1 && game.isHost && (
        <div className="doodle-relay-actions doodle-relay-result-actions">
          <button type="button" className="doodle-relay-secondary" disabled={!game.isConnected || album.index === 0} onClick={() => move(album.index - 1)}>Previous album</button>
          <button type="button" className="doodle-relay-secondary" disabled={!game.isConnected || album.index + 1 === album.count} onClick={() => move(album.index + 1)}>Next album</button>
        </div>
      )}
    </section>
  )
}

export default function OnlineDoodleRelayGame() {
  const game = useOnlineGame('doodle-relay')
  const settings = game.gameState.settings ?? defaultRelaySettings
  const limits = onlineRelayModes[settings.mode]
  return (
    <OnlineRoundRoom game={game} gameType="doodle-relay" gameTitle="Doodle Relay" gameIcon="doodle-relay" canWatchResults
      minPlayers={limits.minPlayers} maxStartPlayers={limits.maxPlayers}
      lobbySettings={<RelayLobbySettings game={game} settings={settings} />}
    >
      {game.gamePhase === 'playing' && <RelayRound game={game} />}
      {game.gamePhase === 'results' && game.gameState.album && <RelayAlbum game={game} />}
    </OnlineRoundRoom>
  )
}
