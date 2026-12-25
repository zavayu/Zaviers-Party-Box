import { useEffect, useRef, useState } from 'react'
import GameSetup from '../components/GameSetup'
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
  useEffect(() => {
    phaseHeading.current?.focus()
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

  if (gamePhase === 'setup') {
    return (
      <GameSetup
        icon="imposter"
        title="Imposter"
        description={<>Everyone knows the secret word.<br />Almost everyone.</>}
        headingRef={phaseHeading}
        onBack={onBack}
        rules={<>
          <li>Pass the phone so each player can see their role in private.</li>
          <li>Take turns giving one-word clues or asking questions, depending on the clue style.</li>
          <li>Vote on who didn’t know the word, then reveal the Imposters.</li>
        </>}
        action={<button type="submit" form="imposter-setup" className="imposter-action">Start Round</button>}
      >
        <form id="imposter-setup" className="game-panel imposter-setup-settings game-setup-rows" onSubmit={event => { event.preventDefault(); startRound() }}>
          <SetupCounter label="Players" value={playerCount} min={3} onChange={count => {
            setPlayerCount(count)
            setImposterCount(value => Math.min(value, count - 1))
          }} />
          <PlayerNameSettings count={playerCount} profiles={profiles} onNameChange={setPlayerName} onIconChange={cyclePlayerIcon} />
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
        </form>
      </GameSetup>
    )
  }

  const isHandoff = gamePhase === 'handoff'
  const isPrivatePhase = isHandoff || gamePhase === 'playerReveal'

  return (
    <div className={`game-screen imposter-screen imposter-table with-table-backdrop ${isPrivatePhase ? 'imposter-peek-screen' : ''}`}>
      <TableBackdrop />
      <div className="max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setGamePhase('setup')} className="page-back">← Setup</button>
          <span className="imposter-brand">Imposter</span>
        </div>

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

        {gamePhase === 'results' && (
          <ImposterActionBar>
            <button type="button" className="imposter-secondary imposter-result-settings" onClick={() => setGamePhase('setup')}>Change category</button>
            <button type="button" className="imposter-action" onClick={startRound}>Play Again</button>
          </ImposterActionBar>
        )}
      </div>
    </div>
  )
}

export default ImposterGame
