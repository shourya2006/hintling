const { test } = require('node:test')
const assert = require('node:assert')
const { findInnerLoop } = require('../engine/hint')
const { findApp, findSite } = require('../engine/editors')

const SLOW = 'def twoSum(nums, target):\n    for i in range(len(nums)):\n        for j in range(i + 1, len(nums)):\n            if nums[i] + nums[j] == target and i != j:\n                return [i, j]'

test('finds the loop inside another loop, not two loops side by side', () => {
    assert.strictEqual(findInnerLoop(SLOW), 2)
    assert.strictEqual(findInnerLoop('for a in x:\n    pass\nfor b in x:\n    pass'), -1)
    assert.strictEqual(findInnerLoop('for a in x:\n\n    if a:\n        while a:\n            a -= 1'), 3)
})

test('knows editors, browsers and coding sites', () => {
    assert.deepStrictEqual(findApp('com.microsoft.VSCode'), { kind: 'editor', name: 'VS Code' })
    assert.strictEqual(findApp('com.brave.Browser').kind, 'browser')
    assert.strictEqual(findApp('com.apple.Music').kind, 'other')
    assert.strictEqual(findSite('Playground', 'my.newtonschool.co/playground/code/x'), 'Newton School')
    assert.strictEqual(findSite('Cat videos', 'youtube.com'), null)
})

// the buttons above the code on LeetCode have letters as wide as the code
test('the toolbar above the code is not read as code', () => {
    const { readScreen } = require('../engine/screen')
    const word = (text, x, y, w, h = 17) => ({ text, x, y, w, h })
    const words = [
        word('Submit', 980, 186, 64), word('Premium', 1887, 183, 78), word('Python3 v', 698, 285, 99), word('• Auto', 817, 284, 64),
        word('class Solution:', 756, 331, 157), word('def twoSum(self, nums, target):', 797, 357, 324), word('from collections', 840, 384, 172),
        word('import Counter', 1012, 384, 151), word('hash =', 837, 410, 64), word('Saved', 701, 1191, 49)
    ]
    const seen = readScreen({ app: 'company.thebrowser.dia', title: 'Two Sum - LeetCode', words, width: 2000, height: 1255, frame: { x: 0, y: 0, w: 1000, h: 628 } })
    assert.deepStrictEqual(seen.code.split('\n').map((ele) => ele.trim()), ['class Solution:', 'def twoSum(self, nums, target):', 'from collections import Counter', 'hash ='])
    assert.ok(Math.abs(seen.spots[2].y - 192) < 4)
})

test('knows which part they are working on', () => {
    const { findPart } = require('../engine/hint')
    const { findFocus } = require('../engine/screen')
    const code = 'class Solution:\n    def twoSum(self, nums, target):\n        hash = {}\n\n        for num in nums:'
    assert.deepStrictEqual(findPart(code, 4), { line: 4, isNext: false })
    assert.deepStrictEqual(findPart(code, 5), { line: 4, isNext: true })
    assert.deepStrictEqual(findPart(code, 3), { line: 2, isNext: true })
    assert.strictEqual(findPart(code, 1), null)
    assert.strictEqual(findPart(code, null), null)

    const found = { from: 1, lines: code.split('\n'), isCounted: true }
    assert.strictEqual(findFocus([{ text: 'Saved' }, { text: 'Ln 5, Col 26' }], found), 4)
    assert.strictEqual(findFocus([{ text: 'Ln 98, Col 2' }], { ...found, from: 96 }), 2)
    assert.strictEqual(findFocus([{ text: 'Col 26' }], found), null)
    assert.strictEqual(findFocus([{ text: 'Ln 5, Col 26' }], { ...found, isCounted: false }), null)
})

// after an accepted answer LeetCode shows a copy of the code on the left
test('reads the editor, not the copy beside it', () => {
    const { readScreen } = require('../engine/screen')
    const lines = ['class Solution:', '    def twoSum(self, nums, target):', '        hash = {}', '        for ind, num in enumerate(nums):', '            if num not in hash:', '                hash[num] = ind', '        return [ind, hash[num]]']
    const place = (x, y, letter, step) => lines.map((line, i) => {
        const text = line.trim()
        return { text, x: x + (line.length - text.length) * letter, y: y + i * step, w: text.length * letter, h: 17 }
    })
    const base = { app: 'company.thebrowser.dia', title: 'Two Sum - LeetCode', width: 2000, height: 1299, frame: { x: 0, y: 0, w: 2000, h: 1299 } }
    const editor = place(766, 331, 10.4, 26.4)
    // the same letters, other letters, and a copy that starts between the lines of the editor
    ;[place(60, 1050, 10.4, 26.4), place(60, 1050, 9.6, 24), place(60, 344, 10.4, 26.4), place(60, 400, 9.6, 24)].forEach((copy) => {
        const seen = readScreen({ ...base, words: [...copy, ...editor, { text: 'Submit', x: 980, y: 186, w: 64, h: 17 }] })
        assert.strictEqual(seen.code, lines.join('\n'))
        assert.ok(Math.abs(seen.spots[4].x - (766 + 12 * 10.4)) < 6)
        assert.ok(Math.abs(seen.spots[4].y - (331 + 4 * 26.4)) < 4)
    })
})

test('points at where the line is now, or nowhere', () => {
    const { findSpot } = require('../engine/hint')
    const before = { place: 'LeetCode', problem: 'Two Sum', code: 'a = 1\nfor x in nums:\n\n    b = x' }
    const now = { ...before, code: 'import os\na = 1\nfor x in nums:\n\n    b = x', spots: [{ y: 0 }, { y: 20 }, { y: 40 }, { y: 60 }, { y: 80 }] }
    assert.deepStrictEqual(findSpot(before, 1, now), { y: 40 })
    assert.strictEqual(findSpot(before, 2, now), null)
    assert.strictEqual(findSpot(before, 1, { ...now, code: 'something else' }), null)
    assert.strictEqual(findSpot(before, 1, { ...now, code: null }), null)
    assert.strictEqual(findSpot(before, 1, { ...now, problem: 'Coin Change' }), null)
})

// what happened in another app: => was read as a dot, and the AI called the dot a mistake
test('arrows that the picture lost are put back', () => {
    const { repair } = require('../engine/repair')
    const read = (line) => repair(['const all = 1', line])[1]
    const want = '.find((ele) => !told.includes(ele.text))'
    assert.strictEqual(read('.find((ele) • !told.includes(ele.text))'), want)
    assert.strictEqual(read('.find((ele)    !told.includes(ele.text))'), want)
    assert.strictEqual(read('const finish = (seen)'), 'const finish = (seen) => {')
    assert.strictEqual(read('if (last)  return'), 'if (last)  return')
    // and the arrow of a Python function
    assert.deepStrictEqual(repair(['    def next(self, nums: List[int]) > None:', '    if (a) > b:']), ['    def next(self, nums: List[int]) -> None:', '    if (a) > b:'])
    assert.deepStrictEqual(repair(['def f(x):', '    y = 1 •']), ['def f(x):', '    y = 1 '])
})

// LeetCode puts a note into some answers. Its quotes were read as dots, and the AI blamed the person
test('a note between three quotes is read as a note, and is not their code', () => {
    const { repair } = require('../engine/repair')
    const { hasStarted, findPart, findMistakes } = require('../engine/hint')
    const frame = ['class Solution:', '    def nextPermutation(self, nums: list[int]) > None:']
    const note = '        Do not return anything, modify nums in-place instead.'
    const quotes = '        """'
    const want = [frame[0], frame[1].replace(') >', ') ->'), quotes, note, quotes]
    ;[['        . ..', '        ....'], ['', ''], [quotes, quotes], ["        ''", '        "" "']].forEach(([a, b]) => {
        assert.deepStrictEqual(repair([...frame, a, note, b]), want)
    })
    assert.strictEqual(repair(['def f(x):', '    Return the biggest of them.', '    y = 1'])[1], '    # Return the biggest of them.')
    const code = want.join('\n')
    assert.ok(!hasStarted(code))
    assert.ok(hasStarted(`${code}\n        n = len(nums)`))
    assert.deepStrictEqual(findPart(`${code}\n        n = len(nums)`, 6), { line: 5, isNext: true })
    assert.strictEqual(findPart(code, 3), null)
    assert.deepStrictEqual(findMistakes(code.replace('Do not', 'Write true && false, do not')), [])
    // normal lines stay as they are
    const plain = ['def f(x):', '    ans = Counter(x)', '    return ans']
    assert.deepStrictEqual(repair(plain), plain)
})
