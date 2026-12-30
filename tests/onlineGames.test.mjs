import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { DoodleRelayGame } from '../server/games/DoodleRelayGame.js'
import { WordleGame } from '../server/games/WordleGame.js'
import { Room } from '../server/models/Room.js'
import { defaultRelaySettings, onlineRelayModes, planOnlineRelay } from '../shared/onlineRelayRules.mjs'
import { scoreWordleGuess } from '../shared/wordleRules.mjs'

const drawing = `data:image/webp;base64,${readFileSync(new URL('../client/src/games/doodle-relay/art/classic.webp', import.meta.url)).toString('base64')}`
const seam = `data:image/webp;base64,${readFileSync(new URL('../client/src/games/doodle-relay/art/duo.webp', import.meta.url)).toString('base64')}`
const players = count => Array.from({ length: count }, (_, id) => ({ id: String(id), name: `Player ${id + 1}` }))

function makeGame(Game, type, count, extra) {
  const room = new Room('TEST', type)
  const members = Array.from({ length: count }, (_, index) => room.addPlayer(String(index), `Player ${index + 1}`))
  const game = new Game(room, () => {}, extra)
  room.gameInstance = game
  room.startRound(members)
  return { room, game, ids: members.map(player => player.id) }
}

test('Wordle scores duplicate letters once and keeps both the answer and opponent guesses private', t => {
  assert.deepEqual(scoreWordleGuess('eerie', 'serve'), ['absent', 'correct', 'correct', 'absent', 'correct'])
  assert.deepEqual(scoreWordleGuess('array', 'carry'), ['present', 'present', 'correct', 'absent', 'correct'])
  const { room, game, ids: [host, guest] } = makeGame(WordleGame, 'wordle', 2, () => 'serve')
  const spectator = room.addPlayer('late', 'Spectator').id
  game.initializeGame()
  room.gamePhase = 'playing'
  game.onRoundStarted()
  t.after(() => game.resetGame())

  const submit = (player, word, attempt = 0, roundNumber = 1) => game.handleGameMessage(player, {
    type: 'submitGuess', word, attempt, roundNumber,
  })
  assert.equal(submit(host, 'zzzzz').success, false)
  assert.equal(submit(host, 'eerie').success, true)
  assert.equal(submit(host, 'serve', 0).success, false)
  assert.equal(submit(host, 'serve', 1, 0).success, false)
  assert.equal(submit(host, 'serve', 1).success, true)
  assert.equal(room.getRoomState(host).gameState.answer, undefined)
  assert.equal(room.getRoomState(guest).gameState.own.guesses.length, 0)
  assert.equal(room.getRoomState(spectator).gameState.own, undefined)
  assert.equal(JSON.stringify(room.getRoomState(guest)).includes('eerie'), false)

  assert.equal(submit(guest, 'serve').success, true)
  const { gamePhase, gameState } = room.getRoomState(host)
  assert.equal(gamePhase, 'results')
  assert.equal(gameState.answer, 'serve')
  assert.deepEqual(gameState.players.map(player => player.id), [guest, host])
  assert.equal(game.timer, null)
})

test('each Doodle Relay preset assigns at most one task per player and parallelizes independent chains', () => {
  const expected = {
    classic: ['drawing', 'guess', 'drawing', 'guess'],
    everyone: ['prompt', 'drawing', 'guess'],
    duo: ['drawing', 'guess', 'drawing', 'guess'],
    knockoff: ['drawing', 'redraw', 'redraw', 'redraw'],
    icebreaker: ['prompt', 'drawing'],
    exquisite: ['drawing', 'drawing', 'drawing'],
    sandwich: ['prompt', 'drawing', 'redraw', 'guess'],
  }
  for (const [mode, limits] of Object.entries(onlineRelayModes)) {
    const count = limits.maxPlayers ?? 4
    const { stages, chains } = planOnlineRelay(players(count), { ...defaultRelaySettings, mode })
    assert.deepEqual(stages.map(tasks => tasks[0].kind), expected[mode])
    for (const tasks of stages) {
      assert.equal(new Set(tasks.map(task => task.playerId)).size, tasks.length)
      assert.ok(tasks.every(task => chains[task.chainIndex]))
    }
    if (mode === 'everyone' || mode === 'exquisite' || mode === 'duo') {
      assert.ok(stages.every(tasks => tasks.length === count))
    }
  }
  const full = planOnlineRelay(players(5), { ...defaultRelaySettings, length: 'full' })
  assert.equal(full.stages.length, 5)
  assert.equal(new Set(full.stages.map(stage => stage.find(task => task.chainIndex === 0).playerId)).size, 5)
  const two = planOnlineRelay(players(2), defaultRelaySettings)
  assert.deepEqual(two.stages.map(stage => stage[0].kind), ['prompt', 'drawing', 'guess'])
})

test('Exquisite Corpse reveals only the seam during play and handles departures and late actions', t => {
  const { room, game, ids } = makeGame(DoodleRelayGame, 'doodle-relay', 3)
  game.updateSettings({ ...defaultRelaySettings, mode: 'exquisite' })
  game.initializeGame()
  room.gamePhase = 'playing'
  game.onRoundStarted()
  t.after(() => game.resetGame())
  const submit = (playerId, stage, value) => game.handleGameMessage(playerId, {
    type: 'submitRelayTurn', roundNumber: 1, stage, value,
  })

  for (const id of ids) assert.equal(submit(id, 0, { image: drawing, seam }).success, true)
  assert.equal(room.getRoomState(ids[1]).gameState.task.drawing, seam)
  assert.equal(JSON.stringify(room.getRoomState(ids[1])).includes(drawing), false)
  assert.equal(submit(ids[1], 0, null).success, false)
  assert.equal(submit(ids[1], 1, { image: 'data:text/html;base64,AAAA', seam }).success, false)

  const activeDeadline = game.endsAt
  game.endsAt = Date.now() - 1
  assert.equal(submit(ids[1], 1, null).success, false)
  game.endsAt = activeDeadline
  room.removePlayer(ids[0])
  game.onPlayerRemoved(ids[0])
  for (const stage of [1, 2]) {
    for (const id of ids.slice(1)) assert.equal(submit(id, stage, null).success, true)
  }
  const { gamePhase, gameState } = room.getRoomState(ids[1])
  assert.equal(gamePhase, 'results')
  assert.deepEqual(gameState.album.entries.map(entry => entry.part), ['Head', 'Body', 'Feet'])
  assert.equal(gameState.album.entries[0].value, drawing)
  assert.equal('seam' in gameState.album.entries[0], false)
  assert.equal(game.timer, null)
})

async function startServer(t) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server/server.js', import.meta.url))], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(() => child.kill())
  let log = ''
  child.stdout.on('data', chunk => { log += chunk })
  child.stderr.on('data', chunk => { log += chunk })
  for (let i = 0; i < 100; i++) {
    const port = /ready for connections on port (\d+)/.exec(log)?.[1]
    if (port) return `ws://127.0.0.1:${port}`
    if (child.exitCode !== null) break
    await sleep(25)
  }
  throw new Error(`Test server did not start: ${log}`)
}

async function openClient(t, url) {
  const socket = new WebSocket(url)
  t.after(() => socket.close())
  const messages = []
  socket.addEventListener('message', event => messages.push(JSON.parse(event.data)))
  async function waitFor(filter, since = 0) {
    for (let i = 0; i < 200; i++) {
      const result = messages.slice(since).find(filter)
      if (result) return result
      await sleep(20)
    }
    throw new Error(`Expected message missing. Recent message types: ${messages.slice(-8).map(item => item.type).join(', ')}`)
  }
  await waitFor(message => message.type === 'connected')
  return {
    socket,
    send: message => socket.send(JSON.stringify(message)),
    waitFor,
    count: () => messages.length,
    state: (filter, since) => waitFor(message => message.roomState && filter(message.roomState), since).then(message => message.roomState),
  }
}

test('WebSocket rooms accept online settings, hide submissions, restore a session and reveal both albums', { timeout: 15_000 }, async t => {
  const url = await startServer(t)
  const host = await openClient(t, url)
  host.send({ type: 'createRoom', gameType: 'doodle-relay', playerName: 'Host', playerIcon: '🦊' })
  const room = (await host.waitFor(message => message.type === 'roomCreated')).roomState
  const guest = await openClient(t, url)
  guest.send({ type: 'joinRoom', expectedGameType: 'doodle-relay', roomCode: room.code, playerName: 'Guest', playerIcon: 'unsupported' })
  await guest.waitFor(message => message.type === 'error' && /avatar picker/.test(message.message))
  guest.send({ type: 'joinRoom', expectedGameType: 'doodle-relay', roomCode: room.code, playerName: 'Guest', playerIcon: '🐙' })
  const joined = await guest.waitFor(message => message.type === 'roomJoined')
  assert.deepEqual(joined.roomState.players.map(player => player.icon), ['🦊', '🐙'])
  guest.send({ type: 'updateProfile', playerName: 'New Guest', playerIcon: '🐸' })
  await host.state(state => state.players.some(player => player.id === joined.playerId && player.name === 'New Guest' && player.icon === '🐸'))
  host.send({ type: 'updateGameSettings', settings: { ...defaultRelaySettings, drawingSeconds: 30 } })
  await guest.state(state => state.gameState.settings.drawingSeconds === 30)
  host.send({ type: 'startGame' })
  const started = await guest.state(state => state.gameState.task?.kind === 'prompt')
  assert.deepEqual(started.roundPlayers.map(player => player.icon), ['🦊', '🐸'])
  guest.send({ type: 'updateProfile', playerName: 'New Guest', playerIcon: null })
  await guest.waitFor(message => message.type === 'error' && /in the lobby/.test(message.message))
  const submit = (client, stage, value) => client.send({ type: 'submitRelayTurn', roundNumber: 1, stage, value })
  submit(host, 0, 'Blue elephant')
  const waiting = await guest.state(state => state.gameState.completedCount === 1)
  assert.equal(JSON.stringify(waiting).includes('Blue elephant'), false)
  submit(guest, 0, 'Red bicycle')
  const [hostDraw, guestDraw] = await Promise.all([host, guest].map(client => client.state(state => state.gameState.stage === 1)))
  assert.equal(hostDraw.gameState.task.prompt, 'Red bicycle')
  assert.equal(guestDraw.gameState.task.prompt, 'Blue elephant')

  guest.socket.close()
  const reconnected = await openClient(t, url)
  reconnected.send({ type: 'reconnectToRoom', expectedGameType: 'doodle-relay', roomCode: room.code, reconnectToken: joined.reconnectToken })
  const resumed = await reconnected.waitFor(message => message.type === 'reconnected')
  assert.equal(resumed.playerId, joined.playerId)
  assert.equal(resumed.roomState.players.find(player => player.id === joined.playerId).icon, '🐸')
  assert.equal(resumed.roomState.gameState.task.prompt, 'Blue elephant')

  submit(host, 1, { image: drawing, seam: null })
  submit(reconnected, 1, null)
  await reconnected.state(state => state.gameState.stage === 2 && state.gameState.task?.drawing === drawing)
  submit(host, 2, 'No clue')
  submit(reconnected, 2, 'A bicycle')
  const results = await host.state(state => state.gamePhase === 'results')
  assert.equal(results.gameState.album.count, 2)
  assert.equal(results.gameState.album.prompt, 'Blue elephant')

  host.send({ type: 'showRelayAlbum', roundNumber: 1, index: 1 })
  await reconnected.state(state => state.gameState.album?.prompt === 'Red bicycle')
  host.send({ type: 'playAgain' })
  const lobby = await reconnected.state(state => state.gamePhase === 'lobby' && state.roundPlayers.length === 0 && state.gameState.roundNumber === 1)
  assert.equal(lobby.gameState.settings.drawingSeconds, 30)
})

test('Wordle rooms keep the race private over WebSockets and finish when a remaining opponent leaves', { timeout: 15_000 }, async t => {
  const url = await startServer(t)
  const host = await openClient(t, url)
  host.send({ type: 'createRoom', gameType: 'wordle', playerName: 'Host' })
  const { roomState: room, playerId } = await host.waitFor(message => message.type === 'roomCreated')
  const guest = await openClient(t, url)
  guest.send({ type: 'joinRoom', expectedGameType: 'wordle', roomCode: room.code, playerName: 'Guest' })
  await host.state(state => state.players.length === 2)
  host.send({ type: 'startGame' })
  await guest.state(state => state.gamePhase === 'playing')

  for (const [attempt, word] of ['crane', 'slate', 'drink', 'mount', 'black', 'fruit'].entries()) {
    const requestId = `guess-${attempt}`
    host.send({ type: 'submitGuess', word, roundNumber: 1, attempt, requestId })
    assert.equal((await host.waitFor(message => message.requestId === requestId)).success, true)
    const hostState = await host.state(state => state.gameState.own?.guesses.length === attempt + 1)
    const guestState = await guest.state(state => state.gameState.players?.some(player => player.id === playerId && player.attempts === attempt + 1))
    assert.equal(guestState.gameState.answer, undefined)
    assert.equal(guestState.gameState.own.guesses.length, 0)
    assert.equal(JSON.stringify(guestState).includes(word), false)
    if (hostState.gameState.own.status === 'solved') break
  }

  guest.send({ type: 'leaveRoom' })
  const results = await host.state(state => state.gamePhase === 'results')
  assert.match(results.gameState.answer, /^[a-z]{5}$/)
  assert.equal(results.gameState.players.find(player => player.name === 'Guest').status, 'left')
  host.send({ type: 'playAgain' })
  await host.state(state => state.gamePhase === 'lobby' && state.players.length === 1)
})
