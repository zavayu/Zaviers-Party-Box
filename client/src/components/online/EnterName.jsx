import { useId, useState } from 'react'
import { GameSetupHeading } from '../GameSetup'
import ImposterActionBar from '../ImposterActionBar'
import { OnlineRoomStatus } from './CreateJoinRoom'

export default function EnterName({ onEnterName, onBack, gameTitle, gameIcon, roomCode, isCreatingRoom, ...status }) {
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('partybox-player-name')?.trim() ?? '')
  const nameId = useId()
  const formId = useId()
  const isConnected = status.connectionStatus === 'connected'

  return (
    <section className="imposter-setup">
      <GameSetupHeading icon={gameIcon} title={gameTitle} description={isCreatingRoom ? 'Create a room' : `Join room ${roomCode}`} />
      <form id={formId} className="game-panel online-panel" onSubmit={event => {
        event.preventDefault()
        if (isConnected && playerName.trim()) onEnterName(playerName.trim())
      }}>
        <OnlineRoomStatus {...status} />
        <div className="online-field">
          <label htmlFor={nameId}>Your name</label>
          <input id={nameId} className="online-input" value={playerName}
            onChange={event => setPlayerName(event.target.value)} autoFocus maxLength={20} autoComplete="nickname" />
        </div>
        <button type="button" className="online-button" onClick={onBack}>Back</button>
      </form>
      <ImposterActionBar>
        <button type="submit" form={formId} className="imposter-action" disabled={!isConnected || !playerName.trim()}>
          {isCreatingRoom ? 'Create Room' : 'Join Room'}
        </button>
      </ImposterActionBar>
    </section>
  )
}
