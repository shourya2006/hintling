const { test } = require('node:test')
const assert = require('node:assert')
const { topics } = require('../engine/topics')
const { setKnown, nextTopic } = require('../engine/roadmap')

test('the map only points at real topics, and has no loops', () => {
    const seen = new Set()
    let left = [...topics]
    while (left.length) {
        const ready = left.filter((t) => t.needs.every((id) => seen.has(id)))
        assert.ok(ready.length, `stuck on ${left.map((t) => t.id)}`)
        ready.forEach((t) => seen.add(t.id))
        left = left.filter((t) => !seen.has(t.id))
    }
    topics.forEach((t) => t.helps.forEach((id) => assert.ok(seen.has(id), id)))
    assert.strictEqual(topics.length, 27)
})

test('knowing a topic includes what it is built on', () => {
    assert.deepStrictEqual(setKnown([], 'window', true), ['arrays', 'pointers', 'window'])
})

test('unticking a topic unticks what sits on top of it', () => {
    const known = setKnown(setKnown([], 'dp2', true), 'window', true)
    assert.deepStrictEqual(setKnown(known, 'recursion', false), ['arrays', 'pointers', 'window'])
})

test('always suggests a topic you are ready for, until all are known', () => {
    let known = []
    const order = []
    while (nextTopic(known)) {
        const next = nextTopic(known)
        assert.ok(next.needs.every((id) => known.includes(id)))
        order.push(next.id)
        known = setKnown(known, next.id, true)
    }
    assert.strictEqual(order.length, 27)
    assert.strictEqual(order[0], 'arrays')
})
