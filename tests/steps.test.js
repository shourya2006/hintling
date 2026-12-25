const { test } = require('node:test')
const assert = require('node:assert')
const { problems } = require('../engine/problems')
const { createPath, findNext, isOnTrack, findWritten, getGeneral, toShape } = require('../engine/steps')
const { createGuide, TIMES } = require('../engine/guide')

const FRAME = 'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        '
const deeper = (code) => code.split('\n').map((line) => (line === '' ? line : `    ${line}`)).join('\n')
const KNOWN = ['complexity', 'arrays', 'strings', 'hashing']
const ways = problems.flatMap((problem) => [...problem.solutions, ...(problem.outside || [])])
const [SLOW, FAST] = problems[0].outside
const seen = (code, extra = {}) => ({ place: 'LeetCode', problem: 'Two Sum', language: 'Python', code, result: null, ...extra })

test('other names have the same shape, other places do not', () => {
    assert.strictEqual(toShape('for num in nums:'), toShape('for x in lst'))
    assert.strictEqual(toShape('if a[i] + a[j] == t:'), toShape('if nums[x] + nums[y] = target'))
    assert.notStrictEqual(toShape('if a[i] + a[j] == t:'), toShape('if a[i] + a[i] == t:'))
    assert.notStrictEqual(toShape('nums.sort()'), toShape('nums.pop()'))
    assert.notStrictEqual(toShape('return ans'), toShape('returnans'))
    assert.notStrictEqual(toShape('x = max(a, b)'), toShape('x = min(a, b)'))
})

test('knows the next step at every moment of every solution', () => {
    ways.forEach((way) => {
        const path = createPath(way)
        const first = way.code.slice(0, way.code.indexOf(way.steps[0].code))
        let code = first.trimEnd()
        assert.strictEqual(findNext(code, path), 0, way.idea)
        way.steps.forEach((step, i) => {
            code += `\n${step.code}`
            assert.strictEqual(findNext(code, path), i + 1, `${way.idea} ${step.title}`)
            // inside a class everything is further in
            assert.strictEqual(findNext(`class Solution:\n${deeper(code)}`, path), i + 1)
            assert.ok(isOnTrack(code, path))
        })
    })
})

test('a line at the wrong depth is not done yet', () => {
    const path = createPath(problems[0].solutions[0])
    const code = problems[0].solutions[0].code
    assert.strictEqual(findNext(code.replace('\n\n    return False', '\n        return False'), path), 3)
    assert.ok(!isOnTrack(code.replace('\n\n    return False', '\n        return False\n    print(1)'), path))
})

test('picks the way by what they know, and by what they already wrote', () => {
    assert.strictEqual(findWritten(seen(FRAME), KNOWN).path.steps[0].title, 'Make a memory')
    assert.strictEqual(findWritten(seen(FRAME), ['arrays']).path.steps[0].title, 'Look at every number')
    // two loops are fine, even for someone who knows a faster way
    const own = findWritten(seen(`${FRAME}for a in range(len(nums)):\n            for b in range(a + 1, len(nums)):`), KNOWN).path
    assert.strictEqual(own.steps[1].title, 'Try every partner')
    // one loop can still become the faster way
    assert.strictEqual(findWritten(seen(`${FRAME}for a in range(len(nums)):`), KNOWN).path.steps[0].title, 'Make a memory')
    // another way, another question or another language is for the AI
    assert.strictEqual(findWritten(seen(`${FRAME}nums = sorted(nums)\n        x = 1\n        y = 2`), KNOWN), null)
    assert.strictEqual(findWritten(seen(FRAME, { problem: 'Next Permutation' }), KNOWN), null)
    assert.strictEqual(findWritten(seen(FRAME, { language: 'Java' }), KNOWN), null)
    // Practice wants True, LeetCode wants two places
    assert.match(findWritten(seen('', { place: 'Practice' }), ['arrays']).path.steps[2].code, /return True/)
    assert.match(findWritten(seen(''), ['arrays']).path.steps[2].code, /return \[i, j\]/)
    assert.deepStrictEqual(findWritten(seen('', { problem: 'Coin Change' }), ['arrays']).needs, 'recursion')
    assert.ok(findWritten(seen(''), []).path)
})

test('a faster way: the steps, the topic it needs, or nothing left to do', () => {
    assert.strictEqual(findWritten(seen(SLOW.code), KNOWN, 'faster').path.steps[0].title, 'Make a memory')
    assert.deepStrictEqual(findWritten(seen(SLOW.code), ['arrays'], 'faster'), { needs: 'hashing' })
    assert.deepStrictEqual(findWritten(seen(FAST.code), KNOWN, 'faster'), { done: true })
    assert.strictEqual(findWritten(seen(FRAME + 'return []'), KNOWN, 'faster'), null)
})

test('goes deeper when they are stuck: what to do, how to write it, then the code', () => {
    const guide = createGuide(createPath(FAST), { code: FRAME }, 0)
    const [first] = FAST.steps
    assert.deepStrictEqual([guide.getCard().title, guide.getCard().text], ['Step 1 of 5: Make a memory', first.say])
    assert.strictEqual(guide.feed(FRAME, TIMES.stuck[0] - 1), null)
    assert.strictEqual(guide.feed(FRAME, TIMES.stuck[0]), 'stuck')
    guide.goDeeper(TIMES.stuck[0])
    assert.strictEqual(guide.getCard().text, first.how)
    assert.strictEqual(guide.getCard().code, undefined)
    assert.strictEqual(guide.feed(FRAME, TIMES.stuck[0] + 5000), null)
    const later = TIMES.stuck[0] + TIMES.stuck[1]
    assert.strictEqual(guide.feed(FRAME, later), 'stuck')
    guide.goDeeper(later)
    assert.strictEqual(guide.getCard().code, first.code)
    assert.strictEqual(guide.getCard().note, first.why)
    // the code is the last help there is
    assert.ok(guide.getCard().isLast)
    assert.strictEqual(guide.feed(FRAME, later * 5), null)
})

test('typing means thinking, and a written step opens the next one', () => {
    const guide = createGuide(createPath(FAST), { code: FRAME }, 0)
    assert.strictEqual(guide.feed(`${FRAME}se`, 70000), null)
    assert.strictEqual(guide.feed(`${FRAME}se`, 80000), 'check')
    assert.strictEqual(guide.feed(`${FRAME}se`, 90000), null)
    assert.strictEqual(guide.feed(`${FRAME}seen = {}`, 100000), 'written')
    assert.strictEqual(guide.getNumber(), 1)
    assert.strictEqual(guide.getCard().level, 0)
    // writing two steps at once is fine
    assert.strictEqual(guide.feed(`${FRAME}seen = {}\n        for i in range(len(nums)):\n            need = target - nums[i]`, 110000), 'written')
    assert.strictEqual(guide.getNumber(), 3)
    assert.strictEqual(guide.feed(deeper(FAST.code).replace('def', 'def'), 120000), 'written')
    assert.ok(guide.isFinished())
    assert.strictEqual(guide.feed('', 999999), null)
})

test('a tip about their own code comes before the general words', () => {
    const guide = createGuide(createPath(FAST), { code: FRAME }, 0)
    guide.showTip({ text: 'Your list is not a dictionary.', line: 2, start: 'x' }, 1)
    assert.deepStrictEqual([guide.getCard().text, guide.getCard().line, guide.getCard().isTip], ['Your list is not a dictionary.', 2, true])
    // the code is still one click away, and the next step starts fresh
    guide.goDeeper(2)
    assert.strictEqual(guide.getCard().code, FAST.steps[0].code)
    assert.strictEqual(guide.getLater().length, 4)
    guide.next(2)
    guide.goDeeper(3)
    assert.strictEqual(guide.getCard().text, FAST.steps[1].how)
})

test('the general way has no code to show and moves on by itself', () => {
    const guide = createGuide(getGeneral(), { code: 'a = 1' }, 0)
    assert.strictEqual(guide.from, 'general')
    guide.goDeeper(1)
    assert.ok(guide.getCard().isLast)
    assert.strictEqual(guide.feed('b = 2', 5000), null)
    for (let i = 0; i < 4; i++) {
        guide.next(i)
    }
    assert.ok(guide.isFinished())
})

test('with exact code every symbol counts, with a picture only the letters do', () => {
    const { sameCode } = require('../engine/hint')
    assert.ok(sameCode('if a = b:', 'if a == b:'))
    assert.ok(!sameCode('if a = b:', 'if a == b:', true))
    assert.ok(sameCode('if a:  \n    b\n\n', 'if a:\n    b', true))
    const path = createPath(SLOW)
    const wrong = SLOW.code.replace('== target', '= target')
    assert.strictEqual(findNext(wrong, path), 3)
    assert.strictEqual(findNext(wrong, path, 0, true), 2)
    // fixing one sign is something new
    const guide = createGuide(path, { code: wrong, isExact: true }, 0)
    assert.ok(guide.isUntouched(wrong))
    assert.ok(!guide.isUntouched(SLOW.code))
    assert.ok(guide.catchUp(SLOW.code, 1))
})
