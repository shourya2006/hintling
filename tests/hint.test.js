const { test } = require('node:test')
const assert = require('node:assert')
const { giveHint, describe, findInnerLoop } = require('../engine/hint')
const { findApp, findSite } = require('../engine/editors')
const { setKnown } = require('../engine/roadmap')

const SLOW = 'def twoSum(nums, target):\n    for i in range(len(nums)):\n        for j in range(i + 1, len(nums)):\n            if nums[i] + nums[j] == target and i != j:\n                return [i, j]'

test('finds the loop inside another loop, not two loops side by side', () => {
    assert.strictEqual(findInnerLoop(SLOW), 2)
    assert.strictEqual(findInnerLoop('for a in x:\n    pass\nfor b in x:\n    pass'), -1)
    assert.strictEqual(findInnerLoop('for a in x:\n\n    if a:\n        while a:\n            a -= 1'), 3)
})

test('the same code gets a different hint, based on what you know', () => {
    const seen = { place: 'LeetCode', problem: 'Two Sum', language: 'Python', code: SLOW, result: null }
    const first = giveHint(seen, setKnown([], 'arrays', true))
    const second = giveHint(seen, setKnown([], 'hashing', true))
    assert.match(first.text, /good way with what you know/)
    assert.match(second.text, /without looking through the list again/)
    assert.strictEqual(second.line, 2)
})

test('a hint never gives away the solution', () => {
    const { problems } = require('../engine/problems')
    problems.forEach((problem) => {
        problem.hints.forEach((hint) => {
            assert.ok(hint.endsWith('?'), hint)
            assert.doesNotMatch(hint, /hash|heap|window|set\b|sort|prefix|dp\b/i)
        })
    })
})

test('says what it can see', () => {
    const seen = { place: 'LeetCode', problem: 'Two Sum', language: 'Python', code: 'a\n\nb', result: 'wrong answer' }
    assert.strictEqual(describe(seen), 'I can see Two Sum on LeetCode: 2 lines of Python, and "wrong answer". Is that right?')
    assert.match(describe({ place: 'LeetCode', problem: 'Two Sum', code: null }), /no code yet/)
})

test('knows editors, browsers and coding sites', () => {
    assert.deepStrictEqual(findApp('com.microsoft.VSCode'), { kind: 'editor', name: 'VS Code' })
    assert.strictEqual(findApp('com.brave.Browser').kind, 'browser')
    assert.strictEqual(findApp('com.apple.Music').kind, 'other')
    assert.strictEqual(findSite('Playground', 'my.newtonschool.co/playground/code/x'), 'Newton School')
    assert.strictEqual(findSite('Cat videos', 'youtube.com'), null)
})

test('the way to a faster answer without AI: a hint, a topic to learn, or nothing', () => {
    const { getFasterHint } = require('../engine/hint')
    const seen = { place: 'LeetCode', problem: 'Two Sum', code: SLOW, result: 'accepted' }
    assert.match(getFasterHint(seen, setKnown([], 'hashing', true)).text, /starts again on every turn/)
    assert.ok(getFasterHint(seen, setKnown([], 'arrays', true)).needs)
    assert.match(getFasterHint({ ...seen, problem: 'Something else' }, []).text, /already seen/)
    assert.strictEqual(getFasterHint({ ...seen, code: 'for a in x:\n    b += a' }, []), null)
})
