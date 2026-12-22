import ImposterActionBar from './ImposterActionBar'
import ImposterPlayerIcon from './ImposterPlayerIcon'

export default function ImposterTableRound({ clueOrder, players, headingRef, onShowResults }) {
  return (
    <section className="imposter-peek">
      <h2 ref={headingRef} tabIndex={-1}>Clues &amp; Voting</h2>
      <div className="imposter-table-board">
        <h3>Speaking order</h3>
        <p>Give one-word clues in this order.</p>
        <ol className="imposter-speaking-order">
          {clueOrder.map(index => (
            <li key={index}>
              {players[index].icon && <><ImposterPlayerIcon icon={players[index].icon} />{' '}</>}
              {players[index].name}
            </li>
          ))}
        </ol>
        <div className="imposter-table-vote">
          <h3>Vote together</h3>
          <p>Discuss the clues, then everyone points to their suspect at the same time.</p>
        </div>
      </div>
      <ImposterActionBar>
        <button type="button" className="imposter-action" onClick={onShowResults}>Reveal Imposters</button>
      </ImposterActionBar>
    </section>
  )
}
