export default function ImposterPlayerIcon({ icon, showPlaceholder = false }) {
  if (!icon && !showPlaceholder) return null

  return (
    <span className="imposter-player-icon" aria-hidden="true">
      {icon || (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="12" cy="8" r="3" />
          <path d="M5 20v-1a7 7 0 0 1 14 0v1" />
        </svg>
      )}
    </span>
  )
}
