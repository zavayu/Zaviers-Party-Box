import { WebSocketServer, WebSocket } from 'ws'
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { createMessageHandler } from './handlers/messageHandler.js'

const PORT = process.env.PORT || 8080
const reconnectGraceMs = 30_000
const rooms = new Map()
const clients = new Map()

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'healthy', timestamp: new Date().toISOString() }))
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' })
  res.end('Not Found')
})

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 })

function sendMessage(connectionId, message) {
  const ws = clients.get(connectionId)?.ws
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message))
}

function publishRoom(roomCode) {
  const room = rooms.get(roomCode)
  if (!room) return
  for (const player of room.connectedPlayers()) {
    sendMessage(player.connectionId, { type: 'gameStateUpdate', roomState: room.getRoomState(player.id) })
  }
}

function removeFromRoom(room, playerId) {
  room.removePlayer(playerId)
  if (!room.players.size) {
    room.resetForNewGame()
    rooms.delete(room.code)
  } else {
    publishRoom(room.code)
  }
}

const handleMessage = createMessageHandler({ rooms, clients, publishRoom, sendMessage, removeFromRoom })

wss.on('connection', ws => {
  const connectionId = randomUUID()
  const client = { ws, roomCode: null, playerId: null }
  clients.set(connectionId, client)

  ws.on('message', data => {
    let message
    try {
      message = JSON.parse(data.toString())
    } catch {
      sendMessage(connectionId, { type: 'error', message: 'Invalid message format.' })
      return
    }
    try {
      handleMessage(connectionId, message)
    } catch (error) {
      console.error('Failed to handle game message:', error)
      sendMessage(connectionId, message?.type === 'submitWord'
        ? { type: 'wordResult', requestId: message.requestId, success: false, error: 'Unable to check this word.' }
        : { type: 'error', message: 'Unable to process this action.' })
    }
  })

  ws.on('close', () => {
    clients.delete(connectionId)
    const room = rooms.get(client.roomCode)
    const marker = room?.disconnectPlayer(client.playerId, connectionId)
    if (!marker) return
    publishRoom(room.code)
    setTimeout(() => {
      if (rooms.get(room.code) === room && room.players.get(client.playerId)?.disconnectMarker === marker) {
        removeFromRoom(room, client.playerId)
      }
    }, reconnectGraceMs).unref()
  })

  ws.on('error', error => console.error('WebSocket connection error:', error.message))
  sendMessage(connectionId, { type: 'connected' })
})

server.listen(PORT, () => console.log(`WebSocket server ready for connections on port ${PORT}`))
