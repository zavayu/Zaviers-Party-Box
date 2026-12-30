import { useState } from 'react'
import ImposterPlayerIcon from '../../components/ImposterPlayerIcon'
import { drawDoodleRelayPrompt } from '../../../../shared/doodleRelayPrompts.mjs'

const icebreakerQuestions = [
  'What would your dream treehouse look like?',
  'What would you bring to a picnic on the moon?',
  'What’s your least useful superpower?',
  'What would your pet do on a day off?',
  'What snack would you serve at a monster party?',
  'What would you add to a very boring museum?',
]
export function StarterPromptTurn({ usedPrompts = [], isQuestion, onSubmit, disabled = false, actionLabel = 'Hide & pass phone' }) {
  const [prompt, setPrompt] = useState('')

  function randomPrompt() {
    if (!isQuestion) return drawDoodleRelayPrompt([...usedPrompts, prompt])
    const choices = icebreakerQuestions.filter(question => question !== prompt)
    return choices[Math.floor(Math.random() * choices.length)]
  }

  function submitPrompt(event) {
    event.preventDefault()
    if (!disabled && prompt.trim()) onSubmit(prompt.trim())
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
          disabled={disabled}
          onClick={() => setPrompt(randomPrompt())}
        >
          {isQuestion ? 'Suggest a question' : 'Generate prompt'}
        </button>
        <button type="submit" className="imposter-action" disabled={disabled || !prompt.trim()}>{actionLabel}</button>
      </div>
    </form>
  )
}

export function DrawingPreview({ drawing, label }) {
  return (
    <div className="doodle-relay-paper">
      {drawing ? <img src={drawing} alt={label} /> : (
        <p className="doodle-relay-empty">No drawing was made.</p>
      )}
    </div>
  )
}

export function GuessingTurn({ drawing, actionLabel, onSubmit, disabled = false }) {
  const [guess, setGuess] = useState('')

  function submitGuess(event) {
    event.preventDefault()
    if (!disabled && guess.trim()) onSubmit(guess.trim())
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
        <button type="submit" className="imposter-action" disabled={disabled || !guess.trim()}>
          {actionLabel}
        </button>
      </div>
    </form>
  )
}

export function CreatureReveal({ pieces }) {
  return (
    <figure className="doodle-relay-creature">
      <div className="doodle-relay-paper doodle-relay-creature-art">
        {pieces.map(({ part, value, name }) => value
          ? <img key={part} src={value} alt={`Creature’s ${part.toLowerCase()} by ${name}`} />
          : <div key={part} role="img" aria-label={`No ${part.toLowerCase()} drawing`} />)}
      </div>
      <figcaption>
        {pieces.map(({ part, name, icon }) => (
          <p key={part} className="online-player-name"><ImposterPlayerIcon icon={icon} />{part} · {name}</p>
        ))}
      </figcaption>
    </figure>
  )
}
