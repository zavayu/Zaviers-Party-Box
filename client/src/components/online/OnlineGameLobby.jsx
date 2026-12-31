import { useId, useRef, useState } from 'react'
import { GameSetupHeading } from '../GameSetup'
import ImposterPlayerIcon from '../ImposterPlayerIcon'
import OnlineProfileDialog from './OnlineProfileDialog'
import { OnlineRoomStatus } from './OnlineRoomStatus'
import RoomInvite from './RoomInvite'

export default function OnlineGameLobby({ game, gameTitle, gameIcon, gameType, status, minPlayers, maxStartPlayers, startDisabled, rules, children, inviteInRoster }) {
  const [editing, setEditing] = useState(false)
  const rulesDialog = useRef(null)
  const rulesTitle = useId()
  const { roomCode, players, playerId, isHost, isConnected } = game
  const connected = players.filter(player => player.isConnected).length
  const needed = Math.max(0, minPlayers - connected)
  const tooMany = maxStartPlayers !== undefined && connected > maxStartPlayers
  let message = ''
  if (needed > 0) message = `Waiting for ${needed} more ${needed === 1 ? 'player' : 'players'}.`
  else if (tooMany) message = `This preset supports ${maxStartPlayers} players. The host can choose another preset.`
  else if (!isHost) message = 'Waiting for the host to start.'
  const invite = <RoomInvite key={roomCode} compact={inviteInRoster} {...{ gameTitle, gameType, roomCode }} />

  return (
    <section className="online-setup-content">
      <GameSetupHeading icon={gameIcon} title={gameTitle} description="Room lobby" />
      {rules && (
        <button type="button" className="imposter-rules-trigger game-setup-rules-trigger" aria-haspopup="dialog" onClick={() => rulesDialog.current.showModal()}>
          How to play
        </button>
      )}
      <div className="game-panel online-panel online-lobby-card">
        <OnlineRoomStatus {...status} />
        {!inviteInRoster && invite}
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
          {inviteInRoster && invite}
        </section>
        {children && <div className="online-lobby-options">{children}</div>}
        {message && <p className="online-status" role="status">{message}</p>}
        {isHost && (
          <button type="button" className="imposter-action" disabled={needed > 0 || tooMany || !isConnected || startDisabled} onClick={game.startGame}>
            Start round
          </button>
        )}
      </div>
      {rules && (
        <dialog ref={rulesDialog} className="imposter-rules-dialog game-setup-rules" aria-labelledby={rulesTitle}>
          <h2 id={rulesTitle}>How to play</h2>
          <ol>{rules}</ol>
          <button type="button" className="imposter-action" onClick={() => rulesDialog.current.close()}>Done</button>
        </dialog>
      )}
      {editing && <OnlineProfileDialog profile={game.profile} onSave={game.updateProfile} onClose={() => setEditing(false)} isConnected={isConnected} />}
    </section>
  )
}
