import { Link } from 'react-router-dom'
import GameCover from './GameCover'

function GalleryBackdrop() {
  return (
    <div className="game-menu-backdrop" aria-hidden="true">
      <svg className="game-menu-corner-card" viewBox="0 0 198 270">
        <rect x="3" y="3" width="192" height="264" rx="17" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="2" />
        <rect x="13" y="13" width="172" height="244" rx="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M99 59l61 76-61 76-61-76zM99 73l51 62-51 62-51-62z" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M99 99c4 22 13 32 31 36-18 4-27 14-31 36-4-22-13-32-31-36 18-4 27-14 31-36ZM29 24l8 11-8 11-8-11zM169 224l8 11-8 11-8-11z" fill="currentColor" />
      </svg>
      <svg className="game-menu-corner-suits" viewBox="0 0 215 186" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round">
        <path d="M60 34c-12 11-27 21-27 33 0 13 15 17 24 8l-5 15h16l-5-15c9 9 24 5 24-8 0-12-15-22-27-33Z" />
        <path d="m148 47 15 20-15 20-15-20z" />
        <path d="M112 111c-9-13-27-6-26 7 1 10 15 20 26 30 11-10 25-20 26-30 1-13-17-20-26-7Z" />
        <path d="m194 118 7 10-7 10-7-10z" fill="currentColor" stroke="none" />
      </svg>
    </div>
  )
}

export default function GameMenu({ title, intro, items, home = false }) {
  return (
    <main className="game-menu-page">
      <GalleryBackdrop />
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
