import { createElement } from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import ImposterGame from './games/ImposterGame'
import OutlierGame from './games/OutlierGame'
import ClueCrewGame from './games/ClueCrewGame'
import DoodleRelayGame from './games/DoodleRelayGame'
import WordleGame from './games/WordleGame'
import WordHuntGame from './games/WordHuntGame'
import OnlineImposterGame from './games/OnlineImposterGame'
import OnlineDoodleRelayGame from './games/OnlineDoodleRelayGame'
import OnlineSketchPartyGame from './games/OnlineSketchPartyGame'
import OnlineWordleGame from './games/OnlineWordleGame'
import OnlineWordChainGame from './games/OnlineWordChainGame'
import OnlineWordHuntGame from './games/OnlineWordHuntGame'
import OnlineGameSelector from './components/online/OnlineGameSelector'
import GameMenu from './components/GameMenu'
import PassAndPlayHome from './components/PassAndPlayHome'

const modes = [
  { to: '/play', title: 'Pass & Play', cover: 'local', description: 'Play in the same room on one device.' },
  { to: '/online', title: 'Online', cover: 'online', description: 'Share a room code and play from anywhere.' },
]

function GameWrapper({ GameComponent }) {
  const navigate = useNavigate()
  return createElement(GameComponent, { onBack: () => navigate('/play') })
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<GameMenu title="Zavier’s Party Box" intro="Pick how you want to play." items={modes} home />} />
      <Route path="/play" element={<PassAndPlayHome />} />
      <Route path="/play/imposter" element={<GameWrapper GameComponent={ImposterGame} />} />
      <Route path="/play/wrong-answer" element={<GameWrapper GameComponent={OutlierGame} />} />
      <Route path="/play/clue-crew" element={<GameWrapper GameComponent={ClueCrewGame} />} />
      <Route path="/play/doodle-relay" element={<GameWrapper GameComponent={DoodleRelayGame} />} />
      <Route path="/play/wordle" element={<GameWrapper GameComponent={WordleGame} />} />
      <Route path="/play/word-hunt" element={<GameWrapper GameComponent={WordHuntGame} />} />
      <Route path="/online" element={<OnlineGameSelector />} />
      <Route path="/online/imposter" element={<OnlineImposterGame />} />
      <Route path="/online/imposter/:roomCode" element={<OnlineImposterGame />} />
      <Route path="/online/word-hunt" element={<OnlineWordHuntGame />} />
      <Route path="/online/word-hunt/:roomCode" element={<OnlineWordHuntGame />} />
      <Route path="/online/doodle-relay/:roomCode?" element={<OnlineDoodleRelayGame />} />
      <Route path="/online/sketch-party/:roomCode?" element={<OnlineSketchPartyGame />} />
      <Route path="/online/word-chain/:roomCode?" element={<OnlineWordChainGame />} />
      <Route path="/online/wordle/:roomCode?" element={<OnlineWordleGame />} />
    </Routes>
  )
}

export default App
