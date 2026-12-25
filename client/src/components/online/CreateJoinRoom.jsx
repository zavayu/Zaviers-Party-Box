import { useId, useState } from 'react'
import { GameSetupHeading } from '../GameSetup'
import ImposterActionBar from '../ImposterActionBar'
import './online-game.css'

export function OnlineRoomStatus({ connectionStatus, wsError, onClearError, onRetry }) {
  const message = {
    connecting: 'Connecting to the game server…',
    starting: 'The game server may still be starting up. This can take about a minute. We’ll keep trying.',
    reconnecting: 'Connection interrupted. Reconnecting to your room…',
    disconnected: 'Disconnected from the game server.',
  }[connectionStatus]
  return (
    <>
      {message && <p className="online-status" role="status">{message}</p>}
      {wsError && (
        <div className="online-error">
          <p role="alert">{wsError}</p>
          {connectionStatus === 'connected' && onClearError && <button type="button" className="online-button" onClick={onClearError}>Dismiss</button>}
        </div>
      )}
      {connectionStatus === 'disconnected' && onRetry && <button type="button" className="online-button" onClick={onRetry}>Try Again</button>}
    </>
  )
}

export function OnlineWaitingRoom({ roomCode }) {
  return (
    <section className="imposter-peek">
      <h2>Next Round</h2>
      <div className="imposter-table-board">
        <h3>Room {roomCode}</h3>
        <p>A round is already in progress. You’ll join when the host starts the next one.</p>
      </div>
    </section>
  )
}

export default function CreateJoinRoom({ onCreateRoom, onJoinRoom, gameTitle, gameIcon, initialRoomCode = '', showCreateRoom = true, ...status }) {
  const [enteredCode, setEnteredCode] = useState('')
  const roomCode = initialRoomCode || enteredCode
  const roomCodeId = useId()
  const formId = useId()
  const isConnected = status.connectionStatus === 'connected'

  return (
    <section className="imposter-setup">
      <GameSetupHeading icon={gameIcon} title={gameTitle} description={initialRoomCode ? 'Join a friend’s room.' : 'Create a room or join with a room code.'} />
      <form id={formId} className="game-panel online-panel" onSubmit={event => {
        event.preventDefault()
        if (isConnected && roomCode.trim()) onJoinRoom(roomCode.trim().toUpperCase())
      }}>
        <OnlineRoomStatus {...status} />
        {showCreateRoom && !initialRoomCode && (
          <button type="button" className="online-button" onClick={onCreateRoom} disabled={!isConnected}>Create Room</button>
        )}
        <div className="online-field">
          <label htmlFor={roomCodeId}>Room code</label>
          <input id={roomCodeId} className="online-input uppercase" value={roomCode}
            onChange={event => setEnteredCode(event.target.value.toUpperCase())} maxLength={6}
            readOnly={Boolean(initialRoomCode)} autoComplete="off" spellCheck={false} />
        </div>
      </form>
      <ImposterActionBar>
        <button type="submit" form={formId} className="imposter-action" disabled={!isConnected || !roomCode.trim()}>Join Room</button>
      </ImposterActionBar>
    </section>
  )
}
