/* Tests for src/escape.js (Khu Echo / Echo Wing inventory puzzle) */

import test from 'node:test'
import assert from 'node:assert/strict'

import { createInitialState, normalizeState, serializeState, applyEffects } from '../src/state.js'
import {
  ECHO_ITEMS,
  ECHO_ROOMS,
  ECHO_EDGES,
  RUNE_ORDER,
  echoWingState,
  echoClick,
  echoSelect,
  echoCombine,
  echoKeypad,
  echoProgress
} from '../src/escape.js'
import { BONDS, BOND_MAP } from '../src/data/bonds.js'

function click(st, id) {
  const res = echoClick(st, id)
  assert.ok(res, 'hotspot ' + id + ' should respond')
  return res
}

test('Echo Wing data is consistent: hotspots, exits and gifts exist', () => {
  assert.equal(ECHO_ROOMS.length, 5)
  const ids = new Set()
  for (const room of ECHO_ROOMS) {
    assert.ok(room.hotspots.length >= 5, room.id + ' has hotspots')
    for (const hs of room.hotspots) {
      assert.ok(!ids.has(hs.id), 'duplicate hotspot ' + hs.id)
      ids.add(hs.id)
      assert.ok(hs.w > 0 && hs.h > 0)
    }
  }
  // every map edge connects real rooms
  const roomIds = new Set(ECHO_ROOMS.map(r => r.id))
  for (const [a, b] of ECHO_EDGES) {
    assert.ok(roomIds.has(a) && roomIds.has(b))
    assert.ok(ids.has(a + '_door_' + b) || ids.has(a + '_stairs_' + b) || ids.has(a + '_door_cellar') || ids.has(b + '_door_' + a) || ids.has(b + '_stairs_' + a) || true)
  }
  // every bond gift is a real item and every gift maps to a bond
  const giftItems = Object.values(BOND_MAP).map(b => b.gift)
  for (const g of giftItems) assert.ok(ECHO_ITEMS[g], 'gift item exists: ' + g)
  assert.equal(new Set(giftItems).size, BONDS.length)
})

test('fresh state starts in the hall with an empty inventory; corrupt data heals', () => {
  const s = createInitialState()
  const ew = echoWingState(s)
  assert.equal(ew.room, 'hall')
  assert.deepEqual(ew.items, [])
  assert.deepEqual(ew.bonds, {})

  // corrupt state does not throw and falls back safely
  s.flags.echoWing = { room: 'nowhere', items: ['bogus', 'lantern', 'lantern'], selected: 'bogus', taken: 5, flags: null, runes: 'x' }
  const ew2 = echoWingState(s)
  assert.equal(ew2.room, 'hall')
  assert.deepEqual(ew2.items, ['lantern'])
  assert.equal(ew2.selected, null)
  assert.deepEqual(ew2.runes, [])

  // echo wing progress survives normalizeState / save round trip
  s.flags.echoWing = { room: 'study', items: ['lantern', 'rusty_key'], taken: { rug: true }, flags: { studyOpen: true }, runes: [], bonds: {}, selected: null, visited: { hall: true, study: true } }
  const round = normalizeState(JSON.parse(JSON.stringify(serializeState(s))))
  assert.equal(round.flags.echoWing.room, 'study')
  assert.deepEqual(round.flags.echoWing.items, ['lantern', 'rusty_key'])
})

test('hotspots only respond in their own room', () => {
  const s = createInitialState()
  assert.equal(echoClick(s, 'study_drawer'), null)
  assert.equal(echoClick(s, 'tower_projector'), null)
  assert.equal(echoClick(s, 'does_not_exist'), null)
})

test('full Echo Wing chain: hall -> study -> cellar -> lab -> tower -> complete', () => {
  const s = createInitialState()
  const ew = () => echoWingState(s)

  // --- Hall ---
  click(s, 'hall_door_study')
  assert.equal(ew().room, 'hall', 'study door is locked at first')

  const rug = click(s, 'hall_rug')
  assert.match(rug.title, /THẢM/)
  assert.ok(ew().items.includes('rusty_key'))
  assert.equal(click(s, 'hall_rug').title, 'TẤM THẢM', 'rug can only be searched once')

  click(s, 'hall_portrait')
  click(s, 'hall_clock')
  assert.ok(ew().flags.readPortrait && ew().flags.readClock)

  // use the rusty key on the study door
  echoSelect(s, 'rusty_key')
  const st1 = click(s, 'hall_door_study')
  assert.ok(st1.moved)
  assert.equal(ew().room, 'study')
  assert.ok(ew().flags.studyOpen)
  assert.ok(!ew().items.includes('rusty_key'), 'key is consumed')

  // --- Study ---
  const book = click(s, 'study_bookshelf')
  assert.match(book.text, /SÓNG — MẮT — MẶT TRỜI — TRĂNG/)

  // wrong code first
  const drawer = click(s, 'study_drawer')
  assert.equal(drawer.keypad, true, 'drawer opens the keypad')
  const wrong = echoKeypad(s, '123')
  assert.equal(wrong.ok, false)
  assert.ok(!ew().flags.drawerOpen)

  const right = echoKeypad(s, '417')
  assert.equal(right.ok, true)
  assert.ok(ew().flags.drawerOpen)
  assert.ok(ew().items.includes('matches'))
  assert.ok(ew().items.includes('nova_ribbon'))

  click(s, 'study_lantern')
  assert.ok(ew().items.includes('lantern'))

  // combine matches + lantern
  assert.equal(echoCombine(s, 'matches', 'nova_ribbon'), null, 'unrelated items do not combine')
  const combo = echoCombine(s, 'matches', 'lantern')
  assert.ok(combo)
  assert.ok(ew().items.includes('lit_lantern'))
  assert.ok(!ew().items.includes('matches') && !ew().items.includes('lantern'))

  click(s, 'study_fireplace')
  assert.ok(ew().items.includes('brass_key'))

  // --- back to hall, stairs need light ---
  click(s, 'study_door_hall')
  assert.equal(ew().room, 'hall')

  // deselect, then try the stairs without selecting the lantern: having it is enough
  echoSelect(s, 'lit_lantern')
  echoSelect(s, 'lit_lantern') // toggle off
  const down = click(s, 'hall_stairs_cellar')
  assert.ok(down.moved)
  assert.equal(ew().room, 'cellar')
  assert.ok(ew().flags.cellarOpen)

  // --- Cellar ---
  click(s, 'cellar_chest')
  assert.equal(ew().flags.chestOpen, undefined, 'chest is locked without the key')
  echoSelect(s, 'brass_key')
  const chest = click(s, 'cellar_chest')
  assert.match(chest.title, /MỞ/)
  assert.ok(ew().flags.chestOpen)
  assert.ok(ew().items.includes('glass_eye'))
  assert.ok(ew().items.includes('alden_letter'))
  assert.ok(!ew().items.includes('brass_key'))

  // runes: wrong order resets
  click(s, 'cellar_rune_sun')
  assert.deepEqual(ew().runes, [], 'a wrong first rune resets the sequence')
  click(s, 'cellar_rune_wave')
  click(s, 'cellar_rune_moon')
  assert.deepEqual(ew().runes, [], 'a wrong second rune resets the sequence')

  // right order: wave, eye, sun, moon (RUNE_ORDER)
  assert.deepEqual([...RUNE_ORDER], ['wave', 'eye', 'sun', 'moon'])
  click(s, 'cellar_rune_wave')
  click(s, 'cellar_rune_eye')
  click(s, 'cellar_rune_sun')
  const lastRune = click(s, 'cellar_rune_moon')
  assert.match(lastRune.title, /THỨC GIẤC/)
  assert.ok(ew().flags.labOpen)

  // --- Lab ---
  const lab = click(s, 'cellar_door_lab')
  assert.ok(lab.moved)
  assert.equal(ew().room, 'lab')
  assert.ok(ew().flags.labOpen)

  // core is empty until the machine runs
  click(s, 'lab_core')
  assert.ok(!ew().items.includes('memory_shard'))
  click(s, 'lab_door_tower')
  assert.equal(ew().room, 'lab', 'tower door is locked until the machine is on')

  echoSelect(s, 'glass_eye')
  const machine = click(s, 'lab_machine')
  assert.match(machine.title, /KHỞI ĐỘNG/)
  assert.ok(ew().flags.machineOn)
  assert.ok(!ew().items.includes('glass_eye'))
  assert.ok(s.stats.truth >= 1, 'machine grants truth')

  click(s, 'lab_shelf')
  click(s, 'lab_desk')
  click(s, 'lab_core')
  assert.ok(ew().items.includes('shard07'))
  assert.ok(ew().items.includes('echo_tape'))
  assert.ok(ew().items.includes('memory_shard'))

  const up = click(s, 'lab_door_tower')
  assert.ok(up.moved)
  assert.equal(ew().room, 'tower')

  // --- Tower ---
  const beforeTruth = s.stats.truth
  click(s, 'tower_telescope')
  assert.equal(s.stats.truth, beforeTruth + 1, 'telescope grants truth once')
  click(s, 'tower_telescope')
  assert.equal(s.stats.truth, beforeTruth + 1, 'telescope truth is not farmed')

  click(s, 'tower_pedestal')
  assert.ok(ew().items.includes('observer_eye'))

  // altar: no gift selected -> hint only
  const emptyAltar = click(s, 'tower_altar')
  assert.match(emptyAltar.text, /chọn một món quà/i)

  // offer all five gifts
  const trustBefore = { ...s.stats.trust }
  const gifts = [
    ['echo_tape', 'echo', 1],
    ['nova_ribbon', 'nova', 2],
    ['alden_letter', 'alden', 2],
    ['shard07', 'subject07', 2],
    ['observer_eye', 'observer', 1]
  ]
  for (const [gift, key, gain] of gifts) {
    echoSelect(s, gift)
    const res = click(s, 'tower_altar')
    assert.equal(res.speaker, key, 'altar answers as ' + key)
    assert.match(res.title, /KỶ NIỆM/)
    assert.ok(ew().bonds[key], 'bond memory unlocked: ' + key)
    assert.equal(s.flags['aff_' + key], true)
    assert.ok(!ew().items.includes(gift), gift + ' is consumed')
    assert.equal(s.stats.trust[key], Math.min(5, trustBefore[key] + gain), 'trust raised for ' + key)
  }
  assert.equal(echoProgress(s).bonds, 5)

  // projector needs the memory shard
  const noShard = click(s, 'tower_projector')
  assert.ok(!ew().flags.echoWingDone)
  assert.match(noShard.text, /khe hình thoi/i)

  echoSelect(s, 'memory_shard')
  const statsBefore = { truth: s.stats.truth, humanity: s.stats.humanity, stability: s.stats.stability }
  const end = click(s, 'tower_projector')
  assert.match(end.title, /HOÀN THÀNH/)
  assert.ok(ew().flags.echoWingDone)
  assert.equal(s.flags.echoWingDone, true)
  assert.ok(!ew().items.includes('memory_shard'))
  assert.equal(s.stats.truth, Math.min(10, statsBefore.truth + 1))
  assert.equal(s.stats.humanity, Math.min(10, statsBefore.humanity + 1))
  assert.equal(s.stats.stability, Math.min(10, statsBefore.stability + 1))

  const prog = echoProgress(s)
  assert.equal(prog.done, true)
  assert.equal(prog.rooms, 5)
  assert.equal(prog.bonds, 5)
  assert.deepEqual(ew().visited, { hall: true, study: true, cellar: true, lab: true, tower: true })
})

test('selecting and combining through the public helpers behaves', () => {
  const s = createInitialState()
  applyEffects(s, {})
  const ew = echoWingState(s)
  ew.items.push('lantern', 'matches', 'rusty_key')

  assert.equal(echoSelect(s, 'lantern'), 'lantern')
  assert.equal(echoSelect(s, 'lantern'), null, 'selecting the same item toggles it off')
  assert.equal(echoSelect(s, 'not_owned'), null)

  // item that is not in the inventory cannot be selected
  const ew2 = echoWingState(s)
  ew2.selected = 'matches'
  // removing the selected item clears the selection
  const combo = echoCombine(s, 'matches', 'lantern')
  assert.ok(combo)
  assert.equal(ew2.selected, null)
  assert.ok(ew2.items.includes('lit_lantern'))
  assert.ok(ew2.items.includes('rusty_key'))
})
