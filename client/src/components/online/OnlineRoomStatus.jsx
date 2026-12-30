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
