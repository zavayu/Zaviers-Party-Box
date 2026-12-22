import { useEffect, useRef, useState } from 'react'
import ImposterActionBar from '../components/ImposterActionBar'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import ImposterResults from '../components/ImposterResults'
import ImposterRoleCard from '../components/ImposterRoleCard'
import { CategoryDeck, PlayerNameSettings, SetupCounter } from '../components/ImposterSetupDeck'
import ImposterTableRound from '../components/ImposterTableRound'
import GAME_DATA from '../game-data/imposterData'
import { useImposterPageTheme } from '../hooks/useImposterPageTheme'

import { getHintedWords, getWordHint } from '../game-data/imposterHints'

const categories = Object.keys(GAME_DATA)
const playerIcons = ['🐯', '🐱', '🦊', '🐸', '🐼', '🐙', '🦉', '🐵']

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
  useImposterPageTheme()
  const [gamePhase, setGamePhase] = useState('setup')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [playerCount, setPlayerCount] = useState(3)
  const [profiles, setProfiles] = useState([])
  const [imposterCount, setImposterCount] = useState(1)
  const [wordHints, setWordHints] = useState(true)
  const [usedWords, setUsedWords] = useState(new Set())
  const [round, setRound] = useState(null)
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0)
  const [hasSeenCard, setHasSeenCard] = useState(false)
  const [isPassing, setIsPassing] = useState(false)
  const phaseHeading = useRef(null)

  useEffect(() => {
    if (gamePhase !== 'setup') phaseHeading.current?.focus()
  }, [gamePhase, currentPlayerIndex])

  const startRound = () => {
    const allowed = selectedCategory ? [selectedCategory] : categories
    const wordsFor = category => {
      const words = GAME_DATA[category].words
      return wordHints ? getHintedWords(category, words) : words
    }
    const unused = word => !usedWords.has(word.toLowerCase())
    const available = allowed.filter(category => wordsFor(category).some(unused))
    const category = shuffle(available.length ? available : allowed)[0]
    const words = wordsFor(category)
    const choices = words.filter(available.length ? unused : word => word !== round?.secretWord)
    const secretWord = shuffle(choices.length ? choices : words)[0]
    const playerIndices = Array.from({ length: playerCount }, (_, index) => index)
    const players = playerIndices.map(index => ({
      name: profiles[index]?.name?.trim() || `Player ${index + 1}`,
      icon: profiles[index]?.icon,
    }))

    const nextUsed = new Set(usedWords)
    if (!available.length) allowed.forEach(key => wordsFor(key).forEach(word => nextUsed.delete(word.toLowerCase())))
    nextUsed.add(secretWord.toLowerCase())
    setUsedWords(nextUsed)
    setRound({
      category, secretWord,
      wordHint: wordHints ? getWordHint(category, secretWord) : undefined,
      imposterIndices: shuffle(playerIndices).slice(0, imposterCount),
      clueOrder: shuffle(playerIndices),
      players,
    })
    setCurrentPlayerIndex(0)
    setHasSeenCard(false)
    setIsPassing(false)
    setGamePhase('playerReveal')
  }

  const handleNextPlayer = () => {
    setIsPassing(false)
    setHasSeenCard(false)
    if (currentPlayerIndex + 1 === playerCount) setGamePhase('table')
    else setCurrentPlayerIndex(currentPlayerIndex + 1)
  }

  const { category, secretWord, imposterIndices, clueOrder, players } = round ?? {}
  const playerLabel = `Player ${currentPlayerIndex + 1}`
  const currentPlayer = players?.[currentPlayerIndex]
  const currentPlayerName = currentPlayer?.name ?? playerLabel

  const updateProfile = (index, update) => {
    setProfiles(previous => {
      const next = [...previous]
      const profile = previous[index] ?? {}
      next[index] = { ...profile, ...update(profile) }
      return next
    })
  }

  const cycleIcon = index => {
    updateProfile(index, profile => {
      const first = index % playerIcons.length
      const current = playerIcons.indexOf(profile.icon)
      const next = current < 0 ? first : (current + 1) % playerIcons.length
      return { icon: current >= 0 && next === first ? undefined : playerIcons[next] }
    })
  }

  const action = {
    setup: { label: 'Start Round' },
    results: { label: 'Play Again', onClick: startRound },
  }[gamePhase]

  return (
    <div className={`game-screen imposter-screen imposter-table ${gamePhase === 'playerReveal' ? 'imposter-peek-screen' : ''}`}>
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
              <h1>Imposter</h1>
              <p>Everyone gets the same secret word - except the imposter. Can you spot them?</p>
            </header>
            <div className="game-panel imposter-setup-settings">
              <SetupCounter label="Players" value={playerCount} min={3} onChange={count => {
                setPlayerCount(count)
                setImposterCount(value => Math.min(value, count - 1))
              }} />
              <PlayerNameSettings
                count={playerCount}
                profiles={profiles}
                onNameChange={(index, name) => updateProfile(index, () => ({ name }))}
                onIconChange={cycleIcon}
              />
              <SetupCounter label="Imposters" value={imposterCount} min={1} max={playerCount - 1} onChange={setImposterCount} />
              <label className="imposter-hint-setting">
                <span>Imposter hints</span>
                <input type="checkbox" role="switch" checked={wordHints} onChange={event => setWordHints(event.target.checked)} />
              </label>
              <CategoryDeck categories={categories} value={selectedCategory} onChange={setSelectedCategory} />
            </div>
          </form>
        )}

        {gamePhase === 'playerReveal' && (
          <section className="imposter-peek" aria-labelledby="imposter-player">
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
              onCardExit={handleNextPlayer}
            />
            <button type="button" className="imposter-secondary" disabled={!hasSeenCard || isPassing} onClick={() => setIsPassing(true)}>
              {currentPlayerIndex + 1 === playerCount ? 'Hide & start clues' : 'Hide & pass phone'}
            </button>
          </section>
        )}

        {gamePhase === 'table' && (
          <ImposterTableRound
            clueOrder={clueOrder}
            players={players}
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
            onChangeCategory={() => setGamePhase('setup')}
          />
        )}

        {action && (
          <ImposterActionBar>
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
