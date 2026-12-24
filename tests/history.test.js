const { test } = require('node:test')
const assert = require('node:assert')
const { addEvent, findOutcome } = require('../engine/history')

const NOON = new Date(2026, 11, 24, 12).getTime()
const MINUTE = 60000
const play = (...types) => types.reduce((lst, type, i) => addEvent(lst, { type, place: 'LeetCode', problem: 'Two Sum', text: `hint ${i}` }, NOON + i * MINUTE), [])

test('knows if it was solved alone, with hints, or by seeing the answer', () => {
    assert.strictEqual(findOutcome(play('open')[0]), 'open')
    assert.strictEqual(findOutcome(play('open', 'solved')[0]), 'alone')
    assert.strictEqual(findOutcome(play('hint', 'hint', 'solved')[0]), 'hints')
    assert.strictEqual(findOutcome(play('hint', 'answer', 'solved')[0]), 'answer')
    assert.strictEqual(findOutcome(play('solved', 'answer')[0]), 'alone')
    assert.strictEqual(findOutcome(play('solved', 'hint')[0]), 'alone')
})

test('one entry for each question and day, newest first, and no repeated hints', () => {
    let lst = play('hint')
    lst = addEvent(lst, { type: 'hint', place: 'LeetCode', problem: 'Two Sum', text: 'hint 0' }, NOON + MINUTE)
    assert.strictEqual(lst[0].hints.length, 1)
    lst = addEvent(lst, { type: 'open', place: 'Practice', problem: 'Fewest coins' }, NOON + 2 * MINUTE)
    lst = addEvent(lst, { type: 'open', place: 'LeetCode', problem: 'Two Sum' }, NOON + 24 * 60 * MINUTE)
    assert.deepStrictEqual(lst.map((ele) => ele.name), ['Two Sum', 'Fewest coins', 'Two Sum'])
    lst = addEvent(lst, { type: 'hint', place: 'VS Code', problem: null, text: 'x' }, NOON)
    assert.strictEqual(lst[0].name, 'Something in VS Code')
})

test('keeps the last 300 questions', () => {
    let lst = []
    for (let i = 0; i < 320; i++) {
        lst = addEvent(lst, { type: 'open', place: 'LeetCode', problem: `Q${i}` }, NOON + i)
    }
    assert.strictEqual(lst.length, 300)
    assert.strictEqual(lst[0].name, 'Q319')
})
