import ImposterActionBar from './ImposterActionBar'
import ImposterPlayerIcon from './ImposterPlayerIcon'
import { imposterExampleQuestions } from '../game-data/imposterExampleQuestions'

export default function ImposterTableRound({ category, firstSpeaker, clueStyle, headingRef, onShowResults }) {
  const isQuestions = clueStyle === 'questions'

  return (
    <section className="imposter-peek">
      <h2 ref={headingRef} tabIndex={-1}>Clues & voting</h2>
      <div className="imposter-table-board imposter-round-board">
        <p className="imposter-first-speaker">
          <ImposterPlayerIcon icon={firstSpeaker.icon} showPlaceholder />
          <span><strong>{firstSpeaker.name}</strong> {isQuestions ? 'asks first' : 'speaks first'}</span>
        </p>
        <div>
          <h3>{isQuestions ? 'Ask a question' : 'Give one-word clues'}</h3>
          <p>{isQuestions
            ? 'Ask someone a question about the secret word without giving it away. Answer in one short sentence.'
            : 'Take turns giving one-word clues about the secret word.'}</p>
          {isQuestions && <p><strong>Example:</strong> “{imposterExampleQuestions[category]}”</p>}
          <p>Go around the circle or choose your own order.</p>
        </div>
        <div className="imposter-table-vote">
          <h3>Vote together</h3>
          <p>{isQuestions
            ? 'Once everyone has answered, discuss what you heard, then point to your suspects together.'
            : 'Discuss the clues, then everyone points to their suspect at the same time.'}</p>
        </div>
      </div>
      <ImposterActionBar>
        <button type="button" className="imposter-action" onClick={onShowResults}>Reveal Imposters</button>
      </ImposterActionBar>
    </section>
  )
}
