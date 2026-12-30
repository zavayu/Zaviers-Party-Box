import { useEffect, useRef, useState } from 'react'
import { CategoryDeck, SetupCounter } from '../ImposterSetupDeck'

const catalogIds = { VideoGames: 'Video_Games', Animes: 'Anime' }
const roomIds = { Video_Games: 'VideoGames', Anime: 'Animes' }

export default function GameSettings({ onClose, currentSettings, onUpdateSettings, playerCount, isConnected }) {
  const maxImposters = Math.max(1, playerCount - 1)
  const [category, setCategory] = useState(catalogIds[currentSettings.selectedCategory] ?? currentSettings.selectedCategory ?? '')
  const [count, setCount] = useState(currentSettings.imposterCount ?? 1)
  const [wordHints, setWordHints] = useState(currentSettings.wordHints ?? true)
  const imposterCount = Math.min(count, maxImposters)
  const dialog = useRef(null)
  const categories = (currentSettings.availableCategories ?? []).map(id => catalogIds[id] ?? id)

  useEffect(() => {
    dialog.current.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="game-panel online-settings" onCancel={onClose} aria-labelledby="imposter-settings-title">
      <form className="online-panel" onSubmit={event => {
        event.preventDefault()
        if (isConnected && onUpdateSettings({ category: roomIds[category] ?? category, imposterCount, wordHints })) onClose()
      }}>
        <h2 className="online-heading" id="imposter-settings-title">Imposter Settings</h2>
        <div className="game-panel imposter-setup-settings">
          <SetupCounter label="Imposters" value={imposterCount} min={1} max={maxImposters} onChange={setCount} />
          <label className="imposter-hint-setting">
            <span>Imposter hints</span>
            <input type="checkbox" role="switch" checked={wordHints} onChange={event => setWordHints(event.target.checked)} />
          </label>
          <CategoryDeck categories={categories} value={category} onChange={setCategory} />
        </div>
        <div className="online-settings-actions">
          <button type="button" className="online-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="imposter-action" disabled={!isConnected}>Save settings</button>
        </div>
      </form>
    </dialog>
  )
}
