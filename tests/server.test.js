const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert')
const http = require('http')
const { handle, visits } = require('../server/handler')
const { checkHint } = require('../engine/checkHint')

const CODE = 'def f(nums):\n    for i in range(len(nums)):\n        for j in range(len(nums)):\n            pass'
const que = []
const seen = []

// stands in for Google, and answers with whatever the test put in the queue
const google = http.createServer((req, res) => {
    let text = ''
    req.on('data', (part) => { text += part })
    req.on('end', () => {
        seen.push({ headers: req.headers, body: JSON.parse(text) })
        const { status = 200, json } = que.shift() || { status: 500, json: {} }
        res.writeHead(status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(json))
    })
})

const reply = (first, line = 3, ...more) => ({
    json: { status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ questions: [first, ...more].map((question) => ({ question, line })) }) }] }] }
})
const ask = (body = {}, headers = {}, who = 'me') => handle({ method: 'POST', headers, who, body: { code: CODE, known: ['arrays'], problem: 'Two Sum', language: 'Python', ...body } })

before(async () => {
    await new Promise((res) => google.listen(0, '127.0.0.1', res))
    process.env.AI_URL = `http://127.0.0.1:${google.address().port}/`
    process.env.AI_KEY = 'fake-key-for-tests'
    process.env.AI_SERVICE = 'gemini'
    process.env.LOCAL_ONLY = 'yes'
})
after(() => google.close())
beforeEach(() => {
    que.length = 0
    seen.length = 0
    visits.clear()
    delete process.env.APP_CODE
    process.env.AI_KEY = 'fake-key-for-tests'
    process.env.AI_SERVICE = 'gemini'
})

test('a good question reaches the student, with the right line', async () => {
    que.push(reply('What does the inner loop check again each time?'))
    const { status, json } = await ask()
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(json, { text: 'What does the inner loop check again each time?', line: 2 })

    const { headers, body } = seen[0]
    assert.strictEqual(headers['x-goog-api-key'], 'fake-key-for-tests')
    assert.strictEqual(body.model, 'gemini-3.6-flash')
    assert.strictEqual(body.response_format.mime_type, 'application/json')
    assert.match(body.input, /knows: Arrays\n/)
    assert.match(body.input, /3:         for j in range/)
})

test('an unknown topic is refused, and the AI has to ask again', async () => {
    que.push(reply('Could a hash map remember what you saw?'), reply('Which number are you looking for each time?'))
    const { json } = await ask()
    assert.strictEqual(json.text, 'Which number are you looking for each time?')
    assert.match(seen[1].body.input, /mentioned "Hash map and set"/)
})

test('the first question that passes is used, without asking Google again', async () => {
    que.push(reply('Try `seen = set()`?', 2, 'Is this a hash map problem?', 'What are you looking for on each turn?'))
    const { json } = await ask()
    assert.deepStrictEqual(json, { text: 'What are you looking for on each turn?', line: 1 })
    assert.strictEqual(seen.length, 1)
})

test('the same question is fine for someone who knows the topic', async () => {
    que.push(reply('Could a hash map remember what you saw?'))
    const { json } = await ask({ known: ['arrays', 'hashing'] })
    assert.match(json.text, /hash map/)
})

test('code or two bad answers never reach the student', async () => {
    que.push(reply('Try `seen = set()` first?'), reply('Use nums.sort() here?'))
    const { status, json } = await ask()
    assert.strictEqual(status, 422)
    assert.deepStrictEqual(json, { error: 'not-allowed' })
})

test('uses the second model when the first is out of free requests', async () => {
    que.push({ status: 429, json: {} }, reply('What are you trying to find?'))
    const { status } = await ask()
    assert.strictEqual(status, 200)
    assert.strictEqual(seen[1].body.model, 'gemini-3.8-flash')
})

test('waits and tries once more when Google is busy', async () => {
    que.push({ status: 503, json: {} }, reply('What are you trying to find?'))
    const { status } = await ask()
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(seen.map((ele) => ele.body.model), ['gemini-3.6-flash', 'gemini-3.6-flash'])
})

test('works with Groq and Grok in their own formats', async () => {
    const text = JSON.stringify({ questions: [{ question: 'What does each turn look for?', line: 2 }] })

    process.env.AI_SERVICE = 'groq'
    que.push({ json: { choices: [{ message: { content: text } }] } })
    assert.strictEqual((await ask()).json.text, 'What does each turn look for?')
    assert.strictEqual(seen[0].headers.authorization, 'Bearer fake-key-for-tests')
    assert.strictEqual(seen[0].body.response_format.json_schema.strict, true)
    assert.strictEqual(seen[0].body.response_format.json_schema.schema.properties.questions.items.additionalProperties, false)

    process.env.AI_SERVICE = 'grok'
    que.push({ json: { output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text }] }] } })
    assert.strictEqual((await ask()).json.text, 'What does each turn look for?')
    assert.deepStrictEqual(seen[1].body.reasoning, { effort: 'none' })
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

test('web pages, wrong codes and too many requests are stopped before Google is asked', async () => {
    assert.strictEqual((await ask({}, { origin: 'https://example.com' })).status, 403)
    process.env.APP_CODE = 'right'
    assert.strictEqual((await ask({}, { 'x-app-code': 'wrong' })).status, 401)
    delete process.env.APP_CODE
    delete process.env.LOCAL_ONLY
    assert.strictEqual((await ask()).status, 401)
    process.env.LOCAL_ONLY = 'yes'
    assert.strictEqual((await ask({ code: '   ' })).status, 400)
    assert.strictEqual(seen.length, 0)

    visits.clear()
    for (let i = 0; i < 6; i++) {
        que.push(reply('What next?'))
        assert.strictEqual((await ask()).status, 200)
    }
    assert.strictEqual((await ask()).status, 429)
    assert.strictEqual(seen.length, 6)
})

test('the hint check', () => {
    const data = { known: ['arrays'], code: CODE }
    assert.ok(checkHint({ question: 'What if you try to start from the end?', line: 0 }, data).ok)
    assert.strictEqual(checkHint({ question: 'What does this line do?', line: 99 }, data).line, -1)
    assert.ok(!checkHint({ question: 'Think about it.', line: 1 }, data).ok)
    assert.ok(!checkHint({ question: 'Is this dynamic programming?', line: 1 }, data).ok)
    // already using a dictionary in your code counts as knowing it
    assert.ok(checkHint({ question: 'What does your dictionary remember?', line: 1 }, { known: [], code: 'seen = {}' }).ok)
})
