import { WebSocketServer, WebSocket } from 'ws'
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { createMessageHandler } from './handlers/messageHandler.js'
import { relayDrawingLimit } from '../shared/onlineRelayRules.mjs'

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

const wss = new WebSocketServer({ server, maxPayload: relayDrawingLimit + 2048 })

function sendMessage(connectionId, message) {
  const ws = clients.get(connectionId)?.ws
  if (ws?.readyState !== WebSocket.OPEN) return
  if (ws.bufferedAmount > 2 * 1024 * 1024) {
    ws.terminate()
    return
  }
  ws.send(JSON.stringify(message))
}

function publishRoom(roomCode, excludePlayerId, draftUpdate) {
  const room = rooms.get(roomCode)
  if (!room) return
  for (const player of room.connectedPlayers()) {
    if (player.id !== excludePlayerId) {
      const message = draftUpdate && clients.get(player.connectionId)?.wordChainDraftEvents
        ? draftUpdate
        : { type: 'gameStateUpdate', roomState: room.getRoomState(player.id) }
      sendMessage(player.connectionId, message)
    }
  }
}

function removeFromRoom(room, playerId) {
  room.removePlayer(playerId)
  if (!room.players.size) {
    room.resetForNewGame()
    rooms.delete(room.code)
  } else {
    room.gameInstance.onPlayerRemoved?.(playerId)
    publishRoom(room.code)
  }
}

const handleMessage = createMessageHandler({ rooms, clients, publishRoom, sendMessage, removeFromRoom })

wss.on('connection', ws => {
  const connectionId = randomUUID()
  const client = { ws, roomCode: null, playerId: null, alive: true }
  clients.set(connectionId, client)
  ws.on('pong', () => { client.alive = true })

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      sendMessage(connectionId, { type: 'error', message: 'Invalid message format.' })
      return
    }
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
        : typeof message?.requestId === 'string'
          ? { type: 'actionResult', requestId: message.requestId.slice(0, 64), success: false, error: 'Unable to process this action.' }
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

const heartbeat = setInterval(() => {
  for (const client of clients.values()) {
    if (!client.alive) {
      client.ws.terminate()
    } else if (client.ws.readyState === WebSocket.OPEN) {
      client.alive = false
      client.ws.ping()
    }
  }
}, 15_000).unref()
wss.on('close', () => clearInterval(heartbeat))

server.listen(PORT, () => console.log(`WebSocket server ready for connections on port ${server.address().port}`))
