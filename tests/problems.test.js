const { test } = require('node:test')
const assert = require('node:assert')
const { execFileSync } = require('child_process')
const { problems } = require('../engine/problems')
const { topics } = require('../engine/topics')
const { setKnown } = require('../engine/roadmap')
const { pickSolution } = require('../engine/solution')

const runPython = (code, fn, tests) => {
    const script = `${code}\nimport json, sys\ntests = json.loads(sys.stdin.read())\nprint(json.dumps([${fn}(*args) for args, want in tests]))`
    return JSON.parse(execFileSync('python3', ['-I', '-c', script], { input: JSON.stringify(tests) }))
}

problems.forEach((problem) => {
    problem.solutions.forEach((ele) => {
        test(`${problem.id}: "${ele.idea}" passes every test`, () => {
            assert.deepStrictEqual(runPython(ele.code, problem.fn, problem.tests), problem.tests.map((val) => val[1]))
            ele.needs.forEach((id) => assert.ok(topics.some((val) => val.id === id), id))
        })
    })
})

test('two people get two different solutions to the same problem', () => {
    const pair = problems.find((ele) => ele.id === 'pair')
    const first = pickSolution(pair, setKnown([], 'arrays', true))
    const second = pickSolution(pair, setKnown([], 'hashing', true))
    assert.strictEqual(first.solution.time, 'O(n²)')
    assert.strictEqual(second.solution.time, 'O(n)')
    assert.strictEqual(second.learn, null)
})

test('never picks a solution that needs an unknown topic', () => {
    let count = 0
    topics.forEach((a) => {
        topics.forEach((b) => {
            const known = setKnown(setKnown([], a.id, true), b.id, true)
            problems.forEach((problem) => {
                const { solution, learn } = pickSolution(problem, known)
                count += 1
                if (solution) {
                    assert.ok(solution.needs.every((id) => known.includes(id)))
                }
                if (learn) {
                    assert.ok(!known.includes(learn.id))
                }
            })
        })
    })
    assert.strictEqual(count, 27 * 27 * 5)
})

test('says so when nothing fits yet', () => {
    const coins = problems.find((ele) => ele.id === 'coins')
    const { solution, learn } = pickSolution(coins, ['arrays'])
    assert.strictEqual(solution, null)
    assert.strictEqual(learn.id, 'recursion')
})
