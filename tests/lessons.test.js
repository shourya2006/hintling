const { test } = require('node:test')
const assert = require('node:assert')
const { spawnSync } = require('child_process')
const { lessons } = require('../engine/lessons')
const { topics } = require('../engine/topics')

const CHECK = `
import json, sys, io, contextlib
ans = []
for code in json.loads(sys.stdin.read()):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(code, 'lesson.py', 'exec'), {'__name__': 'lesson'})
    ans.append(out.getvalue().strip())
print(json.dumps(ans))
`

const runAll = (codes) => {
    const { stdout, stderr, status } = spawnSync('python3', ['-I', '-c', CHECK], { input: JSON.stringify(codes), encoding: 'utf-8' })
    assert.strictEqual(status, 0, stderr)
    return JSON.parse(stdout)
}

test('every topic has a lesson with a drawing and two questions', () => {
    assert.deepStrictEqual(Object.keys(lessons).sort(), topics.map((ele) => ele.id).sort())
    topics.forEach(({ id }) => {
        const { idea, when, picture, questions } = lessons[id]
        assert.ok(idea.length < 230, `${id} idea is ${idea.length} letters`)
        assert.ok(when.endsWith('.') || when.endsWith('"'), id)
        assert.ok(picture.rows || picture.nodes, id)
        assert.strictEqual(questions.length, 2, id)
    })
})

test('every answer is what Python really prints', () => {
    const lst = Object.keys(lessons).flatMap((id) => lessons[id].questions.map((ele) => ({ id, ...ele })))
    const got = runAll(lst.map((ele) => ele.code))
    lst.forEach((ele, i) => {
        assert.strictEqual(got[i], ele.answer, `${ele.id}: ${ele.code}`)
        assert.ok(ele.options.includes(ele.answer), ele.id)
        assert.strictEqual(new Set(ele.options).size, ele.options.length, ele.id)
    })
})

// "print(x)  # 9" in an example has to be true as well
test('the examples run, and the results written beside them are right', () => {
    const ids = Object.keys(lessons)
    const got = runAll(ids.map((id) => lessons[id].code))
    ids.forEach((id, i) => {
        const wanted = lessons[id].code.split('\n')
            .map((line) => line.match(/print\(.*\)\s+# ([^,=]*?)$/))
            .filter((match) => match && /^[\d'\[{]/.test(match[1]))
            .map((match) => match[1])
        wanted.forEach((val) => assert.ok(got[i].includes(val.replace(/'/g, '')) || got[i].includes(val), `${id}: ${val} is not in ${got[i]}`))
    })
})
