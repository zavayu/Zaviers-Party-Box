import './game-audio-controls.css'

export default function GameAudioControls({ preferences, toggle }) {
  return (
    <div className="game-audio-controls" role="group" aria-label="Game audio">
      <button type="button" aria-label="Music" title="Music" aria-pressed={preferences.music} onClick={() => toggle('music')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18V5l11-2v13M9 9l11-2" />
          <ellipse cx="6" cy="18" rx="3" ry="2" />
          <ellipse cx="17" cy="16" rx="3" ry="2" />
        </svg>
      </button>
      <button type="button" aria-label="Sound Effects" title="Sound Effects" aria-pressed={preferences.effects} onClick={() => toggle('effects')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9v6h4l5 4V5L7 9H3Z" />
          <path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />
        </svg>
      </button>
    </div>
  )
}
