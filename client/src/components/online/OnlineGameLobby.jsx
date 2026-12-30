import { useState } from 'react'
import { GameSetupHeading } from '../GameSetup'
import ImposterPlayerIcon from '../ImposterPlayerIcon'
import OnlineProfileDialog from './OnlineProfileDialog'
import { OnlineRoomStatus } from './OnlineRoomStatus'
import RoomInvite from './RoomInvite'

export default function OnlineGameLobby({ game, gameTitle, gameIcon, gameType, status, minPlayers, maxStartPlayers, children }) {
  const [editing, setEditing] = useState(false)
  const { roomCode, players, playerId, isHost, isConnected } = game
  const connected = players.filter(player => player.isConnected).length
  const needed = Math.max(0, minPlayers - connected)
  const tooMany = maxStartPlayers !== undefined && connected > maxStartPlayers
  let message = ''
  if (needed > 0) message = `Waiting for ${needed} more ${needed === 1 ? 'player' : 'players'}.`
  else if (tooMany) message = `This preset supports ${maxStartPlayers} players. The host can choose another preset.`
  else if (!isHost) message = 'Waiting for the host to start.'

  return (
    <section className="online-setup-content">
      <GameSetupHeading icon={gameIcon} title={gameTitle} description="Room lobby" />
      <div className="game-panel online-panel online-lobby-card">
        <OnlineRoomStatus {...status} />
        <RoomInvite key={roomCode} {...{ gameTitle, gameType, roomCode }} />
        <section className="online-lobby-roster">
          <div className="online-lobby-heading">
            <h2 className="online-heading">Players <span>({connected} connected)</span></h2>
            <button type="button" className="online-button" onClick={() => setEditing(true)} disabled={!isConnected}>Edit profile</button>
          </div>
          <ul className="online-roster" role="list">
            {players.map(player => (
              <li key={player.id}>
                <ImposterPlayerIcon icon={player.icon} showPlaceholder />
                <span className="online-name">{player.name}{player.id === playerId && <small className="online-status"> (you)</small>}</span>
                {player.isHost && <span className="imposter-card-label">Host</span>}
                {!player.isConnected && <span className="online-status">Disconnected</span>}
              </li>
            ))}
          </ul>
        </section>
        {children && <div className="online-lobby-options">{children}</div>}
        {message && <p className="online-status" role="status">{message}</p>}
        {isHost && (
          <button type="button" className="imposter-action" disabled={needed > 0 || tooMany || !isConnected} onClick={game.startGame}>
            Start round
          </button>
        )}
      </div>
      {editing && <OnlineProfileDialog profile={game.profile} onSave={game.updateProfile} onClose={() => setEditing(false)} isConnected={isConnected} />}
    </section>
  )
}
