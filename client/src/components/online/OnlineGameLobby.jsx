import { useState } from 'react'
import { GameSetupHeading } from '../GameSetup'
import ImposterActionBar from '../ImposterActionBar'
import ImposterPlayerIcon from '../ImposterPlayerIcon'
import { categoryLabel } from '../../game-data/imposterCategoryLabel'
import { OnlineRoomStatus } from './CreateJoinRoom'

export default function OnlineGameLobby({
  roomCode, players, isHost, onStartGame, onOpenSettings, gameSettings = {}, minPlayers = 3,
  gameTitle, gameIcon, gameType, connectionStatus, wsError, onClearError, onRetry, maxStartPlayers, children,
}) {
  const [copyState, setCopyState] = useState('')
  const connected = players.filter(player => player.isConnected).length
  const needed = Math.max(0, minPlayers - connected)
  const tooMany = connected > maxStartPlayers
  const shareableUrl = `${window.location.origin}/online/${gameType}/${roomCode}`

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl)
      setCopyState('copied')
    } catch {
      setCopyState('manual')
    }
  }

  return (
    <section className="imposter-setup">
      <GameSetupHeading icon={gameIcon} title={gameTitle} description="Room lobby" />
      <div className="game-panel online-panel">
        <OnlineRoomStatus connectionStatus={connectionStatus} wsError={wsError} onClearError={onClearError} onRetry={onRetry} />
        {roomCode && (
          <div className="online-invite">
            <div>
              <h2 className="imposter-card-label">Room code</h2>
              <p className="online-room-code">{roomCode}</p>
            </div>
            <button type="button" className="online-button" onClick={copyLink}>
              {copyState === 'copied' ? 'Copied' : 'Copy Invite Link'}
            </button>
            {copyState === 'manual' && (
              <input className="online-input" readOnly aria-label="Invite link" value={shareableUrl} autoFocus onFocus={event => event.target.select()} />
            )}
          </div>
        )}
        {onOpenSettings && (
          <div className="online-invite">
            <div>
              <h2 className="imposter-card-label">Category</h2>
              <p>{categoryLabel(gameSettings.selectedCategory) || 'Surprise Me'}</p>
            </div>
            {isHost && <button type="button" className="online-button" onClick={onOpenSettings}>Settings</button>}
          </div>
        )}
        {children}
        <div>
          <h2 className="online-heading">Players ({players.length})</h2>
          <ul className="online-roster" role="list">
            {players.map(player => (
              <li key={player.id}>
                <ImposterPlayerIcon showPlaceholder />
                <span className="online-name">{player.name}</span>
                {player.isHost && <span className="imposter-card-label">Host</span>}
                {player.isConnected === false && <span className="online-status">Disconnected</span>}
              </li>
            ))}
          </ul>
        </div>
        {needed > 0 && <p className="online-status">Waiting for {needed} more {needed === 1 ? 'player' : 'players'}.</p>}
        {tooMany && <p className="online-status">This preset supports up to {maxStartPlayers} players. Choose another preset or have a player leave.</p>}
        {!isHost && needed === 0 && !tooMany && <p className="online-status">Waiting for the host to start.</p>}
      </div>
      {isHost && onStartGame && (
        <ImposterActionBar>
          <button type="button" className="imposter-action" disabled={needed > 0 || tooMany || connectionStatus !== 'connected'} onClick={onStartGame}>
            Start Round
          </button>
        </ImposterActionBar>
      )}
    </section>
  )
}
