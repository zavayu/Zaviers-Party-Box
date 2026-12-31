import { useNavigate } from 'react-router-dom'
import TableBackdrop from '../TableBackdrop'
import OnlineRoomEntry from './OnlineRoomEntry'
import { OnlineRoomStatus, OnlineWaitingRoom } from './OnlineRoomStatus'
import OnlineGameLobby from './OnlineGameLobby'
import './online-game.css'

export default function OnlineRoundRoom({
  game, gameType, gameTitle, gameIcon, minPlayers = 2, maxStartPlayers, startDisabled, rules, lobbySettings, inviteInRoster,
  canWatchRound, canWatchResults, showReplay = true, className = '', roundAction, toolbarControls, children,
}) {
  const navigate = useNavigate()
  const { gamePhase, roomCode, isHost, isInRound, isConnected, sendMessage } = game
  const setup = gamePhase === 'entry' || gamePhase === 'lobby'
  const identity = { gameTitle, gameIcon, gameType }
  const status = {
    connectionStatus: game.connectionStatus, wsError: game.wsError,
    onClearError: game.clearError, onRetry: game.retryConnection,
  }
  return (
    <main className={`game-screen imposter-table online-screen with-table-backdrop ${setup ? 'online-setup-screen' : className}`}>
      <TableBackdrop />
      <div className="online-round-room">
        <div className={`game-toolbar${toolbarControls ? ' game-toolbar-with-controls' : ''}`}>
          <button type="button" className="page-back" onClick={() => { game.leaveRoom(); navigate('/online') }}>
            {roomCode ? '← Leave room' : '← Online games'}
          </button>
          {!setup && <span className="imposter-brand">{gameTitle}</span>}
          {toolbarControls}
        </div>
        {gamePhase === 'entry' && <OnlineRoomEntry key={game.urlRoomCode} {...identity} game={game} status={status} />}
        {gamePhase === 'lobby' && (
          <OnlineGameLobby {...identity} {...{ game, status, minPlayers, maxStartPlayers, startDisabled, rules, inviteInRoster }}>
            {lobbySettings}
          </OnlineGameLobby>
        )}
        {!setup && (
          <>
            {(!isConnected || game.wsError) && (
              <div className="game-panel online-panel online-connection"><OnlineRoomStatus {...status} /></div>
            )}
            {isInRound || (gamePhase === 'playing' && canWatchRound) || (gamePhase === 'results' && canWatchResults) ? children : <OnlineWaitingRoom roomCode={roomCode} />}
            {showReplay && gamePhase === 'results' && (
              isHost
                ? <button type="button" className="imposter-action" onClick={() => sendMessage({ type: 'playAgain' })} disabled={!isConnected}>Back to lobby</button>
                : <p className="online-waiting-status">Waiting for the host to start another round.</p>
            )}
          </>
        )}
      </div>
      {!setup && roundAction}
    </main>
  )
}
