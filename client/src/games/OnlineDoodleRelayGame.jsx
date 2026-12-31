import { useState } from 'react'
import { defaultRelaySettings, onlineRelayModes, relayDrawingTimes } from '../../../shared/onlineRelayRules.mjs'
import { getRelayDrawingSeconds } from '../../../shared/relayRound.mjs'
import GameAudioControls from '../components/GameAudioControls'
import { useRelayAudio } from './doodle-relay/useRelayAudio'
import OnlineRoundRoom from '../components/online/OnlineRoundRoom'
import { useOnlineGame } from '../hooks/useOnlineGame'
import { useRoundAction } from '../hooks/useRoundAction'
import { formatCountdown, useRoundCountdown } from '../hooks/useRoundCountdown'
import DrawingTurn from './doodle-relay/DrawingTurn'
import { encodeRelayDrawing } from './doodle-relay/encodeRelayDrawing'
import { DrawingPreview, GuessingTurn, RelayAlbumEntry, RelayAlbumLayout, StarterPromptTurn } from './doodle-relay/RelayTurns'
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

function RelayLobbySettings({ game, settings, play }) {
  const { mode, length, drawingSeconds } = settings
  const playerCount = game.players.filter(player => player.isConnected).length
  const readOnly = !game.isHost || !game.isConnected

  function update(change) {
    if (!readOnly && game.updateGameSettings({ ...settings, ...change })) play('tool')
  }

  return (
    <RelayOptions mode={mode} length={length} modes={onlinePresets} playerCount={playerCount}
      fullPasses={Math.max(2, playerCount - 1)} readOnly={readOnly}
      onModeChange={mode => update({ mode })} onLengthChange={length => update({ length })}>
      <label className="doodle-relay-time-setting">
        {mode === 'knockoff' ? 'Time for first doodle' : 'Drawing time'}
        <select value={drawingSeconds} disabled={readOnly} onChange={event => update({ drawingSeconds: Number(event.target.value) })}>
          {relayDrawingTimes.map(time => <option key={time} value={time}>{time} seconds</option>)}
        </select>
      </label>
    </RelayOptions>
  )
}

function OnlineRelayTask({ game, task: currentTask, seconds, activePlayer, play }) {
  const { roundNumber, stage, timeRemainingMs, settings } = game.gameState
  const action = useRoundAction(game)
  const [saved, setSaved] = useState(null)
  const task = currentTask ?? saved?.task
  const [hidden, setHidden] = useState(false)
  const [deadlines] = useState(() => ({
    draw: game.receivedAt + timeRemainingMs - 1000,
    peek: game.receivedAt + (task?.peekRemainingMs ?? 0),
  }))
  const peekSeconds = useRoundCountdown(deadlines.peek)
  const canSubmit = Boolean(currentTask) && game.isConnected && !action.pending && seconds > 0
  const isQuestion = settings.mode === 'icebreaker'

  function send(value) {
    const sent = action.send({ type: 'submitRelayTurn', value, roundNumber, stage })
    if (sent) play('submit')
    return sent
  }

  function submitText(value) {
    if (send(value)) setSaved({ task, value })
  }

  function saveDrawing(value) {
    setSaved({ task, value })
    send(value)
  }

  if (!task) return <p className="online-waiting-status" role="status">{activePlayer ? `Waiting for ${activePlayer.name}…` : 'Waiting for the other players…'}</p>

  const drawingTask = task.kind === 'drawing' || task.kind === 'redraw'
  const waiting = !currentTask && Boolean(saved)
  const remaining = game.gameState.taskCount - game.gameState.completedCount
  const peek = task.kind === 'redraw' && !hidden && peekSeconds > 0
  const title = {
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
      {title && <h2>{title}</h2>}
      {action.error && <p className="online-error" role="alert">{action.error}</p>}
      {waiting && <p className="doodle-relay-submission" role="status">Submitted · Waiting for {remaining} {remaining === 1 ? 'player' : 'players'}…</p>}
      {task.kind === 'prompt' && (
        <StarterPromptTurn isQuestion={isQuestion} disabled={!canSubmit} actionLabel="Submit" onSubmit={submitText} />
      )}
      {task.kind === 'guess' && (
        <GuessingTurn drawing={task.drawing} disabled={!canSubmit} actionLabel="Submit guess" onSubmit={submitText} />
      )}
      {peek && (
        <div className="doodle-relay-turn">
          <DrawingPreview drawing={task.drawing} label="Drawing to memorize" />
          <button type="button" className="imposter-action" onClick={() => setHidden(true)}>
            Hide &amp; draw ({peekSeconds})
          </button>
        </div>
      )}
      {!peek && drawingTask && (
        <DrawingTurn
          online
          onToolChange={() => play('tool')}
          locked={Boolean(saved)}
          prompt={prompt} part={task.part} seam={task.part ? task.drawing : undefined}
          endsAt={deadlines.draw} duration={drawingDuration}
          actionLabel="Submit drawing" onSubmit={saveDrawing}
          exportDrawing={canvas => encodeRelayDrawing(canvas, Boolean(task.part && task.part !== 'Feet'))}
        />
      )}
      {drawingTask && saved && currentTask && (action.pending
        ? <p role="status">Saving drawing…</p>
        : <button type="button" className="imposter-action" disabled={!canSubmit} onClick={() => send(saved.value)}>Send drawing again</button>)}
    </section>
  )
}

function RelayRound({ game, play }) {
  const state = game.gameState
  const seconds = useRoundCountdown(game.receivedAt + state.timeRemainingMs)
  const active = game.roundPlayers.find(player => player.id === state.activePlayerId)
  return (
    <>
      <section className="game-panel online-panel">
        <div className="online-round-status doodle-relay-round-status">
          <span className="doodle-relay-turn-count">
            <span aria-hidden="true">{state.stage + 1}/{state.stageCount}</span>
            <span className="sr-only">Turn {state.stage + 1} of {state.stageCount}</span>
          </span>
          <h1 className="online-heading">{relayModes[state.settings.mode].title}</h1>
          <time role="timer" aria-label="Time remaining">{formatCountdown(seconds)}</time>
        </div>
      </section>
      <OnlineRelayTask key={`${state.roundNumber}-${state.stage}`} game={game} task={state.task} seconds={seconds} activePlayer={active} play={play} />
    </>
  )
}

function RelayAlbum({ game, play }) {
  const { album, roundNumber, settings } = game.gameState
  const playerFor = id => game.roundPlayers.find(player => player.id === id) ?? { name: 'Player' }
  const isCreature = settings.mode === 'exquisite'
  const isSandwich = settings.mode === 'sandwich'
  const owner = game.roundPlayers.find(player => player.id === album.ownerId)
  const move = index => game.sendMessage({ type: 'showRelayAlbum', index, roundNumber })
  const actions = album.count > 1 && game.isHost && (
    <div className="doodle-relay-actions doodle-relay-result-actions">
      <button type="button" className="doodle-relay-secondary" disabled={!game.isConnected || album.index === 0} onClick={() => move(album.index - 1)}>Previous album</button>
      <button type="button" className="doodle-relay-secondary" disabled={!game.isConnected || album.index + 1 === album.count} onClick={() => move(album.index + 1)}>Next album</button>
    </div>
  )
  const messages = [
    ...(album.prompt ? [<RelayAlbumEntry key="prompt" credit={settings.mode === 'icebreaker' ? 'The question' : 'Starting prompt'} text={album.prompt} />] : []),
    ...album.entries.map(({ kind, value, playerId }, index) => (
      <RelayAlbumEntry key={index} player={playerFor(playerId)}
        credit={kind === 'guess' ? (isSandwich ? 'Final guess' : 'Guess') : kind === 'redraw' ? 'Redraw' : 'Drawing'}
        isDrawing={kind !== 'guess'} drawing={value} text={value ?? 'No guess submitted'} />
    )),
  ]
  const pieces = isCreature ? album.entries.map(entry => {
    const { name, icon } = playerFor(entry.playerId)
    return { ...entry, name, icon }
  }) : undefined
  const exit = game.isHost && (
    <button type="button" className="doodle-relay-secondary doodle-relay-album-exit"
      disabled={!game.isConnected} onClick={() => game.sendMessage({ type: 'playAgain' })}>← Back to lobby</button>
  )
  return (
    <RelayAlbumLayout players={game.roundPlayers} owner={owner} albumKey={album.index} exit={exit} onReveal={() => play('reveal')}
      actions={game.isHost ? actions : <p className="online-waiting-status">Waiting for the host to start another round.</p>}
      messages={messages} pieces={pieces}
      title={album.count > 1 && owner ? `${owner.name}’s album` : isCreature ? 'Meet your creatures' : 'The reveal'}>
      {album.count > 1 && <p className="doodle-relay-chain-title" role="status">Album {album.index + 1} of {album.count}</p>}
    </RelayAlbumLayout>
  )
}

export default function OnlineDoodleRelayGame() {
  const game = useOnlineGame('doodle-relay')
  const audio = useRelayAudio(game.gamePhase === 'playing')
  const settings = game.gameState.settings ?? defaultRelaySettings
  const limits = onlineRelayModes[settings.mode]
  return (
    <OnlineRoundRoom game={game} gameType="doodle-relay" gameTitle="Doodle Relay" gameIcon="doodle-relay" canWatchResults showReplay={false}
      className="online-doodle-relay"
      inviteInRoster
      toolbarControls={<GameAudioControls preferences={audio.preferences} toggle={audio.toggle} />}
      minPlayers={limits.minPlayers} maxStartPlayers={limits.maxPlayers}
      lobbySettings={<RelayLobbySettings game={game} settings={settings} play={audio.play} />}
    >
      {game.gamePhase === 'playing' && <RelayRound game={game} play={audio.play} />}
      {game.gamePhase === 'results' && game.gameState.album && <RelayAlbum game={game} play={audio.play} />}
    </OnlineRoundRoom>
  )
}
