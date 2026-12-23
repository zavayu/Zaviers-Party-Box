import ImposterActionBar from './ImposterActionBar'
import ImposterPlayerIcon from './ImposterPlayerIcon'
import { imposterExampleQuestions } from '../game-data/imposterExampleQuestions'

function PlayerName({ player }) {
  return (
    <span>
      {player.icon && <><ImposterPlayerIcon icon={player.icon} />{' '}</>}
      {player.name}
    </span>
  )
}

export default function ImposterTableRound({ category, clueOrder, clueStyle, players, headingRef, onShowResults }) {
  const isQuestions = clueStyle === 'questions'

  return (
    <section className="imposter-peek">
      <h2 ref={headingRef} tabIndex={-1}>{isQuestions ? 'Questions & Voting' : 'Clues & Voting'}</h2>
      <div className="imposter-table-board">
        <h3>{isQuestions ? 'Who asks whom' : 'Speaking order'}</h3>
        <p>{isQuestions
          ? 'Ask one question about the secret word without giving it away. Answer in one short sentence, then move to the next pair.'
          : 'Give one-word clues in this order.'}</p>
        {isQuestions && <p><strong>Example:</strong> “{imposterExampleQuestions[category]}”</p>}
        <ol className={isQuestions ? 'imposter-speaking-order imposter-question-order' : 'imposter-speaking-order'}>
          {clueOrder.map((index, position) => (
            <li key={index}>
              <PlayerName player={players[index]} />
              {isQuestions && (
                <>
                  {' '}<span className="imposter-question-verb">asks</span>{' '}
                  <PlayerName player={players[clueOrder[(position + 1) % clueOrder.length]]} />
                </>
              )}
            </li>
          ))}
        </ol>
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
