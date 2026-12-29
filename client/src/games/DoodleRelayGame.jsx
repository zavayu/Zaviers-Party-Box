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
import { relayModes } from './doodle-relay/relayModes'
import { createRelayRound, creatureParts, duoRoundCount, finishRelayTurn, getRelayDrawingSeconds, getRelayTurn } from './doodle-relay/relayRound'
import './doodle-relay/doodle-relay.css'

const minPlayers = 2
const maxPlayers = 10
const drawingTimeOptions = [30, 45, 60, 90, 120, 180]
const icebreakerQuestions = [
  'What would your dream treehouse look like?',
  'What would you bring to a picnic on the moon?',
  'What’s your least useful superpower?',
  'What would your pet do on a day off?',
  'What snack would you serve at a monster party?',
  'What would you add to a very boring museum?',
]
const turnLabels = {
  prompt: { title: 'Choose a starting prompt', action: 'Choose prompt' },
  drawing: { title: 'Draw this', action: 'Show prompt', role: 'Draw' },
  redraw: { title: 'Memorize this drawing', action: 'Peek at drawing', role: 'Redraw' },
  guess: { title: 'Guess this drawing', action: 'Show drawing', role: 'Guess' },
}
function StarterPromptTurn({ usedPrompts, isQuestion, onSubmit }) {
  const [prompt, setPrompt] = useState('')

  function randomPrompt() {
    if (!isQuestion) return drawDoodleRelayPrompt([...usedPrompts, prompt])
    const choices = icebreakerQuestions.filter(question => question !== prompt)
    return choices[Math.floor(Math.random() * choices.length)]
  }

  function submitPrompt(event) {
    event.preventDefault()
    if (prompt.trim()) onSubmit(prompt.trim())
  }

  return (
    <form className="doodle-relay-turn" onSubmit={submitPrompt}>
      <label className="doodle-relay-guess">
        {isQuestion ? 'Your question' : 'Your starting prompt'}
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
          onClick={() => setPrompt(randomPrompt())}
        >
          {isQuestion ? 'Suggest a question' : 'Generate prompt'}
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

function RelayChain({ chain, players, isDuo = false, mode }) {
  const EntryTitle = isDuo ? 'h3' : 'h2'
  const isIcebreaker = mode === 'icebreaker'
  const isSandwich = mode === 'sandwich'
  return (
    <ol className={`doodle-relay-chain${isIcebreaker ? ' doodle-relay-answer-gallery' : ''}`} role="list">
      {chain.prompt && !isSandwich && (
        <li className="doodle-relay-chain-prompt">
          <EntryTitle>{isIcebreaker ? 'The question' : 'Starting prompt'}</EntryTitle>
          <p>{chain.prompt}</p>
        </li>
      )}
      {(isSandwich ? chain.entries.slice(0, -1) : chain.entries).map(({ kind, value, playerIndex }) => {
        const player = players[playerIndex]
        const credit = kind === 'guess' ? 'guessed' : kind === 'redraw' ? 'redrew' : 'drew'
        return (
          <li key={playerIndex}>
            <EntryTitle>{player.name} {credit}</EntryTitle>
            {kind === 'guess' ? <p>{value}</p> : (
              <DrawingPreview drawing={value} label={`Drawing by ${player.name}`} />
            )}
          </li>
        )
      })}
    </ol>
  )
}

function CreatureReveal({ chain, players }) {
  return (
    <figure className="doodle-relay-creature">
      <div className="doodle-relay-paper doodle-relay-creature-art">
        {chain.entries.map(({ value, playerIndex }, index) => {
          const part = creatureParts[index]
          return value
            ? <img key={part} src={value} alt={`Creature’s ${part.toLowerCase()} by ${players[playerIndex].name}`} />
            : <div key={part} role="img" aria-label={`No ${part.toLowerCase()} drawing`} />
        })}
      </div>
      <figcaption>
        {chain.entries.map(({ playerIndex }, index) => (
          <p key={playerIndex}>{creatureParts[index]} · {players[playerIndex].name}</p>
        ))}
      </figcaption>
    </figure>
  )
}

function RelayResults({ round, headingRef, onReplay }) {
  const [chainIndex, setChainIndex] = useState(0)
  const isDuo = round.mode === 'duo'
  const chain = round.chains[chainIndex]
  const everyoneStarts = round.mode === 'everyone'
  const isCreature = round.mode === 'exquisite'
  const isSandwich = round.mode === 'sandwich'
  const resultTitle = {
    duo: 'All four rounds',
    everyone: 'Everyone’s chains',
    knockoff: 'From first doodle to last',
    icebreaker: 'Everyone’s answers',
    exquisite: 'Meet your creature',
    sandwich: 'The prompt and the guess',
  }[round.mode] ?? 'The full chain'
  const hasNext = everyoneStarts && chainIndex + 1 < round.chains.length

  function showChain(index) {
    setChainIndex(index)
    headingRef.current?.focus()
  }

  return (
    <section className="game-panel doodle-relay-pane">
      <h1 ref={headingRef} tabIndex={-1}>
        {resultTitle}
      </h1>
      {everyoneStarts && (
        <p className="doodle-relay-chain-title" role="status">
          {round.players[chainIndex].name}’s chain · {chainIndex + 1} of {round.chains.length}
        </p>
      )}
      {isSandwich && (
        <dl className="doodle-relay-sandwich-reveal">
          <div><dt>Starting prompt</dt><dd>{chain.prompt}</dd></div>
          <div><dt>Final guess</dt><dd>{chain.entries.at(-1).value}</dd></div>
        </dl>
      )}
      {isCreature && <CreatureReveal chain={chain} players={round.players} />}
      {isDuo && round.chains.map((miniRound, index) => (
        <section key={miniRound.prompt}>
          <h2 className="doodle-relay-chain-title">Round {index + 1}</h2>
          <RelayChain chain={miniRound} players={round.players} isDuo />
        </section>
      ))}
      {!isCreature && !isDuo && <RelayChain chain={chain} players={round.players} mode={round.mode} />}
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
  const isDrawingTurn = view === 'turn' && (turn?.kind === 'drawing' || turn?.kind === 'redraw')
  const selectedMode = relayModes[mode]
  const isDuo = mode === 'duo'
  const isIcebreaker = mode === 'icebreaker'
  const isKnockoff = mode === 'knockoff'
  const isCreature = mode === 'exquisite'
  const minimum = selectedMode.minPlayers ?? minPlayers
  const activePlayerCount = selectedMode.fixedPlayers ?? Math.max(minimum, playerCount)
  const drawingSeconds = isDuo ? duoSeconds : relaySeconds
  const turnDrawingSeconds = getRelayDrawingSeconds(round, drawingSeconds)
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
        description="Draw, pass the phone, and see what comes back."
        headingRef={heading}
        onBack={onBack}
        rules={<>
          <li>{selectedMode.description}</li>
          <li>Pass the phone when your turn is done. Only the next player should open their turn.</li>
          <li>{isKnockoff
            ? `The first doodle gets ${drawingSeconds} seconds. Later turns get less time, with a 10-second minimum.`
            : `You have ${drawingSeconds} seconds to draw. At time up, the game saves and hides the drawing.`}</li>
          {mode === 'everyone' && <li>Quick gives everyone one draw and one guess. Full Table gives everyone a turn on every other chain.</li>}
          {selectedMode.details && <li>{selectedMode.details}</li>}
        </>}
        action={<button type="button" className="imposter-action" onClick={startRound}>Start relay</button>}
      >
        <div className="game-panel doodle-relay-pane imposter-setup-settings">
          <RelayOptions mode={mode} length={length} playerCount={activePlayerCount} onModeChange={setMode} onLengthChange={setLength}>
            <label className="doodle-relay-time-setting">
              {isKnockoff ? 'Time for first doodle' : 'Drawing time'}
              <select value={drawingSeconds} onChange={event => setDrawingSeconds(Number(event.target.value))}>
                {drawingTimeOptions.map(seconds => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
              </select>
            </label>
            <div className="imposter-setup-settings game-setup-rows">
              {selectedMode.fixedPlayers ? (
                <div className="imposter-setup-counter"><span>Players</span><span>{activePlayerCount}</span></div>
              ) : <SetupCounter label="Players" min={minimum} max={maxPlayers} value={activePlayerCount} onChange={setPlayerCount} />}
              <PlayerNameSettings count={activePlayerCount} profiles={profiles} onNameChange={setPlayerName} onIconChange={cyclePlayerIcon} />
            </div>
          </RelayOptions>
        </div>
      </GameSetup>
    )
  }

  const player = round.players[turn?.playerIndex]
  const chain = round.chains[turn?.chainIndex]
  const previousEntry = chain?.entries.at(-1)
  let labels = turnLabels[turn?.kind]
  let drawingPrompt = chain?.prompt ? `“${previousEntry?.value ?? chain.prompt}”` : ''
  if (turn?.part) {
    labels = { title: `Draw the ${turn.part.toLowerCase()}`, action: 'Start drawing', role: turn.part }
    drawingPrompt = step === round.players.length - 1
      ? 'Draw the feet. Start at the edge above.'
      : step === 0 ? 'Draw the head down to the bottom edge.' : 'Draw the body from the top edge to the bottom edge.'
  } else if (isKnockoff && turn?.kind === 'drawing') {
    labels = { title: 'Make the first doodle', action: 'Start doodling', role: 'Doodle' }
    drawingPrompt = 'Draw anything for the next player to copy.'
  } else if (isIcebreaker && turn?.kind === 'prompt') {
    labels = { title: 'Ask the table a question', action: 'Choose a question', role: 'Ask' }
  } else if (isIcebreaker && turn?.kind === 'drawing') {
    labels = { title: 'Draw your answer', action: 'Show question', role: 'Answer' }
    drawingPrompt = `“${chain.prompt}”`
  }
  if (turn?.kind === 'redraw') drawingPrompt = 'Redraw the previous doodle from memory.'
  const everyoneStarts = round.mode === 'everyone'
  const lastTurn = !getRelayTurn({ ...round, step: step + 1 })
  const actionLabel = isDuo && turn?.kind === 'guess' ? 'Lock in guess' : lastTurn ? 'Finish turn' : 'Hide & pass phone'
  const samePlayerStartsNextRound = isDuo && step > 0 && turn?.kind === 'drawing'
  const tableTurnCount = round.players.length + Number(isIcebreaker)
  const revealText = {
    duo: 'See the prompt, drawing, and guess from every round.',
    everyone: 'See where everyone’s prompts ended up.',
    knockoff: 'See how the first doodle changed with each redraw.',
    icebreaker: 'See everyone’s answer to the same question.',
    exquisite: 'See the three pieces come together.',
    sandwich: 'Compare the starting prompt and the final guess.',
  }[mode] ?? 'See where the original prompt ended up.'

  function openTurn() {
    if (turn.kind === 'redraw') {
      setRound({ ...round, view: 'preview' })
      return
    }
    beginTurn()
  }

  function beginTurn() {
    const timed = turn.kind === 'drawing' || turn.kind === 'redraw'
    setRound({ ...round, view: 'turn', drawingEndsAt: timed ? Date.now() + turnDrawingSeconds * 1000 : null })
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
            {everyoneStarts && turn.kind === 'prompt' && <p>Starting prompt {step + 1} of {round.players.length}</p>}
            {turn.pass && <p>Pass {turn.pass} of {round.passCount} · {labels.role}</p>}
            {isDuo && <p>Round {turn.chainIndex + 1} of {duoRoundCount} · {labels.role}</p>}
            {!everyoneStarts && !isDuo && (
              <p>Turn {step + 1} of {tableTurnCount}{labels.role && ` · ${labels.role}`}</p>
            )}
            <button type="button" className="imposter-action imposter-peek-action" onClick={openTurn}>
              {labels.action}
            </button>
          </div>
        </section>
      )}
      {view === 'preview' && (
        <section className="game-panel doodle-relay-pane doodle-relay-play doodle-relay-memory">
          <h1 ref={heading} tabIndex={-1}>{labels.title}</h1>
          <DrawingPreview drawing={previousEntry.value} label="Drawing to memorize" />
          <p>Once you hide it, you’ll have {turnDrawingSeconds} seconds to redraw it.</p>
          <button type="button" className="imposter-action" onClick={beginTurn}>Hide &amp; draw</button>
        </section>
      )}
      {view === 'turn' && (
        <section className="game-panel doodle-relay-pane doodle-relay-play">
          <h1 className={isDrawingTurn ? 'doodle-relay-drawing-title' : undefined} ref={heading} tabIndex={-1}>
            {turn.kind === 'redraw' ? 'Redraw from memory' : labels.title}
          </h1>
          {turn.kind === 'prompt' && (
            <StarterPromptTurn isQuestion={isIcebreaker} usedPrompts={round.chains.map(({ prompt }) => prompt)} onSubmit={submitTurn} />
          )}
          {isDrawingTurn && (
            <DrawingTurn
              prompt={drawingPrompt}
              part={turn.part}
              seam={turn.part ? previousEntry?.value : undefined}
              endsAt={round.drawingEndsAt}
              duration={turnDrawingSeconds}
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
          <p>{revealText}</p>
          <button type="button" className="imposter-action" onClick={() => setRound({ ...round, view: 'results' })}>
            {isDuo ? 'Reveal all rounds' : everyoneStarts ? 'Reveal the chains'
              : isCreature ? 'Reveal the creature' : isIcebreaker ? 'Reveal the answers' : 'Reveal the chain'}
          </button>
        </section>
      )}
      {view === 'results' && <RelayResults round={round} headingRef={heading} onReplay={startRound} />}
    </main>
  )
}
