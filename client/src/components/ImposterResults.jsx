import { useId, useState } from 'react'
import ImposterPlayerIcon from './ImposterPlayerIcon'
import { ImposterCardBack } from './ImposterRoleCard'
import { categoryLabel } from './ImposterSetupFields'

export default function ImposterResults({ imposterIndices, players, secretWord, category, headingRef, onChangeCategory }) {
  const [revealed, setRevealed] = useState(false)
  const resultsId = useId()
  const imposterNames = imposterIndices.map(index => players[index].name).join(', ')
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
                <ul className="imposter-card-word imposter-result-players" role="list">
                  {imposterIndices.map(index => (
                    <li key={index} className="imposter-player-identity">
                      <ImposterPlayerIcon icon={players[index].icon} />
                      <span>{players[index].name}</span>
                    </li>
                  ))}
                </ul>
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
        {revealed && `${roleLabel}: ${imposterNames}. The secret word was ${secretWord}.`}
      </p>
      <button type="button" className="imposter-secondary imposter-result-settings" onClick={onChangeCategory}>
        Change category
      </button>
    </section>
  )
}
