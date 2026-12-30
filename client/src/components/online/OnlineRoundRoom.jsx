import { useNavigate } from 'react-router-dom'
import TableBackdrop from '../TableBackdrop'
import CreateJoinRoom, { OnlineRoomStatus, OnlineWaitingRoom } from './CreateJoinRoom'
import EnterName from './EnterName'
import OnlineGameLobby from './OnlineGameLobby'

export default function OnlineRoundRoom({
  game, gameType, gameTitle, gameIcon, minPlayers = 2, maxStartPlayers, lobbySettings,
  canWatchResults, className = '', children,
}) {
  const navigate = useNavigate()
  const { gamePhase, roomCode, players, isHost, isInRound, isConnected, sendMessage } = game
  const setup = ['createJoinRoom', 'enterName', 'lobby'].includes(gamePhase)
  const identity = { gameTitle, gameIcon }
  const status = {
    connectionStatus: game.connectionStatus, wsError: game.wsError,
    onClearError: game.clearError, onRetry: game.retryConnection,
  }
  return (
    <main className={`game-screen imposter-table online-screen${setup ? ' game-setup-screen online-setup-screen' : ''} with-table-backdrop ${className}`}>
      <TableBackdrop />
      <div className="online-round-room">
        <div className="game-toolbar">
          <button type="button" className="page-back" onClick={() => { game.leaveRoom(); navigate('/online') }}>
            ← Games
          </button>
          {!setup && <span className="imposter-brand">{gameTitle}</span>}
        </div>
        {gamePhase === 'createJoinRoom' && (
          <CreateJoinRoom {...identity} {...status}
            initialRoomCode={game.urlRoomCode}
            onCreateRoom={game.createRoomWithoutName}
            onJoinRoom={game.joinRoomWithoutName}
          />
        )}
        {gamePhase === 'enterName' && (
          <EnterName {...identity} {...status}
            roomCode={game.pendingRoomCode}
            isCreatingRoom={game.pendingIsHost}
            onEnterName={game.enterNameAndJoinRoom}
            onBack={() => { game.clearError(); game.setGamePhase('createJoinRoom') }}
          />
        )}
        {gamePhase === 'lobby' && (
          <OnlineGameLobby {...identity} {...status} {...{ gameType, roomCode, players, isHost, minPlayers, maxStartPlayers }}
            onStartGame={game.startGame}
          >
            {lobbySettings}
          </OnlineGameLobby>
        )}
        {!setup && (
          <>
            {(!isConnected || game.wsError) && (
              <div className="game-panel online-panel online-connection"><OnlineRoomStatus {...status} /></div>
            )}
            {isInRound || (gamePhase === 'results' && canWatchResults) ? children : <OnlineWaitingRoom roomCode={roomCode} />}
            {gamePhase === 'results' && (
              isHost
                ? <button type="button" className="imposter-action" onClick={() => sendMessage({ type: 'playAgain' })} disabled={!isConnected}>Back to Lobby</button>
                : <p className="online-status">Waiting for the host to start another round.</p>
            )}
          </>
        )}
      </div>
    </main>
  )
}
