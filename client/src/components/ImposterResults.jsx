import { useId, useState } from 'react'
import { ImposterCardBack } from './ImposterRoleCard'
import { categoryLabel } from './ImposterSetupFields'

export default function ImposterResults({ imposterIndices, playerNames, secretWord, category, headingRef, onChangeCategory }) {
  const [revealed, setRevealed] = useState(false)
  const resultsId = useId()
  const players = imposterIndices.map(index => playerNames[index]).join(', ')
  const roleLabel = imposterIndices.length === 1 ? 'The Imposter' : 'The Imposters'

  return (
    <section className="imposter-peek imposter-results">
      <h2 ref={headingRef} tabIndex={-1}>Results</h2>
      <div>
        <div className="imposter-result-flip" data-flipped={revealed}>
          <ImposterCardBack label="Flip to reveal" />
          <div id={resultsId} className="imposter-deck-face" aria-hidden={!revealed}>
            {revealed && (
              <div className="imposter-card-content">
                <h3 className="imposter-card-label">{roleLabel}</h3>
                <p className="imposter-card-word">{players}</p>
              </div>
            )}
          </div>
          <button
            type="button"
            className="imposter-card-target"
            aria-label="Flip to reveal results"
            aria-expanded={revealed}
            aria-controls={resultsId}
            aria-disabled={revealed}
            onClick={() => setRevealed(true)}
          />
        </div>
        {revealed && (
          <div className="imposter-result-word">
            <h3 className="imposter-card-label">The secret word</h3>
            <p className="imposter-card-word">{secretWord}</p>
            <p className="imposter-card-category">{categoryLabel(category)}</p>
          </div>
        )}
      </div>
      <p className="sr-only" role="status">
        {revealed && `${roleLabel}: ${players}. The secret word was ${secretWord}.`}
      </p>
      <button type="button" className="imposter-secondary imposter-result-settings" onClick={onChangeCategory}>
        Change category
      </button>
    </section>
  )
}
