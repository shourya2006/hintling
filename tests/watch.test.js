const { test } = require('node:test')
const assert = require('node:assert')
const { findResult } = require('../engine/screen')
const { createWatch } = require('../engine/watch')
const { findMistakes, hasStarted, sameCode, findChange } = require('../engine/hint')

const EMPTY = 'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        '
const BUGGY = 'class Solution:\n    def twoSum(self, nums, target):\n        for i in range(len(nums)):\n            for j in range(len(nums)):\n                if nums[i] + nums[j] = target:\n                    return [i, j]'
const FIXED = BUGGY.replace('for j in range(len(nums))', 'for j in range(i + 1, len(nums))')
const screen = (code, result = null, extra = {}) => ({ place: 'LeetCode', problem: 'Two Sum', code, result, contest: false, ...extra })
const MINUTE = 60000

test('an empty function has not started, real code has', () => {
    assert.ok(!hasStarted(EMPTY))
    assert.ok(!hasStarted('class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        \n    }\n};'))
    assert.ok(hasStarted(BUGGY))
    assert.ok(hasStarted('def f(x):\n    return x'))
})

test('points at the loop that starts from the same place, and not after it is fixed', () => {
    const [found] = findMistakes(BUGGY)
    assert.match(found.text, /paired with itself/)
    assert.strictEqual(found.line, 3)
    assert.deepStrictEqual(findMistakes(FIXED), [])
    assert.deepStrictEqual(findMistakes(BUGGY.replace('if nums[i]', 'if i != j and nums[i]')), [])
})

test('says hello once, then stays quiet while you type', () => {
    const watch = createWatch()
    assert.strictEqual(watch.feed(screen(EMPTY), 0).type, 'hello')
    for (let i = 1; i <= 20; i++) {
        const event = watch.feed(screen(EMPTY + 'x'.repeat(i)), i * 3000)
        assert.strictEqual(event.type, 'changed')
    }
})

test('speaks about a mistake after a short pause, once', () => {
    const watch = createWatch()
    watch.feed(screen(EMPTY), 0)
    watch.feed(screen(BUGGY), 5000)
    assert.strictEqual(watch.feed(screen(BUGGY), 10000), null)
    const event = watch.feed(screen(BUGGY), 18000)
    assert.deepStrictEqual(event, { type: 'spotted', line: 3, text: 'Both loops start at the same place, so when i and j are both 0 a number is paired with itself. Start the inner loop one place after the outer one.', easy: 'for j in range(i + 1, len(nums)):' })
    assert.strictEqual(watch.feed(screen(BUGGY), 60000), null)
})

test('offers help on a failed run, and on a long pause', () => {
    const watch = createWatch()
    watch.feed(screen(FIXED), 0)
    assert.strictEqual(watch.feed(screen(FIXED, 'wrong answer'), 5000).type, 'failed')
    assert.strictEqual(watch.feed(screen(FIXED, 'wrong answer'), 8000), null)
    assert.strictEqual(watch.feed(screen(FIXED, 'wrong answer'), 5 * MINUTE).type, 'idle')
    assert.strictEqual(watch.feed(screen(FIXED, 'accepted'), 6 * MINUTE).type, 'accepted')
    assert.strictEqual(watch.feed(screen(FIXED, 'accepted'), 30 * MINUTE), null)
})

test('two "not now" make it quiet, except for every third failure', () => {
    const watch = createWatch()
    watch.feed(screen(FIXED), 0)
    watch.refuse()
    watch.refuse()
    assert.strictEqual(watch.feed(screen(FIXED), 20 * MINUTE), null)
    const events = []
    for (let i = 1; i <= 3; i++) {
        events.push(watch.feed(screen(FIXED, 'wrong answer'), (20 + i) * MINUTE))
        watch.feed(screen(FIXED, null), (20 + i) * MINUTE + 5000)
    }
    assert.deepStrictEqual(events.map((ele) => ele && ele.type), [null, null, 'failed'])
})

test('says one thing in a contest, then nothing at all', () => {
    const watch = createWatch()
    const contest = (code, result) => screen(code, result, { contest: true })
    assert.strictEqual(watch.feed(contest(EMPTY), 0).type, 'contest')
    assert.strictEqual(watch.feed(contest(BUGGY, 'wrong answer'), 60 * MINUTE), null)
})

test('a misread symbol is not a change', () => {
    assert.ok(sameCode(BUGGY, BUGGY.replace('] = target', '] == target')))
    assert.strictEqual(findChange(BUGGY, FIXED), 3)
})

test('a new try after a failure is noticed, even when the old result stays on the screen', () => {
    const watch = createWatch()
    watch.feed(screen(BUGGY, null), 0)
    assert.strictEqual(watch.feed(screen(BUGGY, 'wrong answer'), 5000).type, 'failed')
    assert.strictEqual(watch.feed(screen(FIXED, 'wrong answer'), 30000).type, 'changed')
    assert.strictEqual(watch.feed(screen(FIXED, 'wrong answer'), 40000).type, 'edited')
    assert.strictEqual(watch.feed(screen(FIXED, 'wrong answer'), 75000), null)
})

test('passing only the samples is not the same as solving it', () => {
    const watch = createWatch()
    watch.feed(screen(FIXED), 0)
    assert.strictEqual(watch.feed(screen(FIXED, 'samples passed'), 5000).type, 'samples')
    assert.strictEqual(watch.feed(screen(FIXED, 'accepted'), 9000).type, 'accepted')
})

test('LeetCode shows "Accepted" in places that do not mean solved', () => {
    assert.strictEqual(findResult('Accepted\n17.9M/31.2M\nAcceptance Rate\n57.4%', 'LeetCode'), null)
    assert.strictEqual(findResult('Accepted 17,912,004/31.2M', 'LeetCode'), null)
    assert.strictEqual(findResult('Accepted\nRuntime: 0 ms\nCase 1', 'LeetCode'), 'samples passed')
    assert.strictEqual(findResult('Accepted\n63 / 63 testcases passed', 'LeetCode'), 'accepted')
    assert.strictEqual(findResult('Wrong Answer\n12 / 63 testcases passed', 'LeetCode'), 'wrong answer')
    assert.strictEqual(findResult('Accepted', 'Codeforces'), 'accepted')
})

test('keeps following along when they want a faster way', () => {
    const watch = createWatch()
    watch.feed(screen(BUGGY), 0)
    assert.strictEqual(watch.feed(screen(BUGGY, 'accepted'), 5000).type, 'accepted')
    watch.goFaster(10000)
    assert.strictEqual(watch.feed(screen(FIXED, 'accepted'), 50000).type, 'changed')
    assert.strictEqual(watch.feed(screen(FIXED, 'accepted'), 60000).type, 'edited')
    assert.strictEqual(watch.feed(screen(FIXED, null), 65000), null)
    assert.strictEqual(watch.feed(screen(FIXED, 'accepted'), 70000).type, 'accepted')
})

// two real moments on LeetCode: the loops were still being written
const START = 'class Solution:\n    def twoSum(self, nums: list[int], target: int) -> list[int]:\n        from collections import Counter\n        hash = Counter()\n\n'

test('stays quiet while the code is still being written', () => {
    assert.deepStrictEqual(findMistakes(START), [])
    assert.deepStrictEqual(findMistakes(START + '        for i in range(len(nums)):'), [])
    const watch = createWatch()
    watch.feed(screen(''), 0)
    watch.feed(screen(START + '        for i in range(len(nums)):\n            hash[nums[i]] = i'), 5000)
    assert.strictEqual(watch.feed(screen(START + '        for i in range(len(nums)):\n            hash[nums[i]] = i'), 20000), null)
})

test('notices "of" in a Python loop, and a loop that replaces an input', () => {
    const [word] = findMistakes(START + '        for i of range():')
    assert.match(word.text, /not "of"/)
    assert.strictEqual(word.line, 5)
    const [lost] = findMistakes(START + '        for target in nums:')
    assert.deepStrictEqual(lost, { text: 'This loop puts each number into target, so the target you were given is lost after the first turn. Give the loop a name of its own.', easy: 'for num in nums:', line: 5 })
    assert.deepStrictEqual(findMistakes(START + '        for num in nums:\n            pass\n        return []'), [])
    assert.deepStrictEqual(findMistakes('for (const x of nums) {\n    ans += x\n}'), [])
})
