import { useEffect, useId, useRef, useState } from 'react'
import ImposterActionBar from '../components/ImposterActionBar'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import { ImposterCardBack, ImposterPeekCard } from '../components/ImposterRoleCard'
import { PlayerNameSettings, SetupCounter } from '../components/ImposterSetupDeck'
import { drawOutlierQuestions } from '../game-data/outlierData'
import usePlayerProfiles from '../hooks/usePlayerProfiles'
import './outlier-game.css'

function Question({ label, question }) {
  return (
    <div className="outlier-question">
      <h3 className="imposter-card-label">{label}</h3>
      <p className="imposter-card-word">{question}</p>
    </div>
  )
}

function OutlierResults({ round, headingRef, onNewGame }) {
  const [revealed, setRevealed] = useState(false)
  const cardId = useId()
  const outlier = round.players[round.outlierIndex]

  return (
    <section className="imposter-peek imposter-results">
      <h2 ref={headingRef} tabIndex={-1}>Results</h2>
      <div className="imposter-result-flip" data-flipped={revealed}>
        <ImposterCardBack label="Flip to reveal" />
        <div id={cardId} className="imposter-deck-face" aria-hidden={!revealed}>
          {revealed && (
            <div className="imposter-card-content">
              <h3 className="imposter-card-label">The Outlier</h3>
              <p className="imposter-card-word imposter-player-identity">
                <ImposterPlayerIcon icon={outlier.icon} showPlaceholder />
                <span>{outlier.name}</span>
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          className="imposter-card-target"
          aria-label="Flip to reveal the outlier"
          aria-expanded={revealed}
          aria-controls={cardId}
          aria-disabled={revealed}
          onClick={() => setRevealed(true)}
        />
      </div>
      {revealed && (
        <div className="imposter-result-word">
          <Question label="The outlier’s question" question={round.questions.outlier} />
          <Question label="Everyone else’s question" question={round.questions.main} />
        </div>
      )}
      <p className="sr-only" role="status">{revealed && `${outlier.name} was the outlier.`}</p>
      <button type="button" className="imposter-secondary imposter-result-settings" onClick={onNewGame}>
        New Game
      </button>
    </section>
  )
}

function OutlierGame({ onBack }) {
  const [gamePhase, setGamePhase] = useState('setup')
  const [playerCount, setPlayerCount] = useState(3)
  const { profiles, setPlayerName, cyclePlayerIcon, playersForRound, resetProfiles } = usePlayerProfiles()
  const [round, setRound] = useState(null)
  const [answers, setAnswers] = useState([])
  const [answer, setAnswer] = useState('')
  const [explanationIndex, setExplanationIndex] = useState(0)
  const [isRevealed, setIsRevealed] = useState(false)
  const [isPassing, setIsPassing] = useState(false)
  const phaseHeading = useRef(null)
  const playerIndex = answers.length
  const currentPlayer = round?.players[playerIndex]
  const isLastPlayer = playerIndex + 1 === round?.players.length
  const isDiscussing = gamePhase === 'discussion'
  const speaker = round?.players[explanationIndex]
  const isLastExplanation = explanationIndex + 1 === round?.players.length

  useEffect(() => {
    phaseHeading.current?.focus()
  }, [gamePhase, playerIndex])

  const startRound = () => {
    setRound({
      questions: drawOutlierQuestions(round?.questions),
      outlierIndex: Math.floor(Math.random() * playerCount),
      players: playersForRound(playerCount),
    })
    setAnswers([])
    setAnswer('')
    setExplanationIndex(0)
    setIsRevealed(false)
    setIsPassing(false)
    setGamePhase('promptReveal')
  }

  const submitAnswer = event => {
    event.preventDefault()
    if (isRevealed && answer.trim() && !isPassing) setIsPassing(true)
  }

  const finishHandoff = () => {
    setAnswers(previous => [...previous, answer.trim()])
    setAnswer('')
    setIsRevealed(false)
    setIsPassing(false)
    if (isLastPlayer) setGamePhase('discussion')
  }

  const advanceTable = () => {
    if (gamePhase === 'voting') setGamePhase('results')
    else if (isLastExplanation) setGamePhase('voting')
    else setExplanationIndex(index => index + 1)
  }

  const actionLabel = {
    setup: 'Start Round',
    discussion: isLastExplanation ? 'Start Vote' : 'Next Player',
    voting: 'Go to Results',
    results: 'Play Again',
  }[gamePhase]

  return (
    <div className={`game-screen imposter-screen imposter-table outlier-screen ${gamePhase === 'promptReveal' ? 'imposter-peek-screen' : ''}`}>
      <div className="max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          {gamePhase === 'setup' ? (
            onBack && <button type="button" className="page-back" onClick={onBack}>← Games</button>
          ) : (
            <>
              <button type="button" className="page-back" onClick={() => setGamePhase('setup')}>← Setup</button>
              <span className="imposter-brand">Wrong Answer</span>
            </>
          )}
        </div>

        {gamePhase === 'setup' && (
          <section className="imposter-setup">
            <header className="imposter-setup-intro">
              <h1 ref={phaseHeading} tabIndex={-1}>Wrong Answer</h1>
              <p>One player gets a different question. Can you spot them?</p>
            </header>
            <div className="game-panel imposter-setup-settings">
              <SetupCounter label="Players" min={3} value={playerCount} onChange={setPlayerCount} />
              <PlayerNameSettings
                count={playerCount}
                profiles={profiles}
                onNameChange={setPlayerName}
                onIconChange={cyclePlayerIcon}
              />
              <details className="imposter-setup-drawer">
                <summary>How to play</summary>
                <ol className="outlier-rules">
                  <li>Pass the phone around so each player can privately answer their question.</li>
                  <li>Reveal the shared question and take turns explaining how your answer fits it.</li>
                  <li>Vote together on who got a different question.</li>
                </ol>
              </details>
            </div>
          </section>
        )}

        {gamePhase === 'promptReveal' && (
          <section className="imposter-peek outlier-peek" aria-labelledby="outlier-player">
            <h2 id="outlier-player" className="imposter-player-identity" ref={phaseHeading} tabIndex={-1}>
              <ImposterPlayerIcon icon={currentPlayer.icon} showPlaceholder />
              <span>{currentPlayer.name}</span>
            </h2>
            <p>Keep the screen to yourself.</p>
            <ImposterPeekCard
              key={playerIndex}
              label="Wrong Answer"
              onOpenChange={setIsRevealed}
              handoff={isPassing ? 'exit' : playerIndex > 0 ? 'enter' : undefined}
              onCardExit={finishHandoff}
            >
              <p className="imposter-card-label">Your question</p>
              <h3 className="imposter-card-word">
                {playerIndex === round.outlierIndex ? round.questions.outlier : round.questions.main}
              </h3>
            </ImposterPeekCard>
            {isRevealed && !isPassing && (
              <form className="outlier-answer-form" onSubmit={submitAnswer}>
                <label htmlFor="outlier-answer">Your answer</label>
                <input id="outlier-answer" type="text" autoComplete="off" value={answer} onChange={event => setAnswer(event.target.value)} />
                <button type="submit" className="imposter-secondary" disabled={!answer.trim()}>
                  {isLastPlayer ? 'Hide & review answers' : 'Hide & pass phone'}
                </button>
              </form>
            )}
          </section>
        )}

        {(isDiscussing || gamePhase === 'voting') && (
          <section className="imposter-peek">
            <h2 ref={phaseHeading} tabIndex={-1}>{isDiscussing ? 'Explain Your Answers' : 'Vote Together'}</h2>
            <div className="imposter-table-board outlier-board">
              <Question label="The shared question" question={round.questions.main} />
              {isDiscussing ? (
                <div className="outlier-explanation">
                  <p>Explain aloud how your answer fits the shared question.</p>
                  <div className="outlier-speaker" role="status" aria-atomic="true">
                    <p className="imposter-card-label">Turn {explanationIndex + 1} of {round.players.length}</p>
                    <h3>
                      <ImposterPlayerIcon icon={speaker.icon} showPlaceholder />
                      <span>{speaker.name}</span>
                    </h3>
                    <p>{answers[explanationIndex]}</p>
                  </div>
                </div>
              ) : (
                <p>Discuss who might have had a different question, then point to your suspects at the same time.</p>
              )}
              <ul className="outlier-answer-list" aria-label="Everyone’s answers">
                {answers.map((playerAnswer, index) => (
                  <li key={index}>
                    <h3>
                      <ImposterPlayerIcon icon={round.players[index].icon} showPlaceholder />
                      <span>{round.players[index].name}</span>
                    </h3>
                    <p>{playerAnswer}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {gamePhase === 'results' && (
          <OutlierResults round={round} headingRef={phaseHeading} onNewGame={() => {
            setPlayerCount(3)
            resetProfiles()
            setGamePhase('setup')
          }} />
        )}

        {actionLabel && (
          <ImposterActionBar>
            <button type="button" className="imposter-action" onClick={isDiscussing || gamePhase === 'voting' ? advanceTable : startRound}>
              {actionLabel}
            </button>
          </ImposterActionBar>
        )}
      </div>
    </div>
  )
}

export default OutlierGame
