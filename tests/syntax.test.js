const { test } = require('node:test')
const assert = require('node:assert')
const { findSyntax } = require('../engine/syntax')
const { problems } = require('../engine/problems')
const { lessons } = require('../engine/lessons')

const inPython = (line) => findSyntax(`def solve(nums, target):\n    count = 0\n    ${line}`)
const inScript = (line) => findSyntax(`const solve = (nums, target) => {\n    ${line}\n}`)
const inTyped = (line) => findSyntax(`class Solution {\npublic:\n    int solve(vector<int>& nums) {\n        ${line}\n    }\n};`)

test('finds words from another language, on the right line', () => {
    const bad = {
        'for i of range():': /"in", not "of"/, 'for (int i = 0; i < n; i++):': /no semicolons/, 'for i in len(nums):': /Put range around it/,
        'else if count > 3:': /elif/, 'let x = 3': /no word like "let"/, 'if a && b:': /"and" and "or"/, 'if !found:': /"not"/, 'if a === b:': /two signs/,
        'count++': /no \+\+/, 'ans = null': /None/, 'return true': /capital letter/, 'n = nums.length': /with len/, 'ans.push(3)': /append/, 'print ans': /brackets/
    }
    Object.keys(bad).forEach((line) => {
        const [found] = inPython(line)
        assert.ok(found, line)
        assert.match(found.text, bad[line])
        assert.strictEqual(found.line, 2)
        // the example is right in this language
        assert.deepStrictEqual(inPython(found.easy), [], found.easy)
    })
    assert.match(inScript('elif (a) {')[0].text, /else if/)
    assert.match(inScript('for x in nums {')[0].text, /brackets/)
    assert.match(inScript('ans.append(3)')[0].text, /push/)
    assert.match(inTyped('int n = len(nums);')[0].text, /size/)
})

test('says nothing about code that is fine', () => {
    const good = ['for i in range(len(nums)):', 'if a != b and not c:', 'ans = [x for x in nums if x > 0]', 'print("null && true")', 'count += 1  # not count++', 'while l <= r: l += 1', 'x = nums[-1] - -1', 'return a if a else b', 'length = len(nums)', 'if (a and', 'true_count = 3', 'for a, b in pairs:']
    good.forEach((line) => assert.deepStrictEqual(inPython(line), [], line))
    const script = ['for (const x of nums) {', 'if (a && !b) {', 'count++', 'return nums.length', 'const and = 3']
    script.forEach((line) => assert.deepStrictEqual(inScript(line), [], line))
    const typed = ['for (int x : nums) {', 'if (a && !b) count++;', 'return nums.size();']
    typed.forEach((line) => assert.deepStrictEqual(inTyped(line), [], line))
    // every solution and every example lesson in the app
    problems.forEach((ele) => ele.solutions.forEach(({ code }) => assert.deepStrictEqual(findSyntax(code), [], code)))
    Object.values(lessons).forEach((ele) => assert.deepStrictEqual(findSyntax(`def f():\n    pass\n${ele.code || ''}`), [], ele.code))
})

test('a missing colon only counts once there is something inside', () => {
    assert.deepStrictEqual(inPython('if count > 3'), [])
    const [found] = inPython('if count > 3\n        count = 0')
    assert.match(found.text, /colon/)
    assert.strictEqual(found.line, 2)
})

test('one = in a question is only judged when the code is exact', () => {
    const find = (line, isExact) => findSyntax(`def solve(nums, target):\n    ${line}`, isExact)
    const bad = ['if x = 3:', 'while a[i] = b:', 'elif s[i] = "=":', 'if len(nums) = 0:']
    bad.forEach((line) => {
        assert.match(find(line, true)[0].text, /needs two of them/, line)
        assert.deepStrictEqual(find(line, false), [], line)
    })
    const good = ['if x == 3:', 'if x <= 3 and y >= 2 and z != 1:', 'if max(nums, key=len) == 3:', 'if (n := 3) > 2:', 'while i < n: i += 1', 'if "a=b" in s:', 'x = 3 if a == b else 2', 'if s[i:j] == s: y = 2', 'if x == 1:  # a = b']
    good.forEach((line) => assert.deepStrictEqual(find(line, true), [], line))
    problems.forEach((ele) => ele.solutions.forEach(({ code }) => assert.deepStrictEqual(findSyntax(code, true), [], code)))
})
