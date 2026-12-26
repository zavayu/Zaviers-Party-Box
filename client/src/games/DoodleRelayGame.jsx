import { useEffect, useRef, useState } from 'react'
import GameSetup from '../components/GameSetup'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import { PlayerNameSettings, SetupCounter } from '../components/ImposterSetupDeck'
import TableBackdrop from '../components/TableBackdrop'
import { drawDoodleRelayPrompt } from '../game-data/doodleRelayPrompts'
import usePlayerProfiles from '../hooks/usePlayerProfiles'
import DrawingTurn from './doodle-relay/DrawingTurn'
import { guardDrawingEdges } from './doodle-relay/drawingEdgeGuard'
import RelayOptions from './doodle-relay/RelayOptions'
import { createRelayRound, duoPlayerCount, duoRoundCount, finishRelayTurn, getRelayTurn } from './doodle-relay/relayRound'
import './doodle-relay/doodle-relay.css'

const minPlayers = 2
const maxPlayers = 10
const drawingTimeOptions = [30, 45, 60, 90, 120, 180]
const turnLabels = {
  prompt: { title: 'Choose a starting prompt', action: 'Choose prompt' },
  drawing: { title: 'Draw this', action: 'Show prompt', role: 'Draw' },
  guess: { title: 'Guess this drawing', action: 'Show drawing', role: 'Guess' },
}
const modeRules = {
  classic: [
    'The first player sees a secret prompt and draws it with their finger.',
    'After everyone takes one turn, reveal the whole chain together.',
  ],
  everyone: [
    'Everyone privately writes or generates a starting prompt. On each pass around the table, everyone draws or everyone guesses.',
    'Quick gives everyone one draw and one guess. Full Table lets everyone add to every other chain before the reveal.',
  ],
  duo: [
    `Play ${duoRoundCount} rounds with a fresh secret prompt each time. One player draws and the other guesses, then swap roles.`,
    'After the final guess, reveal all the prompts, drawings, and guesses together.',
  ],
}

function StarterPromptTurn({ usedPrompts, onSubmit }) {
  const [prompt, setPrompt] = useState('')

  function submitPrompt(event) {
    event.preventDefault()
    if (prompt.trim()) onSubmit(prompt.trim())
  }

  return (
    <form className="doodle-relay-turn" onSubmit={submitPrompt}>
      <label className="doodle-relay-guess">
        Your starting prompt
        <input
          type="text"
          value={prompt}
          autoComplete="off"
          maxLength={100}
          onChange={event => setPrompt(event.target.value)}
        />
      </label>
      <div className="doodle-relay-actions doodle-relay-prompt-actions">
        <button
          type="button"
          className="doodle-relay-secondary"
          onClick={() => setPrompt(drawDoodleRelayPrompt([...usedPrompts, prompt]))}
        >
          Generate prompt
        </button>
        <button type="submit" className="imposter-action" disabled={!prompt.trim()}>Hide &amp; pass phone</button>
      </div>
    </form>
  )
}

function DrawingPreview({ drawing, label }) {
  return (
    <div className="doodle-relay-paper">
      {drawing ? <img src={drawing} alt={label} /> : (
        <p className="doodle-relay-empty">No drawing was made.</p>
      )}
    </div>
  )
}

function GuessingTurn({ drawing, actionLabel, onSubmit }) {
  const [guess, setGuess] = useState('')

  function submitGuess(event) {
    event.preventDefault()
    if (guess.trim()) onSubmit(guess.trim())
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
            onChange={event => setGuess(event.target.value)}
          />
        </label>
        <button type="submit" className="imposter-action" disabled={!guess.trim()}>
          {actionLabel}
        </button>
      </div>
    </form>
  )
}

function RelayChain({ chain, players, isDuo = false }) {
  const EntryTitle = isDuo ? 'h3' : 'h2'
  return (
    <ol className="doodle-relay-chain" role="list">
      <li>
        <EntryTitle>Starting prompt</EntryTitle>
        <p>{chain.prompt}</p>
      </li>
      {chain.entries.map(({ kind, value, playerIndex }) => {
        const player = players[playerIndex]
        return (
          <li key={playerIndex}>
            <EntryTitle>{player.name} {kind === 'drawing' ? 'drew' : 'guessed'}</EntryTitle>
            {kind === 'drawing' ? (
              <DrawingPreview drawing={value} label={`Drawing by ${player.name}`} />
            ) : <p>{value}</p>}
          </li>
        )
      })}
    </ol>
  )
}

function RelayResults({ round, headingRef, onReplay }) {
  const [chainIndex, setChainIndex] = useState(0)
  const isDuo = round.mode === 'duo'
  const chain = round.chains[chainIndex]
  const everyoneStarts = round.mode === 'everyone'
  const hasNext = everyoneStarts && chainIndex + 1 < round.chains.length

  function showChain(index) {
    setChainIndex(index)
    headingRef.current?.focus()
  }

  return (
    <section className="game-panel doodle-relay-pane">
      <h1 ref={headingRef} tabIndex={-1}>
        {isDuo ? 'All four rounds' : everyoneStarts ? 'Everyone’s chains' : 'The full chain'}
      </h1>
      {everyoneStarts && (
        <p className="doodle-relay-chain-title" role="status">
          {round.players[chainIndex].name}’s chain · {chainIndex + 1} of {round.chains.length}
        </p>
      )}
      {isDuo ? round.chains.map((miniRound, index) => (
        <section key={miniRound.prompt}>
          <h2 className="doodle-relay-chain-title">Round {index + 1}</h2>
          <RelayChain chain={miniRound} players={round.players} isDuo />
        </section>
      )) : <RelayChain chain={chain} players={round.players} />}
      <div className="doodle-relay-actions doodle-relay-result-actions">
        {chainIndex > 0 && (
          <button type="button" className="doodle-relay-secondary" onClick={() => showChain(chainIndex - 1)}>
            Previous chain
          </button>
        )}
        {hasNext ? (
          <button type="button" className="imposter-action" onClick={() => showChain(chainIndex + 1)}>Next chain</button>
        ) : <button type="button" className="imposter-action" onClick={onReplay}>Play again</button>}
      </div>
    </section>
  )
}

export default function DoodleRelayGame({ onBack }) {
  const [playerCount, setPlayerCount] = useState(minPlayers)
  const [mode, setMode] = useState('classic')
  const [length, setLength] = useState('quick')
  const [relaySeconds, setRelaySeconds] = useState(90)
  const [duoSeconds, setDuoSeconds] = useState(45)
  const { profiles, setPlayerName, cyclePlayerIcon, playersForRound } = usePlayerProfiles()
  const [round, setRound] = useState(null)
  const heading = useRef(null)
  const screen = useRef(null)
  const view = round?.view ?? 'setup'
  const step = round?.step ?? 0
  const turn = round ? getRelayTurn(round) : null
  const isDrawingTurn = view === 'turn' && turn?.kind === 'drawing'
  const isDuo = mode === 'duo'
  const activePlayerCount = isDuo ? duoPlayerCount : playerCount
  const drawingSeconds = isDuo ? duoSeconds : relaySeconds
  const setDrawingSeconds = isDuo ? setDuoSeconds : setRelaySeconds

  useEffect(() => {
    heading.current?.focus()
  }, [view, step])

  useEffect(() => {
    if (isDrawingTurn) return guardDrawingEdges(screen.current)
  }, [isDrawingTurn])

  function startRound() {
    setRound(createRelayRound(playersForRound(activePlayerCount), mode, length, round?.chains.map(({ prompt }) => prompt)))
  }

  if (!round) {
    return (
      <GameSetup
        icon="doodle-relay"
        title="Doodle Relay"
        description="Draw it, guess it, then see how the prompt changed."
        headingRef={heading}
        onBack={onBack}
        rules={<>
          <li>{modeRules[mode][0]}</li>
          <li>Each drawing turn lasts {drawingSeconds} seconds. At time up, the game saves and hides the drawing.</li>
          <li>{isDuo
            ? 'Pass the phone after drawing. The next player sees only the drawing and locks in a guess.'
            : 'Pass the phone. Each player sees only the previous turn. Guess the drawing or draw the guess.'}</li>
          <li>{modeRules[mode][1]}</li>
        </>}
        action={<button type="button" className="imposter-action" onClick={startRound}>Start relay</button>}
      >
        <div className="game-panel doodle-relay-pane imposter-setup-settings">
          <RelayOptions mode={mode} length={length} playerCount={playerCount} onModeChange={setMode} onLengthChange={setLength} />
          <label className="doodle-relay-time-setting">
            Drawing time
            <select value={drawingSeconds} onChange={event => setDrawingSeconds(Number(event.target.value))}>
              {drawingTimeOptions.map(seconds => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
            </select>
          </label>
          <div className="imposter-setup-settings game-setup-rows">
            {isDuo ? (
              <div className="imposter-setup-counter"><span>Players</span><span>{duoPlayerCount}</span></div>
            ) : <SetupCounter label="Players" min={minPlayers} max={maxPlayers} value={playerCount} onChange={setPlayerCount} />}
            <PlayerNameSettings count={activePlayerCount} profiles={profiles} onNameChange={setPlayerName} onIconChange={cyclePlayerIcon} />
          </div>
        </div>
      </GameSetup>
    )
  }

  const player = round.players[turn?.playerIndex]
  const labels = turnLabels[turn?.kind]
  const chain = round.chains[turn?.chainIndex]
  const previousEntry = chain?.entries.at(-1)
  const everyoneStarts = round.mode === 'everyone'
  const lastTurn = !getRelayTurn({ ...round, step: step + 1 })
  const actionLabel = isDuo && turn?.kind === 'guess' ? 'Lock in guess' : lastTurn ? 'Finish turn' : 'Hide & pass phone'
  const samePlayerStartsNextRound = isDuo && step > 0 && turn?.kind === 'drawing'

  function revealTurn() {
    const drawingEndsAt = turn.kind === 'drawing' ? Date.now() + drawingSeconds * 1000 : null
    setRound({ ...round, view: 'turn', drawingEndsAt })
  }

  function submitTurn(value) {
    setRound(current => current === round ? finishRelayTurn(current, value) : current)
  }

  return (
    <main
      ref={screen}
      className="game-screen game-screen-stack with-table-backdrop doodle-relay-screen"
      data-drawing={isDrawingTurn ? 'true' : undefined}
      data-guessing={view === 'turn' && turn?.kind === 'guess' ? 'true' : undefined}
      onContextMenu={isDrawingTurn ? event => event.preventDefault() : undefined}
    >
      <TableBackdrop />
      <div className="game-toolbar">
        <button type="button" className="page-back" onClick={() => setRound(null)}>← Setup</button>
        <span className="imposter-brand">Doodle Relay</span>
      </div>
      {view === 'handoff' && (
        <section className="imposter-peek doodle-relay-handoff" aria-labelledby="doodle-relay-handoff-title">
          <h1 id="doodle-relay-handoff-title" ref={heading} tabIndex={-1}>
            {samePlayerStartsNextRound ? 'Next round' : 'Pass the phone'}
          </h1>
          <div className="imposter-table-board imposter-handoff">
            <p className="doodle-relay-player">
              <ImposterPlayerIcon icon={player.icon} />
              <span>{player.name}</span>
            </p>
            {!samePlayerStartsNextRound && <svg className="doodle-relay-pass-icon" viewBox="0 0 96 76" fill="none" aria-hidden="true">
              <rect x="23" y="5" width="39" height="66" rx="8" fill="var(--deck-blue)" />
              <rect x="28" y="12" width="29" height="48" rx="3" fill="#fffaf0" />
              <path d="m33 43 7-13 5 11 7-13" stroke="var(--card-red)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="42.5" cy="65.5" r="2" fill="var(--card-paper)" />
              <path d="M7 32h9m-5 11h5m52-5h20m-7-7 7 7-7 7" stroke="var(--deck-blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>}
            {turn.kind === 'prompt' && <p>Starting prompt {step + 1} of {round.players.length}</p>}
            {turn.pass && <p>Pass {turn.pass} of {round.passCount} · {labels.role}</p>}
            {isDuo && <p>Round {turn.chainIndex + 1} of {duoRoundCount} · {labels.role}</p>}
            {round.mode === 'classic' && <p>Turn {step + 1} of {round.players.length} · {labels.role}</p>}
            <button type="button" className="imposter-action imposter-peek-action" onClick={revealTurn}>
              {labels.action}
            </button>
          </div>
        </section>
      )}
      {view === 'turn' && (
        <section className="game-panel doodle-relay-pane doodle-relay-play">
          <h1 className={isDrawingTurn ? 'doodle-relay-drawing-title' : undefined} ref={heading} tabIndex={-1}>
            {labels.title}
          </h1>
          {turn.kind === 'prompt' && (
            <StarterPromptTurn usedPrompts={round.chains.map(({ prompt }) => prompt)} onSubmit={submitTurn} />
          )}
          {turn.kind === 'drawing' && (
            <DrawingTurn
              prompt={'"' + (previousEntry?.value ?? chain.prompt) + '"'}
              endsAt={round.drawingEndsAt}
              duration={drawingSeconds}
              actionLabel={actionLabel}
              onSubmit={submitTurn}
            />
          )}
          {turn.kind === 'guess' && (
            <GuessingTurn
              drawing={previousEntry.value}
              actionLabel={actionLabel}
              onSubmit={submitTurn}
            />
          )}
        </section>
      )}
      {view === 'ready' && (
        <section className="game-panel doodle-relay-pane doodle-relay-ready">
          <h1 ref={heading} tabIndex={-1}>Everyone look</h1>
          <p>{isDuo ? 'See the prompt, drawing, and guess from every round.' : everyoneStarts
            ? 'See where everyone’s prompts ended up.'
            : 'See where the original prompt ended up.'}</p>
          <button type="button" className="imposter-action" onClick={() => setRound({ ...round, view: 'results' })}>
            {isDuo ? 'Reveal all rounds' : everyoneStarts ? 'Reveal the chains' : 'Reveal the chain'}
          </button>
        </section>
      )}
      {view === 'results' && <RelayResults round={round} headingRef={heading} onReplay={startRound} />}
    </main>
  )
}
