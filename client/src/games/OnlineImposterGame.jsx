import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOnlineGame } from '../hooks/useOnlineGame'
import OnlineGameLobby from '../components/online/OnlineGameLobby'
import CreateJoinRoom, { OnlineRoomStatus, OnlineWaitingRoom } from '../components/online/CreateJoinRoom'
import EnterName from '../components/online/EnterName'
import ImposterActionBar from '../components/ImposterActionBar'
import ImposterClueOrder from '../components/ImposterClueOrder'
import ImposterPlayerIcon from '../components/ImposterPlayerIcon'
import ImposterResults from '../components/ImposterResults'
import ImposterRoleCard from '../components/ImposterRoleCard'
import TableBackdrop from '../components/TableBackdrop'
import GameSettings from '../components/online/GameSettings'

function OnlineImposterGame() {
  const navigate = useNavigate()
  const {
    gamePhase,
    setGamePhase,
    roomCode,
    players,
    playerId: myId,
    isHost,
    isInRound,
    roundPlayers,
    gameState,
    connectionStatus,
    wsError,
    isConnected,
    createRoomWithoutName,
    joinRoomWithoutName,
    enterNameAndJoinRoom,
    leaveRoom,
    startGame,
    updateGameSettings,
    sendMessage,
    onMessage,
    clearError,
    urlRoomCode,
    retryConnection,
    pendingRoomCode,
    pendingIsHost
  } = useOnlineGame('imposter')

  // Game-specific state
  const [role, setRole] = useState(null)
  const roundRole = role?.roundNumber === gameState.roundNumber ? role : null
  const currentTurnPlayer = roundPlayers.find(player => player.id === gameState.currentTurnPlayerId)
  const isClueRound = gamePhase === 'clues' && Boolean(currentTurnPlayer)
  const isTablePhase = gamePhase === 'clues' || gamePhase === 'discussion'
  const canWrite = isInRound && (!isClueRound || currentTurnPlayer?.id === myId)
  const myVote = gameState.myVote
  const pendingVotes = gameState.voteSummary?.remaining ?? 0
  const connectedCount = players.filter(player => player.isConnected).length
  const roomStarted = !['createJoinRoom', 'enterName', 'lobby'].includes(gamePhase)
  const clueOrder = (gameState.turnOrder ?? []).flatMap(id => {
    const player = roundPlayers.find(candidate => candidate.id === id)
    return player ? [player.name] : []
  })
  const [chatInput, setChatInput] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const chatMessagesRef = useRef(null)

  // Auto-scroll chat to bottom when new messages arrive
  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight
    }
  }, [gameState.chatMessages])

  // Set up game-specific message handlers
  useEffect(() => {
    const cleanupPlayerRole = onMessage('playerRole', (message) => {
      setRole(message)
    })

    const cleanupGameStateUpdate = onMessage('gameStateUpdate', (message) => {
      // Reset local game state when returning to lobby
      if (message.roomState.gamePhase === 'lobby' || message.roomState.gamePhase === 'roleReveal') {
        if (message.roomState.gamePhase === 'lobby') setRole(null)
        setChatInput('')
      }
    })

    return () => {
      cleanupPlayerRole()
      cleanupGameStateUpdate()
    }
  }, [onMessage])

  // New separated workflow actions
  const handleCreateRoomWithoutName = () => {
    createRoomWithoutName()
  }

  const handleJoinRoomWithoutName = (code) => {
    joinRoomWithoutName(code)
  }

  const handleEnterName = (name) => {
    enterNameAndJoinRoom(name)
  }

  const handleBackToCreateJoin = () => {
    setGamePhase('createJoinRoom')
  }

  const handleStartGame = () => {
    startGame()
  }

  const handleOpenSettings = () => {
    setShowSettings(true)
  }

  const handleCloseSettings = () => {
    setShowSettings(false)
  }

  const handleUpdateSettings = (settings) => {
    updateGameSettings(settings)
  }

  const handleRevealComplete = () => {
    if (!isConnected || !isHost) return
    sendMessage({ type: 'advancePhase', newPhase: 'clues' })
  }

  const handleStartVoting = () => {
    if (!isConnected || !isHost) return
    sendMessage({ type: 'advancePhase', newPhase: 'voting' })
  }

  const handleVote = (votedPlayerId) => {
    if (!isConnected || !isInRound || votedPlayerId === myId || myVote) return
    sendMessage({ type: 'vote', votedPlayerId })
  }

  const handleShowResults = () => {
    if (!isConnected || !isHost) return
    sendMessage({ type: 'advancePhase', newPhase: 'results' })
  }

  const handlePlayAgain = (changeCategory = false) => {
    if (!isConnected || !isHost) return
    sendMessage({ type: 'playAgain', changeCategory })
    if (changeCategory) setShowSettings(true)
  }

  const handleSendChatMessage = (e) => {
    e.preventDefault()
    if (!isConnected || !chatInput.trim()) return
    
    sendMessage({ 
      type: 'sendChatMessage', 
      message: chatInput.trim() 
    })
    setChatInput('')
  }

  const handleBackToHome = () => {
    leaveRoom()
    navigate('/online')
    // Reset game-specific state
    setRole(null)
    setChatInput('')
  }

  const hostAction = isHost && {
    lobby: { label: 'Start Round', onClick: handleStartGame, disabled: connectedCount < 3 },
    roleReveal: { label: 'Start First Clues', onClick: handleRevealComplete, disabled: isInRound && !roundRole },
    clues: { label: isClueRound ? 'Waiting for Clues' : 'Start Voting', onClick: handleStartVoting, disabled: isClueRound },
    discussion: { label: 'Start Voting', onClick: handleStartVoting },
    voting: { label: pendingVotes ? `Waiting for ${pendingVotes} ${pendingVotes === 1 ? 'Vote' : 'Votes'}` : 'Show Results', onClick: handleShowResults, disabled: Boolean(pendingVotes) },
    results: { label: 'Play Again', onClick: () => handlePlayAgain() },
  }[gamePhase]
  const sendClue = isClueRound && canWrite
  const resultPlayers = (gameState.imposters ?? []).map(id => roundPlayers.find(player => player.id === id) ?? { name: 'Player who left' })
  return (
    <div className={`game-screen imposter-screen imposter-table online-screen with-table-backdrop${roomStarted ? '' : ' game-setup-screen online-setup-screen'}`}>
      <TableBackdrop />
      <div className="max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={handleBackToHome}
            className="page-back"
          >
            ← Games
          </button>
          {roomStarted && <span className="imposter-brand">Imposter</span>}
        </div>
        {roomStarted && (!isConnected || wsError) && (
          <div className="game-panel online-panel online-connection">
            <OnlineRoomStatus connectionStatus={connectionStatus} wsError={wsError} onClearError={clearError} onRetry={retryConnection} />
          </div>
        )}
        {roomStarted && !isInRound && gamePhase !== 'results' && <OnlineWaitingRoom roomCode={roomCode} />}

        {gamePhase === 'createJoinRoom' && (
          <CreateJoinRoom
            connectionStatus={connectionStatus}
            wsError={wsError}
            onCreateRoom={handleCreateRoomWithoutName}
            onJoinRoom={handleJoinRoomWithoutName}
            onClearError={clearError}
            gameTitle="Imposter"
            gameIcon="imposter"
            initialRoomCode={urlRoomCode}
            showCreateRoom={!urlRoomCode}
            onRetry={retryConnection}
          />
        )}

        {gamePhase === 'enterName' && (
          <EnterName
            connectionStatus={connectionStatus}
            wsError={wsError}
            onEnterName={handleEnterName}
            onBack={handleBackToCreateJoin}
            onClearError={clearError}
            gameTitle="Imposter"
            gameIcon="imposter"
            roomCode={pendingRoomCode}
            isCreatingRoom={pendingIsHost}
            onRetry={retryConnection}
          />
        )}

        {gamePhase === 'lobby' && (
          <OnlineGameLobby
            roomCode={roomCode}
            players={players}
            isHost={isHost}
            onOpenSettings={handleOpenSettings}
            gameSettings={gameState}
            minPlayers={3}
            gameTitle="Imposter"
            gameIcon="imposter"
            connectionStatus={connectionStatus}
            wsError={wsError}
            onClearError={clearError}
            onRetry={retryConnection}
            gameType="imposter"
          />
        )}

        {gamePhase === 'roleReveal' && isInRound && (
          <section className="imposter-peek" aria-labelledby="online-imposter-role">
            <h2 id="online-imposter-role" className="imposter-player-identity">
              <ImposterPlayerIcon showPlaceholder />
              <span>{players.find(player => player.id === myId)?.name ?? 'Your role'}</span>
            </h2>
            <p>Keep your card to yourself.</p>

            <ImposterRoleCard
              key={gameState.roundNumber}
              category={gameState.category}
              isImposter={roundRole?.isImposter}
              secretWord={roundRole?.secretWord}
              wordHint={roundRole?.wordHint}
            />

            {!isHost && (
              <p className="imposter-reveal-help">Waiting for the host to start clues.</p>
            )}
          </section>
        )}

        {isTablePhase && isInRound && (
          <section className="imposter-peek">
            <h2>{isClueRound ? 'First Clues' : 'Discuss the Clues'}</h2>
            <div className="imposter-table-board online-panel">
              {isClueRound && <ImposterClueOrder names={clueOrder} />}
              <div>
                <h3>Table Chat</h3>
                <div className="online-chat-log" role="log" aria-label="Table chat" ref={chatMessagesRef}>
                  {(gameState.chatMessages ?? []).map((message, index) => (
                    <div className="online-chat-message" key={index}>
                      <div>
                        <strong>{message.playerName}</strong>
                        <time dateTime={new Date(message.timestamp).toISOString()}>
                          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </div>
                      <p>{message.message}</p>
                    </div>
                  ))}
                  {!gameState.chatMessages?.length && <p>No messages yet.</p>}
                </div>
              </div>
              {isClueRound && (
                <p role="status">{canWrite ? 'Your turn. Give a one-word clue.' : `Waiting for ${currentTurnPlayer.name}’s clue.`}</p>
              )}
              {canWrite && (
                <form id="imposter-chat" onSubmit={handleSendChatMessage} className="online-compose">
                  <input type="text" aria-label={isClueRound ? 'Your clue' : 'Message'} value={chatInput}
                    onChange={event => setChatInput(event.target.value)} className="online-input"
                    placeholder={isClueRound ? 'One word' : 'Discuss the clues'} maxLength={isClueRound ? 50 : 300} />
                  {!isClueRound && <button type="submit" disabled={!isConnected || !chatInput.trim()} className="online-button">Send</button>}
                </form>
              )}
            </div>
          </section>
        )}

        {gamePhase === 'voting' && isInRound && (
          <section className="imposter-peek">
            <h2>Vote for the Imposter</h2>
            <div className="imposter-table-board online-panel">
              <p role="status">
                {myVote ? `You voted for ${roundPlayers.find(player => player.id === myVote)?.name ?? 'a player who left'}.`
                  : 'Who do you think got the imposter card?'}
              </p>
              <p>{gameState.voteSummary?.cast ?? 0} votes cast</p>
              <div className="online-panel" role="group" aria-label="Suspects">
                {roundPlayers.filter(player => player.id !== myId).map(player => (
                  <button key={player.id} type="button" className="online-button online-suspect" onClick={() => handleVote(player.id)}
                    disabled={Boolean(myVote) || !isConnected} aria-pressed={myVote === player.id}>
                    <ImposterPlayerIcon showPlaceholder />
                    <span>{player.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {gamePhase === 'results' && (
          <>
            <ImposterResults key={gameState.roundNumber} players={resultPlayers} imposterIndices={resultPlayers.map((_, index) => index)}
              secretWord={gameState.secretWord || roundRole?.secretWord} category={gameState.category} />
            <div className="imposter-table-board online-panel">
              <h3>Vote Tally</h3>
              <ul className="online-roster" role="list">
                {roundPlayers.map(player => {
                  const count = gameState.voteTally?.[player.id] ?? 0
                  return <li key={player.id}><span className="online-name">{player.name}</span><span>{count} {count === 1 ? 'vote' : 'votes'}</span></li>
                })}
              </ul>
              {isHost ? (
                <button type="button" className="online-button" onClick={() => handlePlayAgain(true)}>Change Category</button>
              ) : (
                <p className="online-status">Waiting for the host to start another round.</p>
              )}
            </div>
          </>
        )}

        {showSettings && gamePhase === 'lobby' && (
          <GameSettings
            onClose={handleCloseSettings}
            currentSettings={gameState}
            onUpdateSettings={handleUpdateSettings}
            playerCount={connectedCount}
          />
        )}
        {!showSettings && (hostAction || sendClue) && (
          <ImposterActionBar>
            {sendClue ? (
              <button type="submit" form="imposter-chat" className="imposter-action" disabled={!isConnected || !chatInput.trim()}>
                Send Clue
              </button>
            ) : (
              <button type="button" className="imposter-action" onClick={hostAction.onClick} disabled={!isConnected || hostAction.disabled}>
                {hostAction.label}
              </button>
            )}
          </ImposterActionBar>
        )}
      </div>
    </div>
  )
}

export default OnlineImposterGame
