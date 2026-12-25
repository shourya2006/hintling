const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert')
const http = require('http')
const { handle, visits } = require('../server/handler')
const { checkPath, checkAnswer, isAboutSymbols, clean } = require('../engine/checkText')

const CODE = 'def biggest(nums):\n    best = 0\n    for num in nums:\n        if num > best:\n            best = num\n    return best'
const FULL = CODE.replace('best = 0', 'best = nums[0]')
const STEP = {
    title: 'Start with a real number', say: 'For [-3, -1] your best begins at 0, so 0 wins. Begin with the first number instead.',
    how: 'In the line that makes best, write nums[0] where the 0 is now.', code: '    best = nums[0]', why: 'The first number is really in the list.', line: 2
}
const que = []
const seen = []

// stands in for the AI, and answers with whatever the test put in the queue
const service = http.createServer((req, res) => {
    let text = ''
    req.on('data', (part) => { text += part })
    req.on('end', () => {
        seen.push({ headers: req.headers, body: JSON.parse(text) })
        const { status = 200, json } = que.shift() || { status: 500, json: {} }
        res.writeHead(status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(json))
    })
})

const reply = (data) => ({ json: { status: 'completed', output_text: JSON.stringify(data) } })
const plan = (extra = {}, ...steps) => reply({ now: 'x', topic: 'none', isBest: false, full: FULL, steps: steps.length ? steps : [STEP], ...extra })
const ask = (body = {}, headers = {}, who = 'me') => handle({ method: 'POST', headers, who, body: { type: 'path', code: CODE, known: ['arrays'], problem: 'Biggest number', language: 'Python', ...body } })

before(async () => {
    await new Promise((res) => service.listen(0, '127.0.0.1', res))
    process.env.AI_URL = `http://127.0.0.1:${service.address().port}/`
    process.env.LOCAL_ONLY = 'yes'
})
after(() => service.close())
beforeEach(() => {
    que.length = 0
    seen.length = 0
    visits.clear()
    delete process.env.APP_CODE
    process.env.AI_KEY = 'fake-key-for-tests'
    process.env.AI_SERVICE = 'gemini'
})

test('a plan becomes steps, each with its code and the line it is about', async () => {
    que.push(plan())
    const { status, json } = await ask({ result: 'wrong answer', part: { line: 1, isNext: false } })
    assert.strictEqual(status, 200)
    assert.strictEqual(json.code, FULL)
    assert.deepStrictEqual(json.steps, [{ ...STEP, line: 1 }])

    const { headers, body } = seen[0]
    assert.strictEqual(headers['x-goog-api-key'], 'fake-key-for-tests')
    assert.strictEqual(body.response_format.mime_type, 'application/json')
    assert.match(body.system_instruction, /You never quiz them/)
    assert.match(body.input, /knows: Arrays\n/)
    assert.match(body.input, /Last result: wrong answer/)
    assert.match(body.input, /3:     for num in nums:/)
    assert.match(body.input, /The student is on line 2 now: best = 0/)
})

test('works before any code is written, but not without a question', async () => {
    const steps = CODE.split('\n').slice(1).map((code) => ({ ...STEP, code, line: 0 }))
    que.push(plan({ full: CODE }, ...steps))
    const { json } = await ask({ code: '' })
    assert.strictEqual(json.steps.length, 5)
    assert.ok(json.steps.every((ele) => ele.line === -1))
    assert.match(seen[0].body.input, /not written any code yet/)
    assert.strictEqual((await ask({ code: ' ', problem: '' })).status, 400)
})

test('a plan that does not add up is refused, and the AI hears why', async () => {
    const bad = {
        'is not in the finished code': plan({}, { ...STEP, code: '    best = max(nums)' }),
        'No step wrote this line: for num in nums': plan({ full: FULL.replace('return best', 'for num in nums[1:]:\n        pass') }),
        '"Hash map and set"': plan({}, { ...STEP, say: 'Put them in a hash map first.' }),
        'used "Sorting"': plan({ full: `${FULL}\n    nums.sort()` }),
        'wrong syntax': plan({ full: FULL.replace('best = nums[0]', 'let best = nums[0]') }),
        'odd symbol': plan({}, { ...STEP, say: 'A hidden character makes this line wrong. Erase it.' }),
        'too long': plan({}, { ...STEP, how: 'word '.repeat(80) }),
        'no steps': plan({ steps: [] })
    }
    for (const reason of Object.keys(bad)) {
        que.push(bad[reason], plan())
        assert.strictEqual((await ask()).status, 200, reason)
        assert.match(seen[seen.length - 1].body.input, new RegExp(reason))
    }
    que.push(bad['too long'], bad['no steps'])
    assert.deepStrictEqual(await ask(), { status: 422, json: { error: 'not-allowed' } })
})

test('after it is accepted: steps to a faster way, "it is fast", or the missing topic', async () => {
    que.push(plan())
    await ask({ goal: 'faster' })
    assert.match(seen[0].body.input, /hashing = Hash map and set[^]*an earlier version was accepted[^]*want a faster way/)
    que.push(plan({ topic: 'hashing' }))
    assert.deepStrictEqual((await ask({ goal: 'faster' })).json, { needs: 'hashing' })
    que.push(plan({ isBest: true }))
    assert.deepStrictEqual((await ask({ goal: 'faster' })).json, { done: true })
    // saying both "it is the best" and "use a hash map" is not trusted
    que.push(plan({ isBest: true, topic: 'hashing' }))
    assert.deepStrictEqual((await ask({ goal: 'faster' })).json, { needs: 'hashing' })
})

test('looks if a step is done', async () => {
    const step = { title: STEP.title, say: STEP.say, code: STEP.code }
    que.push(reply({ now: 'x', state: 'missing', say: 'On line 2 it still begins at `0`.', line: 2 }))
    assert.deepStrictEqual((await ask({ type: 'check', step })).json, { state: 'missing', text: 'On this line it still begins at 0.', line: 1 })
    assert.match(seen[0].body.input, /The step they are on: Start with a real number[^]*best = nums\[0\]/)
    que.push(reply({ now: 'x', state: 'done', say: 'ignored', line: 0 }))
    assert.deepStrictEqual((await ask({ type: 'check', step })).json, { state: 'done', text: '', line: -1 })
    // "something is missing" has to say what
    que.push(reply({ now: 'x', state: 'missing', say: '', line: 0 }), reply({ now: 'x', state: 'missing', say: 'Remove the stray symbol.', line: 0 }))
    assert.strictEqual((await ask({ type: 'check', step })).status, 422)
    assert.strictEqual((await ask({ type: 'check' })).status, 400)
})

test('answers a question, also without any code', async () => {
    que.push(reply({ answer: 'range(3) gives 0, 1 and 2.', code: '```python\nfor i in range(3):\n    print(i)\n```', line: 0 }))
    const { json } = await ask({ type: 'ask', code: '', problem: null, question: ' What does\n range do? ', talk: [{ question: 'What is a loop?', answer: 'It repeats.' }] })
    assert.deepStrictEqual(json, { text: 'range(3) gives 0, 1 and 2.', code: 'for i in range(3):\n    print(i)', line: -1 })
    assert.match(seen[0].body.input, /They asked before: What is a loop\?[^]*Their question now: What does range do\?/)
    // the whole code is never given at once
    const whole = { answer: 'Here it is.', code: FULL, line: 0 }
    que.push(reply(whole))
    assert.strictEqual((await ask({ type: 'ask', question: 'Give me the full code', step: STEP })).json.code, STEP.code)
    que.push(reply(whole), reply({ ...whole, code: 'best = nums[0]' }))
    assert.strictEqual((await ask({ type: 'ask', question: 'Give me the full code' })).json.code, 'best = nums[0]')
    assert.strictEqual((await ask({ type: 'ask', question: '  ' })).status, 400)
    assert.strictEqual((await ask({ type: 'delete', question: 'x' })).status, 400)
})

test('the text is cleaned before it is shown', () => {
    assert.strictEqual(clean('Look at line 3, and use `nums[0]`.'), 'Look at this line, and use nums[0].')
    assert.strictEqual(clean('Line nine is slow.'), 'This line is slow.')
    // what the person saw: "Your this line has plain text"
    assert.strictEqual(clean('Your line 4 has text. On line 2 and in lines 5 and 6 it is fine.'), 'This line has text. On this line and in these lines it is fine.')
    const { text, code } = checkAnswer({ answer: 'A short one. '.repeat(60), code: '\n    a\n', line: 99 }, { code: CODE })
    assert.ok(text.length <= 420 && text.endsWith('.'))
    assert.strictEqual(code, '    a')
    // what the person saw in another app, and in LeetCode
    assert.ok(isAboutSymbols('A hidden \u2022 makes the find call syntactically wrong - erase it and the callback will work.'))
    assert.ok(isAboutSymbols('the stray \u2022 stops JavaScript from parsing it. Remove that character.'))
    assert.ok(!isAboutSymbols('Count each character once, and keep the extra one.'))
})

test('the AI knows if the code is exact or was read from a picture', async () => {
    que.push(plan(), plan({}, { ...STEP, say: 'An extra symbol makes this line wrong.' }))
    await ask()
    assert.match(seen[0].body.system_instruction, /read from a picture/)
    assert.strictEqual((await ask({ isExact: true })).status, 200)
    assert.match(seen[1].body.system_instruction, /exact code of the student/)
    assert.doesNotMatch(seen[1].body.system_instruction, /read from a picture/)
})

test('a step that only writes a note is left out', () => {
    const note = '    """\n    Do not return anything.\n    """'
    const full = FULL.replace('    best = nums[0]', `${note}\n    best = nums[0]`)
    const { ok, steps } = checkPath({ full, steps: [{ ...STEP, title: 'Add a note', code: note }, { ...STEP, title: 'Comment', code: '    # the biggest' }, STEP] }, { known: ['arrays'], code: CODE })
    assert.ok(ok)
    assert.deepStrictEqual(steps.map((ele) => ele.title), [STEP.title])
})

test('using something in your own code counts as knowing it', () => {
    const full = 'def f(nums):\n    seen = {}\n    seen[nums[0]] = 1\n    return seen'
    const steps = [{ ...STEP, say: 'Your dictionary needs the first number.', code: '    seen[nums[0]] = 1' }]
    assert.ok(checkPath({ full, steps }, { known: ['arrays'], code: 'def f(nums):\n    seen = {}\n    return seen' }).ok)
    assert.ok(!checkPath({ full, steps: [{ ...steps[0], code: '    seen = {}\n    seen[nums[0]] = 1' }] }, { known: ['arrays'], code: 'def f(nums):\n    return seen' }).ok)
})

test('uses the second model when the first is out of free requests', async () => {
    que.push({ status: 429, json: {} }, plan())
    const { status } = await ask()
    assert.strictEqual(status, 200)
    assert.strictEqual(seen[1].body.model, 'gemini-3.8-flash')
})

test('waits and tries once more when the AI is busy', async () => {
    que.push({ status: 400, json: {} }, plan())
    assert.strictEqual((await ask()).status, 200)
    seen.length = 0
    que.push({ status: 503, json: {} }, plan())
    const { status } = await ask()
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(seen.map((ele) => ele.body.model), ['gemini-3.6-flash', 'gemini-3.6-flash'])
})

test('works with Groq and Grok in their own formats', async () => {
    const text = JSON.stringify({ now: 'x', topic: 'none', isBest: false, full: FULL, steps: [STEP] })

    process.env.AI_SERVICE = 'groq'
    que.push({ json: { choices: [{ message: { content: text } }] } }, { json: { choices: [{ message: { content: JSON.stringify({ state: 'done', say: '', line: 0 }) } }] } })
    assert.strictEqual((await ask()).json.steps.length, 1)
    assert.strictEqual(seen[0].headers.authorization, 'Bearer fake-key-for-tests')
    assert.strictEqual(seen[0].body.model, 'openai/gpt-oss-120b')
    assert.strictEqual(seen[0].body.response_format.json_schema.strict, true)
    assert.strictEqual(seen[0].body.response_format.json_schema.schema.properties.steps.items.additionalProperties, false)
    // a quiet look does not use up the bigger model
    await ask({ type: 'check', step: { ...STEP, later: 'Say no at the end' }, isQuiet: true })
    assert.match(seen[1].body.messages[1].content, /come later[^]*Say no at the end/)
    assert.strictEqual(seen[1].body.model, 'openai/gpt-oss-20b')

    process.env.AI_SERVICE = 'grok'
    que.push({ json: { output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text }] }] } })
    assert.strictEqual((await ask()).json.steps.length, 1)
    assert.deepStrictEqual(seen[2].body.reasoning, { effort: 'none' })
})

test('inside the app it works with its own key and without a server', async () => {
    const { setKey } = require('../server/ai')
    delete process.env.LOCAL_ONLY
    delete process.env.AI_KEY
    setKey({ key: 'gsk_from-the-app', id: 'groq' })
    que.push({ json: { choices: [{ message: { content: JSON.stringify({ answer: 'Yes.', code: '', line: 0 }) } }] } })
    const body = { type: 'ask', question: 'Is this right?' }
    assert.strictEqual((await handle({ method: 'POST', headers: {}, who: 'app', body })).status, 401)
    const { status, json } = await handle({ method: 'POST', headers: {}, who: 'app', isLocal: true, body })
    setKey(null)
    process.env.LOCAL_ONLY = 'yes'
    assert.strictEqual(status, 200)
    assert.strictEqual(json.text, 'Yes.')
    assert.strictEqual(seen[0].headers.authorization, 'Bearer gsk_from-the-app')
})

test('the app can ask which service it is, but never sees the key', async () => {
    delete process.env.AI_SERVICE
    const who = async (key) => {
        process.env.AI_KEY = key
        return handle({ method: 'GET', headers: {}, who: 'me' })
    }
    assert.deepStrictEqual((await who('gsk_x')).json, { service: 'Groq' })
    assert.deepStrictEqual((await who('xai-x')).json, { service: 'Grok' })
    assert.deepStrictEqual((await who('')).json, { service: null })
})

test('a broken answer, a bad key or a cut-off answer gives a clear error and never the key', async () => {
    que.push({ status: 401, json: { error: { message: 'fake-key-for-tests is wrong' } } })
    const bad = await ask()
    assert.deepStrictEqual(bad, { status: 502, json: { error: 'bad-key' } })

    que.push({ json: { status: 'incomplete', steps: [] } }, { json: { status: 'incomplete', steps: [] } })
    assert.strictEqual((await ask()).json.error, 'no-answer')
})

test('web pages, wrong codes and too many requests are stopped before the AI is asked', async () => {
    assert.strictEqual((await ask({}, { origin: 'https://example.com' })).status, 403)
    process.env.APP_CODE = 'right'
    assert.strictEqual((await ask({}, { 'x-app-code': 'wrong' })).status, 401)
    delete process.env.APP_CODE
    delete process.env.LOCAL_ONLY
    assert.strictEqual((await ask()).status, 401)
    process.env.LOCAL_ONLY = 'yes'
    assert.strictEqual((await ask({ code: '   ', problem: '' })).status, 400)
    assert.strictEqual(seen.length, 0)

    visits.clear()
    for (let i = 0; i < 10; i++) {
        que.push(plan())
        assert.strictEqual((await ask()).status, 200)
    }
    assert.strictEqual((await ask()).status, 429)
    assert.strictEqual(seen.length, 10)
})
