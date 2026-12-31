import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { DoodleRelayGame } from '../server/games/DoodleRelayGame.js'
import { SketchPartyGame } from '../server/games/SketchPartyGame.js'
import { WordChainGame } from '../server/games/WordChainGame.js'
import { WordleGame } from '../server/games/WordleGame.js'
import { Room } from '../server/models/Room.js'
import { toAnimalCharacter } from '../shared/animalCharacters.mjs'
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

test('Sketch Party times out, scores only once per guesser and skips a drawer who leaves', t => {
  const { room, game, ids: [first, second, third] } = makeGame(SketchPartyGame, 'sketch-party', 3)
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  game.initializeGame()
  game.deck.unshift('paper airplane')
  room.gamePhase = 'playing'
  game.onRoundStarted()
  t.after(() => game.resetGame())

  const choices = game.getPublicGameState(first).options
  assert.equal(choices.length, 3)
  assert.equal(game.getPublicGameState(second).options, undefined)
  t.mock.timers.tick(12_000)
  const prompt = game.getPublicGameState(first).answer
  assert.equal(prompt, choices[0])
  assert.equal(game.getPublicGameState(third).answer, undefined)
  assert.equal(game.getPublicGameState(first).hint, undefined)
  assert.equal(game.getPublicGameState(third).hint, '_____ ________')
  const guess = { guessFor: { match: 1, turn: 0 }, text: prompt }
  assert.equal(game.postChat(first, guess).success, false)
  assert.equal(game.postChat(second, guess).correct, true)
  assert.equal(game.postChat(second, guess).success, false)
  assert.deepEqual(game.getPublicGameState(third).chat, [
    { id: 1, author: 'Player 1', kind: 'drawing', held: false },
    { id: 2, author: 'Player 2', kind: 'solved', held: false },
  ])
  assert.deepEqual(game.getPublicGameState(first).scores, { [first]: 50, [second]: 200, [third]: 0 })

  t.mock.timers.tick(19_999)
  assert.equal(game.getPublicGameState(third).hint, '_____ ________')
  const revealed = []
  for (const elapsed of [1, 20_000, 10_000]) {
    t.mock.timers.tick(elapsed)
    const hint = game.getPublicGameState(third).hint
    assert.equal(hint.length, prompt.length)
    const positions = [...hint].flatMap((letter, index) => letter !== '_' && letter !== ' ' ? [index] : [])
    assert.equal(positions.length, revealed.length + 1)
    assert.ok(revealed.every(index => positions.includes(index)))
    assert.ok(positions.every(index => hint[index] === prompt[index]))
    assert.equal(hint[5], ' ')
    revealed.splice(0, revealed.length, ...positions)
  }
  t.mock.timers.tick(10_000)
  assert.equal(game.getPublicGameState(third).stage, 'reveal')
  assert.equal(game.getPublicGameState(third).hint, undefined)
  assert.equal(game.getPublicGameState(third).answer, prompt)
  assert.equal(game.postChat(third, guess).success, false)
  t.mock.timers.tick(5_000)
  assert.equal(game.getPublicGameState(first).drawer, second)
  room.removePlayer(second)
  game.onPlayerRemoved(second)
  assert.equal(game.getPublicGameState(first).drawer, third)
  room.removePlayer(third)
  game.onPlayerRemoved(third)
  assert.equal(room.gamePhase, 'results')
  assert.equal(game.timer, null)
})

test('Sketch Party mixes in custom choices and cycles through short custom-only banks', t => {
  const { room, game, ids: [host, guest] } = makeGame(SketchPartyGame, 'sketch-party', 2)
  t.after(() => game.resetGame())
  game.shuffleArray = items => [...items]
  const prepared = game.prepareRound({ wordBank: { text: ' moon base, Moon-base, éclair, ,', customOnly: false } })
  assert.deepEqual(prepared.words, ['moon base', 'éclair'])
  game.initializeGame(prepared)
  room.gamePhase = 'playing'
  game.onRoundStarted()
  assert.deepEqual(game.getPublicGameState(host).options, ['moon base', 'airplane', 'alarm clock'])
  assert.equal(game.getPublicGameState(guest).options, undefined)
  assert.equal(game.handleGameMessage(host, { type: 'sketchChoose', match: 1, turn: 0, index: 0 }).success, true)
  game.advanceTurn()
  assert.equal(game.getPublicGameState(guest).options[0], 'éclair')

  game.initializeGame({ ...prepared, customOnly: true })
  game.onRoundStarted()
  for (const [turn, drawer, expected] of [[0, host, ['moon base', 'éclair']], [1, guest, ['éclair']], [2, host, ['moon base', 'éclair']]]) {
    assert.deepEqual(game.getPublicGameState(drawer).options, expected)
    assert.equal(game.handleGameMessage(drawer, { type: 'sketchChoose', match: 2, turn, index: 0 }).success, true)
    game.advanceTurn()
  }
})

test('Sketch Party streams live drawing, restores both roles and completes a private match', { timeout: 24_000 }, async t => {
  const url = await startServer(t)
  let drawer = await openClient(t, url)
  let guesser = await openClient(t, url)
  const gameType = 'sketch-party'

  drawer.send({ type: 'createRoom', gameType, playerName: 'Ink' })
  const host = await drawer.waitFor(message => message.type === 'roomCreated')
  const roomCode = host.roomState.code
  guesser.send({ type: 'joinRoom', roomCode, expectedGameType: gameType, playerName: 'Paper' })
  const guest = await guesser.waitFor(message => message.type === 'roomJoined')
  assert.equal(guest.roomState.gameState.chat, undefined)
  guesser.send({ type: 'sketchChat', text: 'Ready to draw!', requestId: 'lobby-chat' })
  assert.equal((await guesser.waitFor(message => message.requestId === 'lobby-chat')).success, false)
  drawer.send({ type: 'updateGameSettings', settings: { rounds: 1, drawingSeconds: 30 } })
  await guesser.state(room => room.gameState.settings.rounds === 1)
  const options = { text: 'tidal library, café robot', customOnly: true }
  guesser.send({ type: 'startGame', wordBank: options })
  await guesser.waitFor(message => message.type === 'error' && /Only the host/.test(message.message))
  drawer.send({ type: 'startGame', wordBank: { text: ' , ', customOnly: true } })
  await drawer.waitFor(message => message.type === 'error' && /at least one custom prompt/.test(message.message))
  drawer.send({ type: 'startGame', wordBank: options })
  const { gameState: choice } = await drawer.state(room => room.gameState.stage === 'choose')
  assert.deepEqual([...choice.options].sort(), ['café robot', 'tidal library'])
  const identity = { match: choice.match, turn: choice.turn }
  const waiting = await guesser.state(room => room.gameState.stage === 'choose')
  assert.equal(waiting.gameState.options, undefined)
  assert.equal(JSON.stringify(waiting).includes('café robot'), false)
  drawer.send({ type: 'sketchChoose', ...identity, index: 0 })
  await drawer.state(room => room.gameState.stage === 'draw' && room.gameState.answer === choice.options[0])
  const { gameState: watching } = await guesser.state(room => room.gameState.stage === 'draw')
  assert.equal(watching.answer, undefined)
  assert.equal(watching.options, undefined)
  assert.equal(watching.hint, choice.options[0].replace(/[^ ]/g, '_'))
  assert.deepEqual(watching.chat, [{ id: 1, author: 'Ink', kind: 'drawing', held: false }])

  drawer.send({ type: 'sketchChat', text: 'Starting the sketch!', requestId: 'drawer-chat' })
  assert.equal((await drawer.waitFor(message => message.requestId === 'drawer-chat')).success, false)

  const start = { kind: 'start', tool: 'pencil', color: '#231b22', size: 4, opacity: 100, point: { x: 20, y: 20 } }
  guesser.send({ type: 'sketchDraw', ...identity, operation: start, requestId: 'guest-draw' })
  assert.equal((await guesser.waitFor(message => message.requestId === 'guest-draw')).success, false)
  drawer.send({ type: 'sketchDraw', ...identity, operation: { ...start, point: { x: -1, y: 20 } }, requestId: 'invalid-point' })
  assert.equal((await drawer.waitFor(message => message.requestId === 'invalid-point')).success, false)
  drawer.send({ type: 'sketchDraw', ...identity, operation: start })
  drawer.send({ type: 'sketchDraw', ...identity, operation: { kind: 'extend', points: [{ x: 40, y: 80 }] } })
  const live = await guesser.waitFor(message => message.type === 'sketchDrawingUpdate' && message.revision === 2)
  assert.deepEqual(live.operation.points, [{ x: 40, y: 80 }])

  guesser.socket.close()
  guesser = await openClient(t, url)
  guesser.send({ type: 'reconnectToRoom', roomCode, expectedGameType: gameType, reconnectToken: guest.reconnectToken })
  const rejoined = await guesser.waitFor(message => message.type === 'reconnected')
  assert.equal(rejoined.playerId, guest.playerId)
  assert.equal(rejoined.roomState.gameState.answer, undefined)
  assert.equal(rejoined.roomState.gameState.hint, watching.hint)
  assert.deepEqual(rejoined.roomState.gameState.drawing.draft.points, [start.point, { x: 40, y: 80 }])
  assert.deepEqual(rejoined.roomState.gameState.chat, watching.chat)

  drawer.socket.close()
  drawer = await openClient(t, url)
  drawer.send({ type: 'reconnectToRoom', roomCode, expectedGameType: gameType, reconnectToken: host.reconnectToken })
  const restored = await drawer.waitFor(message => message.type === 'reconnected')
  assert.equal(restored.roomState.gameState.answer, choice.options[0])
  assert.equal(restored.roomState.gameState.drawing.revision, 2)
  for (const kind of ['finish', 'undo', 'redo']) drawer.send({ type: 'sketchDraw', ...identity, operation: { kind } })
  assert.equal((await guesser.waitFor(message => message.type === 'sketchDrawingUpdate' && message.revision === 5)).operation.kind, 'redo')

  const guessMessage = { type: 'sketchChat', guessFor: identity }
  guesser.send({ ...guessMessage, requestId: 'wrong', text: 'wrong guess' })
  assert.equal((await guesser.waitFor(message => message.requestId === 'wrong')).success, true)
  for (const player of [drawer, guesser]) {
    const update = await player.waitFor(message => message.type === 'sketchChatUpdate' && message.chat.at(-1)?.text === 'wrong guess')
    assert.equal(update.chat.at(-1).author, 'Paper')
  }
  await sleep(260)
  guesser.send({ ...guessMessage, requestId: 'correct', text: `  ${choice.options[0].toUpperCase()}  ` })
  assert.equal((await guesser.waitFor(message => message.requestId === 'correct')).correct, true)
  const { gameState: reveal } = await guesser.state(room => room.gameState.stage === 'reveal')
  assert.equal(reveal.answer, choice.options[0])
  assert.deepEqual(reveal.chat.map(message => message.text), [undefined, 'wrong guess', undefined])
  assert.deepEqual(reveal.chat.at(-1), { id: 3, author: 'Paper', kind: 'solved', held: false })
  assert.deepEqual(reveal.drawing.strokes[0].points, [start.point, { x: 40, y: 80 }])
  assert.equal(reveal.scores[host.playerId], 50)
  assert.ok(reveal.scores[guest.playerId] >= 100 && reveal.scores[guest.playerId] <= 200)

  await sleep(4300)
  const { gameState: second } = await guesser.state(room => room.gameState.stage === 'choose' && room.gameState.turn === 1)
  assert.equal(second.drawer, guest.playerId)
  assert.deepEqual(second.options, [choice.options[1]])
  guesser.send({ type: 'sketchChoose', match: second.match, turn: second.turn, index: 0 })
  const next = await drawer.state(room => room.gameState.turn === 1 && room.gameState.stage === 'draw')
  assert.deepEqual(next.gameState.chat.at(-1), { id: 4, author: 'Paper', kind: 'drawing', held: false })
  drawer.send({ type: 'sketchChat', guessFor: { match: second.match, turn: second.turn }, text: second.options[0] })
  await drawer.state(room => room.gameState.turn === 1 && room.gameState.stage === 'reveal')
  await sleep(4300)
  const { gameState: result } = await drawer.state(room => room.gamePhase === 'results')
  assert.ok(result.scores[guest.playerId] > reveal.scores[guest.playerId])
  assert.ok(result.scores[host.playerId] > reveal.scores[host.playerId])
  const afterResults = guesser.count()
  drawer.send({ type: 'playAgain' })
  await guesser.state(room => room.gamePhase === 'lobby' && room.gameState.settings.rounds === 1, afterResults)
})

test('WebSocket rooms accept online settings, hide submissions, restore a session and reveal both albums', { timeout: 15_000 }, async t => {
  const url = await startServer(t)
  const host = await openClient(t, url)
  host.send({ type: 'createRoom', gameType: 'doodle-relay', playerName: 'Host', playerIcon: '🦊' })
  const room = (await host.waitFor(message => message.type === 'roomCreated')).roomState
  const guest = await openClient(t, url)
  guest.send({ type: 'joinRoom', expectedGameType: 'doodle-relay', roomCode: room.code, playerName: 'Guest', playerIcon: 'animal:panda:bright:tuft:mint:unsupported' })
  await guest.waitFor(message => message.type === 'error' && /valid animal character/.test(message.message))
  guest.send({ type: 'joinRoom', expectedGameType: 'doodle-relay', roomCode: room.code, playerName: 'Guest', playerIcon: '🐙' })
  const joined = await guest.waitFor(message => message.type === 'roomJoined')
  assert.deepEqual(joined.roomState.players.map(player => player.icon), ['🦊', '🐙'])
  assert.equal(toAnimalCharacter(joined.roomState.players[1].icon), 'animal:frog:bright:none:classic:none')
  const customCharacter = 'animal:frog:sleepy:tuft:mint:glasses'
  guest.send({ type: 'updateProfile', playerName: 'New Guest', playerIcon: customCharacter })
  await host.state(state => state.players.some(player => player.id === joined.playerId && player.name === 'New Guest' && player.icon === customCharacter))
  host.send({ type: 'updateGameSettings', settings: { ...defaultRelaySettings, drawingSeconds: 30 } })
  await guest.state(state => state.gameState.settings.drawingSeconds === 30)
  host.send({ type: 'startGame' })
  const started = await guest.state(state => state.gameState.task?.kind === 'prompt')
  assert.deepEqual(started.roundPlayers.map(player => player.icon), ['🦊', customCharacter])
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
  assert.equal(resumed.roomState.players.find(player => player.id === joined.playerId).icon, customCharacter)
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

test('Word Chain gets harder after a full rotation and shortens only the unplayable prompt', t => {
  const { room, game, ids: [first, second, third] } = makeGame(WordChainGame, 'word-chain', 3)
  game.shuffleArray = options => options
  game.initializeGame()
  room.gamePhase = 'playing'
  game.onRoundStarted()
  t.after(() => game.resetGame())
  const state = () => room.getRoomState(first).gameState
  const act = (player, type, value, turn = state().turn) => game.handleGameMessage(player, {
    type, turn, roundNumber: 1, ...value,
  })
  const submit = (player, word) => act(player, 'submitWordChainWord', { word })
  const choose = (player, letter) => act(player, 'chooseWordChainLetter', { letter })

  assert.deepEqual(state().options, ['a', 'b', 'c'])
  assert.equal(choose(first, 'z').success, false)
  assert.equal(choose(second, 'a').success, false)
  assert.equal(choose(first, 'a').success, true)
  const startingDuration = state().duration
  assert.equal(submit(first, 'aplzzz').success, false)
  assert.equal(submit(first, 'Apple').success, true)
  assert.deepEqual(state().feedback, { kind: 'accepted', playerId: first, turn: state().turn - 1 })
  assert.equal(act(first, 'wordChainDraft', { word: 'stale' }, state().turn - 1).broadcast, false)
  assert.equal(state().prefix, 'e')
  assert.equal(state().duration, startingDuration)
  assert.equal(submit(second, 'entry').success, true)
  assert.equal(state().prefix, 'y')
  assert.equal(state().duration, startingDuration)

  // HT has no dictionary matches. The room still advances to the two-letter difficulty.
  assert.equal(submit(third, 'yacht').success, true)
  assert.equal(state().targetLength, 2)
  assert.equal(state().prefix, 't')
  assert.ok(state().duration < startingDuration)
  assert.equal(state().activePlayerId, first)
  assert.equal(submit(first, 'table').success, true)
  assert.equal(state().prefix, 'le')
  assert.equal(state().draft, 'le')
  assert.equal(act(second, 'wordChainDraft', { word: 'l' }).broadcast, false)
  assert.equal(state().draft, 'le')
  assert.equal(state().activePlayerId, second)
})

test('Word Chain auto-picks, resets on a timeout, retains used words and ends on elimination', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const { room, game, ids: [first, second] } = makeGame(WordChainGame, 'word-chain', 2)
  game.shuffleArray = options => options
  game.initializeGame()
  room.gamePhase = 'playing'
  game.onRoundStarted()
  t.after(() => game.resetGame())
  const state = () => room.getRoomState(first).gameState
  const submit = (player, word) => game.handleGameMessage(player, {
    type: 'submitWordChainWord', word, turn: state().turn, roundNumber: 1,
  })
  const tick = () => t.mock.timers.tick(state().duration)

  tick()
  assert.equal(state().prefix, 'a')
  assert.equal(state().feedback, undefined)
  assert.equal(state().lives[first], 3)
  assert.equal(submit(first, 'apple').success, true)
  assert.equal(submit(second, 'era').success, true)
  assert.equal(state().targetLength, 2)

  tick()
  assert.equal(state().lives[first], 2)
  assert.deepEqual(state().feedback, { kind: 'timeout', playerId: first, turn: state().turn - 1 })
  assert.equal(state().targetLength, 1)
  assert.equal(state().activePlayerId, first)
  assert.equal(state().options.length, 3)
  tick()
  assert.match(submit(first, 'APPLE').error, /already been played/)
  assert.equal(state().feedback, undefined)
  assert.equal(state().lastWord, 'era')

  tick()
  tick()
  tick()
  assert.equal(room.gamePhase, 'results')
  assert.equal(state().winnerId, second)
  assert.equal(state().lives[first], 0)
  assert.equal(game.timer, null)
})

test('Word Chain broadcasts live drafts, keeps invalid submissions private and supports room spectators', { timeout: 15_000 }, async t => {
  const url = await startServer(t)
  const host = await openClient(t, url)
  host.send({ type: 'createRoom', gameType: 'word-chain', playerName: 'Host' })
  const { roomState: room, playerId: hostId } = await host.waitFor(message => message.type === 'roomCreated')
  const guest = await openClient(t, url)
  guest.send({ type: 'joinRoom', expectedGameType: 'word-chain', roomCode: room.code, playerName: 'Guest', wordChainDraftEvents: true })
  const { playerId: guestId } = await guest.waitFor(message => message.type === 'roomJoined')
  host.send({ type: 'startGame' })
  const opening = await guest.state(state => state.gamePhase === 'playing')
  const [letter] = opening.gameState.options
  host.send({ type: 'chooseWordChainLetter', letter, roundNumber: 1, turn: opening.gameState.turn })
  const { gameState: turn } = await guest.state(state => state.gameState.prefix === letter)

  assert.equal(turn.draft, letter)

  const draft = `${letter}xyz`
  await host.state(state => state.gameState.turn === turn.turn)
  const hostBeforeDraft = host.count()
  host.send({ type: 'wordChainDraft', word: draft, roundNumber: 1, turn: turn.turn })
  const frame = await guest.waitFor(message => message.type === 'wordChainDraftUpdate' && message.draft === draft)
  assert.deepEqual(frame, { type: 'wordChainDraftUpdate', roomCode: room.code, roundNumber: 1, turn: turn.turn, draft })
  assert.equal(host.count(), hostBeforeDraft)
  const late = await openClient(t, url)
  late.send({ type: 'joinRoom', expectedGameType: 'word-chain', roomCode: room.code, playerName: 'Late' })
  const spectator = await late.waitFor(message => message.type === 'roomJoined')
  assert.equal(spectator.roomState.gameState.draft, draft)
  assert.equal(spectator.roomState.roundPlayers.some(player => player.id === spectator.playerId), false)
  const previous = guest.count()
  host.send({ type: 'submitWordChainWord', word: 'zzzzzzz', roundNumber: 1, turn: turn.turn, requestId: 'invalid-word' })
  const invalid = await host.waitFor(message => message.requestId === 'invalid-word')
  assert.equal(invalid.success, false)
  host.send({ type: 'wordChainDraft', word: '', roundNumber: 1, turn: turn.turn })
  host.send({ type: 'wordChainDraft', word: letter, roundNumber: 1, turn: turn.turn })
  await guest.waitFor(message => message.type === 'wordChainDraftUpdate' && message.draft === letter, previous)
  await late.state(state => state.gameState.draft === letter)
  assert.equal(guest.count(), previous + 1)

  host.send({ type: 'leaveRoom' })
  const result = await guest.state(state => state.gamePhase === 'results')
  assert.equal(result.gameState.winnerId, guestId)
  assert.equal(result.gameState.lives[hostId], 0)
})
