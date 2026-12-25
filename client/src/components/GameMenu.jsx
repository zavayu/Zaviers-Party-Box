import { Link } from 'react-router-dom'
import GameCover from './GameCover'
import TableBackdrop from './TableBackdrop'

export default function GameMenu({ title, intro, items, home = false }) {
  return (
    <main className="game-menu-page with-table-backdrop">
      <TableBackdrop />
      <div className={`game-menu${items.length <= 2 ? ' game-menu-compact' : ''}${home ? ' game-menu-home' : ''}`}>
        {!home && <Link className="page-back" to="/">← Home</Link>}
        <header className="game-menu-header">
          {home && <img src={`${import.meta.env.BASE_URL}party-box-logo.svg`} alt="" width="72" height="72" />}
          <h1>{title}</h1>
          <p>{intro}</p>
        </header>
        <ul className="game-menu-list">
          {items.map(({ to, title, description, detail, cover }) => (
            <li key={to}>
              <Link className="game-menu-link" to={to}>
                <GameCover kind={cover} />
                <span className="game-menu-label">
                  <strong>{title}</strong>
                  <span>{description}</span>
                </span>
                <span className="game-menu-footer">
                  {detail && <small>{detail}</small>}
                  <span className="game-menu-arrow" aria-hidden="true">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
