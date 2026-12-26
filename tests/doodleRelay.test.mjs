import assert from 'node:assert/strict'
import test from 'node:test'
import { drawDoodleRelayPrompt } from '../client/src/game-data/doodleRelayPrompts.js'
import { guardDrawingEdges } from '../client/src/games/doodle-relay/drawingEdgeGuard.js'
import { createRelayRound, finishRelayTurn, getRelayTurn } from '../client/src/games/doodle-relay/relayRound.js'

const makePlayers = count => Array.from({ length: count }, (_, index) => ({ name: `Player ${index + 1}` }))
const submit = (round, value) => finishRelayTurn({ ...round, view: 'turn' }, value)

test('the drawing edge guard cancels edge touches and leaves controls and center touches alone', () => {
  let listener
  const screen = {
    ownerDocument: { documentElement: { clientWidth: 390 } },
    addEventListener(type, callback, options) {
      assert.equal(type, 'touchstart')
      assert.equal(options.passive, false)
      listener = callback
    },
    removeEventListener(type, callback) {
      assert.equal(type, 'touchstart')
      assert.equal(callback, listener)
      listener = null
    },
  }
  const release = guardDrawingEdges(screen)
  function touchAt(clientX, target = {}, cancelable = true) {
    let prevented = false
    listener({ changedTouches: [{ clientX }], cancelable, target, preventDefault() { prevented = true } })
    return prevented
  }

  assert.equal(touchAt(3), true)
  assert.equal(touchAt(388), true)
  assert.equal(touchAt(195), false)
  assert.equal(touchAt(3, { closest: selector => selector.includes('button') }), false)
  assert.equal(touchAt(3, {}, false), false)
  release()
  assert.equal(listener, null)
})

test('Classic keeps one generated chain and alternates once through the table', () => {
  let round = createRelayRound(makePlayers(5), 'classic', 'quick')
  const prompt = round.chains[0].prompt
  assert.ok(prompt)
  assert.deepEqual(round.chains, [{ prompt, entries: [] }])
  assert.equal(finishRelayTurn(round, 'Hidden'), round)

  for (let index = 0; index < 5; index++) {
    const kind = index % 2 === 0 ? 'drawing' : 'guess'
    assert.deepEqual(getRelayTurn(round), { playerIndex: index, chainIndex: 0, kind })
    round = submit(round, kind === 'drawing' ? null : `Guess ${index}`)
  }

  assert.equal(round.view, 'ready')
  assert.equal(getRelayTurn(round), null)
  assert.equal(round.chains[0].entries.length, 5)
  assert.notEqual(drawDoodleRelayPrompt([prompt]), prompt)
})

test('Doodle Duo swaps two players across four distinct prompts and reveals only at the end', () => {
  let round = createRelayRound(makePlayers(4), 'duo', 'quick')
  const prompts = round.chains.map(({ prompt }) => prompt)
  assert.equal(round.players.length, 2)
  assert.equal(prompts.length, 4)
  assert.equal(new Set(prompts).size, 4)
  assert.ok(prompts.every(Boolean))

  const drawers = []
  for (const [index, prompt] of prompts.entries()) {
    const drawer = index % 2
    assert.equal(round.view, 'handoff')
    assert.deepEqual(getRelayTurn(round), { kind: 'drawing', playerIndex: drawer, chainIndex: index })
    drawers.push(drawer)
    round = submit(round, `Drawing ${index + 1}`)
    assert.equal(round.view, 'handoff')
    assert.deepEqual(getRelayTurn(round), { kind: 'guess', playerIndex: 1 - drawer, chainIndex: index })
    round = submit(round, `Guess ${index + 1}`)
    assert.deepEqual(round.chains[index], {
      prompt,
      entries: [
        { kind: 'drawing', value: `Drawing ${index + 1}`, playerIndex: drawer },
        { kind: 'guess', value: `Guess ${index + 1}`, playerIndex: 1 - drawer },
      ],
    })
  }
  assert.deepEqual(drawers, [0, 1, 0, 1])
  assert.equal(round.view, 'ready')
  assert.equal(getRelayTurn(round), null)
  const replay = createRelayRound(round.players, 'duo', 'quick', prompts)
  assert.ok(replay.chains.every(({ prompt }) => !prompts.includes(prompt)))
})

for (const length of ['quick', 'full']) {
  test(`Everyone Starts ${length} rotates each player's prompt and gives every player one turn per pass`, () => {
    for (let count = 4; count <= 10; count++) {
      let round = createRelayRound(makePlayers(count), 'everyone', length)
      const prompts = []
      for (let owner = 0; owner < count; owner++) {
        assert.deepEqual(getRelayTurn(round), { playerIndex: owner, chainIndex: owner, kind: 'prompt' })
        const prompt = owner === 0 ? 'A custom prompt' : drawDoodleRelayPrompt(prompts)
        assert.ok(!prompts.includes(prompt))
        prompts.push(prompt)
        round = submit(round, prompt)
      }

      const passes = length === 'quick' ? 2 : count - 1
      assert.equal(round.passCount, passes)
      for (let pass = 1; pass <= passes; pass++) {
        const kind = pass % 2 === 1 ? 'drawing' : 'guess'
        for (let player = 0; player < count; player++) {
          const owner = (player + count - pass) % count
          assert.equal(round.view, 'handoff')
          assert.deepEqual(getRelayTurn(round), { playerIndex: player, chainIndex: owner, kind, pass })
          assert.equal(round.chains[owner].entries.length, pass - 1)
          round = submit(round, `${kind} by ${player}`)
        }
      }

      assert.equal(round.view, 'ready')
      assert.equal(getRelayTurn(round), null)
      for (const [owner, chain] of round.chains.entries()) {
        assert.equal(chain.prompt, prompts[owner])
        assert.deepEqual(chain.entries.map(entry => entry.playerIndex),
          Array.from({ length: passes }, (_, index) => (owner + index + 1) % count))
      }
    }
  })
}
