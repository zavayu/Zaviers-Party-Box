import { useEffect, useRef, useState } from 'react'
import ImposterActionBar from '../components/ImposterActionBar'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import ImposterResults from '../components/ImposterResults'
import ImposterRoleCard, { ImposterCardBack } from '../components/ImposterRoleCard'
import { CategoryDeck, PlayerNameSettings, SetupCounter } from '../components/ImposterSetupDeck'
import ImposterTableRound from '../components/ImposterTableRound'
import TableBackdrop from '../components/TableBackdrop'
import { drawImposterWord, imposterCategories } from '../game-data/imposterCatalog'
import { readImposterHistory, saveImposterHistory } from '../game-data/imposterHistory'
import usePlayerProfiles from '../hooks/usePlayerProfiles'

function shuffle(items) {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1))
    const item = shuffled[index]
    shuffled[index] = shuffled[other]
    shuffled[other] = item
  }
  return shuffled
}

function ImposterGame({ onBack }) {
  const [gamePhase, setGamePhase] = useState('setup')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [playerCount, setPlayerCount] = useState(3)
  const { profiles, setPlayerName, cyclePlayerIcon, playersForRound } = usePlayerProfiles()
  const [imposterCount, setImposterCount] = useState(1)
  const [clueStyle, setClueStyle] = useState('one-word')
  const [wordHints, setWordHints] = useState(true)
  const [drawHistory, setDrawHistory] = useState(readImposterHistory)
  const [round, setRound] = useState(null)
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0)
  const [hasSeenCard, setHasSeenCard] = useState(false)
  const [isPassing, setIsPassing] = useState(false)
  const phaseHeading = useRef(null)
  const rulesDialog = useRef(null)

  useEffect(() => {
    if (gamePhase !== 'setup') phaseHeading.current?.focus()
  }, [gamePhase, currentPlayerIndex])

  const startRound = () => {
    const { category, secretWord, hint, history } = drawImposterWord(selectedCategory, drawHistory)
    const playerIndices = Array.from({ length: playerCount }, (_, index) => index)
    const players = playersForRound(playerCount)

    setDrawHistory(history)
    saveImposterHistory(history)
    setRound({
      category, secretWord,
      wordHint: wordHints ? hint : undefined,
      imposterIndices: shuffle(playerIndices).slice(0, imposterCount),
      firstSpeakerIndex: shuffle(playerIndices)[0],
      clueStyle,
      players,
    })
    setCurrentPlayerIndex(0)
    setHasSeenCard(false)
    setIsPassing(false)
    setGamePhase('playerReveal')
  }

  const finishCardExit = () => {
    setIsPassing(false)
    setHasSeenCard(false)
    if (currentPlayerIndex + 1 === playerCount) setGamePhase('table')
    else {
      setCurrentPlayerIndex(currentPlayerIndex + 1)
      setGamePhase('handoff')
    }
  }

  const { category, secretWord, imposterIndices, firstSpeakerIndex, clueStyle: roundClueStyle, players } = round ?? {}
  const playerLabel = `Player ${currentPlayerIndex + 1}`
  const currentPlayer = players?.[currentPlayerIndex]
  const currentPlayerName = currentPlayer?.name ?? playerLabel
  const startDiscussionLabel = roundClueStyle === 'questions' ? 'Hide role & start questions' : 'Hide role & start clues'

  const action = {
    setup: { label: 'Start Round' },
    results: { label: 'Play Again', onClick: startRound },
  }[gamePhase]
  const isHandoff = gamePhase === 'handoff'
  const isPrivatePhase = isHandoff || gamePhase === 'playerReveal'

  return (
    <div className={`game-screen imposter-screen imposter-table with-table-backdrop ${isPrivatePhase ? 'imposter-peek-screen' : ''}`}>
      <TableBackdrop />
      <div className="max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <button onClick={gamePhase === 'setup' ? onBack : () => setGamePhase('setup')} className="page-back">
            ← {gamePhase === 'setup' ? 'Games' : 'Setup'}
          </button>
          {gamePhase !== 'setup' && <span className="imposter-brand">Imposter</span>}
        </div>

        {gamePhase === 'setup' && (
          <form id="imposter-setup" className="imposter-setup" onSubmit={event => { event.preventDefault(); startRound() }}>
            <header className="imposter-setup-intro">
              <svg className="imposter-setup-art" viewBox="0 0 112 91" width="112" height="91" aria-hidden="true">
                <g transform="rotate(-16 36 46)">
                  <rect x="15" y="15" width="45" height="65" rx="6" fill="var(--deck-blue)" stroke="var(--card-paper)" strokeWidth="2" />
                  <rect x="20" y="20" width="35" height="55" rx="3" fill="none" stroke="var(--card-paper)" />
                  <path d="m37 36 10 11-10 11-10-11z" fill="var(--card-red)" />
                  <text x="37" y="51" fill="var(--card-paper)" fontFamily="Georgia, serif" fontSize="12" fontWeight="bold" textAnchor="middle">?</text>
                </g>
                <g transform="rotate(13 71 44)">
                  <rect x="48" y="9" width="46" height="65" rx="6" fill="var(--card-paper)" />
                  <rect x="53" y="14" width="36" height="55" rx="3" fill="none" stroke="var(--card-red)" strokeWidth="1.5" />
                  <path d="m71 29 10 12-10 12-10-12z" fill="var(--card-red)" />
                </g>
              </svg>
              <h1>Imposter</h1>
              <p>Everyone knows the secret word.<br />Almost everyone.</p>
              <button
                type="button"
                className="imposter-rules-trigger"
                aria-haspopup="dialog"
                onClick={() => rulesDialog.current.showModal()}
              >
                How to play
              </button>
              <dialog ref={rulesDialog} className="imposter-rules-dialog" aria-labelledby="imposter-rules-title">
                <h2 id="imposter-rules-title">How to play</h2>
                <ol>
                  <li>Pass the phone so each player can see their role in private.</li>
                  <li>Take turns giving one-word clues or asking questions, depending on the clue style.</li>
                  <li>Vote on who didn’t know the word, then reveal the Imposters.</li>
                </ol>
                <button type="button" className="imposter-action" onClick={() => rulesDialog.current.close()}>Got it</button>
              </dialog>
            </header>
            <div className="game-panel imposter-setup-settings">
              <SetupCounter label="Players" value={playerCount} min={3} onChange={count => {
                setPlayerCount(count)
                setImposterCount(value => Math.min(value, count - 1))
              }} />
              <PlayerNameSettings
                count={playerCount}
                profiles={profiles}
                onNameChange={setPlayerName}
                onIconChange={cyclePlayerIcon}
              />
              <SetupCounter label="Imposters" value={imposterCount} min={1} max={playerCount - 1} onChange={setImposterCount} />
              <label className="imposter-clue-setting">
                <span>Clue style</span>
                <span className="imposter-clue-picker">
                  <select value={clueStyle} onChange={event => setClueStyle(event.target.value)}>
                    <option value="one-word">One word</option>
                    <option value="questions">Questions</option>
                  </select>
                </span>
              </label>
              <label className="imposter-hint-setting">
                <span>Imposter hints</span>
                <input type="checkbox" role="switch" checked={wordHints} onChange={event => setWordHints(event.target.checked)} />
              </label>
              <CategoryDeck categories={imposterCategories} value={selectedCategory} onChange={setSelectedCategory} />
            </div>
          </form>
        )}

        {gamePhase === 'playerReveal' && (
          <section className="imposter-peek imposter-role-peek" aria-labelledby="imposter-player">
            <h2 id="imposter-player" className="imposter-player-identity" ref={phaseHeading} tabIndex={-1}>
              <ImposterPlayerIcon icon={currentPlayer?.icon} />
              <span>{currentPlayerName}</span>
            </h2>
            <p>Keep the screen to yourself.</p>
            <ImposterRoleCard
              key={currentPlayerIndex}
              category={category}
              isImposter={imposterIndices.includes(currentPlayerIndex)}
              secretWord={secretWord}
              wordHint={round.wordHint}
              onReveal={() => setHasSeenCard(true)}
              handoff={isPassing ? 'exit' : currentPlayerIndex > 0 ? 'enter' : undefined}
              onCardExit={finishCardExit}
            />
            {hasSeenCard && (
              <button type="button" className="imposter-action imposter-role-action" disabled={isPassing} onClick={() => setIsPassing(true)}>
                {currentPlayerIndex + 1 === playerCount ? startDiscussionLabel : 'Hide role & pass phone'}
              </button>
            )}
          </section>
        )}

        {isHandoff && (
          <section className="imposter-peek" aria-labelledby="imposter-handoff">
            <h2 id="imposter-handoff" ref={phaseHeading} tabIndex={-1}>Pass the phone</h2>
            <div className="imposter-table-board imposter-handoff">
              <h3>{currentPlayerName}</h3>
              <div className="imposter-deck imposter-handoff-card" aria-hidden="true">
                <ImposterCardBack label="Role hidden" />
              </div>
              <p>Hand over the phone before continuing.</p>
              <button type="button" className="imposter-action imposter-peek-action" onClick={() => setGamePhase('playerReveal')}>
                I have the phone
              </button>
            </div>
          </section>
        )}

        {gamePhase === 'table' && (
          <ImposterTableRound
            category={category}
            firstSpeaker={players[firstSpeakerIndex]}
            clueStyle={roundClueStyle}
            headingRef={phaseHeading}
            onShowResults={() => setGamePhase('results')}
          />
        )}

        {gamePhase === 'results' && (
          <ImposterResults
            imposterIndices={imposterIndices}
            players={players}
            secretWord={secretWord}
            category={category}
            headingRef={phaseHeading}
          />
        )}

        {action && (
          <ImposterActionBar>
            {gamePhase === 'results' && (
              <button type="button" className="imposter-secondary imposter-result-settings" onClick={() => setGamePhase('setup')}>
                Change category
              </button>
            )}
            <button
              className="imposter-action"
              type={gamePhase === 'setup' ? 'submit' : 'button'}
              form={gamePhase === 'setup' ? 'imposter-setup' : undefined}
              onClick={action.onClick}
            >
              {action.label}
            </button>
          </ImposterActionBar>
        )}
      </div>
    </div>
  )
}

export default ImposterGame
