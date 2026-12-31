import { useId, useRef } from 'react'
import { GameIcon } from './GameCover'
import ImposterActionBar from './ImposterActionBar'
import TableBackdrop from './TableBackdrop'
import './game-setup.css'

export function GameSetupHeading({ icon, title, description, headingRef }) {
  return (
    <header className="imposter-setup-intro game-setup-heading">
      <GameIcon kind={icon} className="game-setup-icon" />
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  )
}

export default function GameSetup({ icon, title, description, headingRef, onBack, rules, children, action, toolbarControls }) {
  const dialog = useRef(null)
  const rulesTitle = useId()

  return (
    <main className="game-screen game-setup-screen imposter-table with-table-backdrop">
      <TableBackdrop />
      <div className="game-setup-layout">
        <div className="game-setup-nav">
          {onBack && <button type="button" className="page-back" onClick={onBack}>← Games</button>}
        </div>
        <GameSetupHeading icon={icon} title={title} description={description} headingRef={headingRef} />
        {toolbarControls && <div className="game-setup-tools">{toolbarControls}</div>}
        {rules && (
          <button type="button" className="imposter-rules-trigger game-setup-rules-trigger" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>
            How to play
          </button>
        )}
        <div className="game-setup-content">{children}</div>
      </div>
      {rules && (
        <dialog ref={dialog} className="imposter-rules-dialog game-setup-rules" aria-labelledby={rulesTitle}>
          <h2 id={rulesTitle}>How to play</h2>
          <ol>{rules}</ol>
          <button type="button" className="imposter-action" onClick={() => dialog.current.close()}>Done</button>
        </dialog>
      )}
      <ImposterActionBar>{action}</ImposterActionBar>
    </main>
  )
}
