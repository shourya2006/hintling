const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert')
const http = require('http')
const { handle, visits } = require('../server/handler')
const { checkHint } = require('../engine/checkHint')

const CODE = 'def f(nums):\n    for i in range(len(nums)):\n        for j in range(len(nums)):\n            pass'
const que = []
const seen = []
const checks = []
const answers = []

// stands in for Google, and answers with whatever the test put in the queue
const google = http.createServer((req, res) => {
    let text = ''
    req.on('data', (part) => { text += part })
    req.on('end', () => {
        const body = JSON.parse(text)
        // the second look is answered on its own, and says yes unless a test wants something else
        if (text.includes('You sort questions')) {
            checks.push(body)
            const list = [1, 2, 3].map((number) => ({ number, kind: (answers[0] || [])[number - 1] || (text.includes('works but is slow. You get') ? 'leads' : 'trace') }))
            answers.shift()
            const answer = JSON.stringify({ answers: list })
            res.writeHead(200, { 'content-type': 'application/json' })
            return res.end(JSON.stringify({ status: 'completed', output_text: answer, choices: [{ message: { content: answer } }], output: [{ type: 'message', content: [{ type: 'output_text', text: answer }] }] }))
        }
        seen.push({ headers: req.headers, body })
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
    checks.length = 0
    answers.length = 0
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

test('a question that gives the mistake away is skipped, and all three bad means asking again', async () => {
    answers.push(['tells', 'off'])
    que.push(reply('Does the loop start too early?', 3, 'What is a list?', 'Say the list is 4 and 2. What gets added first?'))
    assert.strictEqual((await ask()).json.text, 'Say the list is 4 and 2. What gets added first?')

    answers.push(['off'])
    que.push(reply('Does the loop run twice?'), reply('What happens with one number?'))
    assert.strictEqual((await ask()).json.text, 'What happens with one number?')
    assert.strictEqual(seen.length, 3)
    assert.strictEqual(checks.length, 3)
})

test('a simpler hint is asked for with the old one, and old ones are not repeated', async () => {
    que.push(reply('What is the first number?'))
    await ask({ simpler: 'What does the inner loop\n iterate over?', avoid: ['Old one?', 7] })
    const { input } = seen[0].body
    assert.match(input, /much easier way[^]*<too_hard>What does the inner loop iterate over\?<\/too_hard>/)
    assert.match(input, /Already asked[^]*- Old one\?/)
})

test('after it is accepted: leads to a faster way, or says it is fast, or names the missing topic', async () => {
    const plan = (extra) => ({ json: { status: 'completed', output_text: JSON.stringify({ now: 'n squared', better: 'remember', topic: 'hashing', isBest: false, step: 'the repeated search', line: 3, questions: [{ question: 'Could a hash map help?', line: 3 }, { question: 'How many times is 4 looked at?', line: 3 }], ...extra }) } })
    const known = ['arrays', 'hashing']

    que.push(plan())
    assert.deepStrictEqual((await ask({ goal: 'faster', step: 2, known })).json, { text: 'How many times is 4 looked at?', line: 2 })
    assert.match(seen[0].body.system_instruction, /make it faster/)
    assert.match(seen[0].body.input, /an earlier version was accepted[^]*hashing = Hash map and set[^]*on step 3/)

    que.push(plan())
    assert.deepStrictEqual((await ask({ goal: 'faster', known: ['arrays'] })).json, { needs: 'hashing' })
    que.push(plan({ isBest: true }))
    assert.deepStrictEqual((await ask({ goal: 'faster', known })).json, { done: true })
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
    assert.strictEqual(checks[0].model, 'openai/gpt-oss-20b')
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
    assert.ok(!checkHint({ question: 'What value should maxi start with to handle all‑negative arrays?', line: 1 }, data).ok)
    assert.ok(checkHint({ question: 'With [3, 3] and target 6, what comes back?', line: 1 }, data).ok)
    assert.ok(!checkHint({ question: 'What is in nums[i] now?', line: 1 }, data).ok)
    assert.ok(!checkHint({ question: 'Why does changing the list later change the saved ones?', line: 1 }, data).ok)
    // what the person saw: "line nine", when the code was on line three
    const say = (question, line, extra = {}) => checkHint({ question, line }, { ...data, ...extra })
    assert.strictEqual(say('What does the loop on line three look at?', 3).text, 'What does the loop on this line look at?')
    assert.strictEqual(say('Line 2 runs how often?', 2).text, 'This line runs how often?')
    assert.ok(!say('What does the loop on line nine look at?', 3).ok)
    const avoid = ['What should the function return when it finds two numbers that add up to the target?']
    assert.ok(!say('What should the function return when it finds two positions whose values add up to the target?', 1, { avoid }).ok)
    assert.ok(say('For the number 7, what are you hoping to find?', 1, { avoid }).ok)
    // already using a dictionary in your code counts as knowing it
    assert.ok(checkHint({ question: 'What does your dictionary remember?', line: 1 }, { known: [], code: 'seen = {}' }).ok)
})
