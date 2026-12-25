const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert')
const http = require('http')
const crypto = require('crypto')
const { readPage, findPageResult } = require('../engine/page')
const { createPage, ORIGIN, PORT } = require('../electron/page')
const { createEyes } = require('../electron/eyes')
const manifest = require('../extension/manifest.json')

const CODE = 'class Solution:\n    def nextPermutation(self, nums: List[int]) -> None:\n        """\n        Do not return anything.\n        """\n        if a = b:'
const DATA = {
    tab: 7, isVisible: true, isFocused: true, isContest: false, slug: 'next-permutation', title: 'Next Permutation - LeetCode', code: CODE, language: 'python3', line: 5,
    ran: '', submitted: '', spots: [[700, 100, 120, 20], null, [740, 140, 30, 20]],
    mouse: { x: 100, y: 50, screenX: 300, screenY: 250, windowX: 40, windowY: 60 }, window: { x: 40, y: 60, ratio: 2 }
}
let page = null
let connects = 0

const send = (body, { origin = ORIGIN, method = 'POST', path = '/page', host } = {}) => new Promise((res) => {
    const text = typeof body === 'string' ? body : JSON.stringify(body)
    const req = http.request({ host: '127.0.0.1', port: page.getPort(), method, path, headers: { ...(origin ? { origin } : {}), ...(host ? { host } : {}) } }, (ans) => {
        ans.resume()
        ans.on('end', () => res({ status: ans.statusCode, headers: ans.headers }))
    })
    req.on('error', () => res({ status: 'cut' }))
    req.end(text)
})

before(async () => {
    page = createPage({ port: 0, onConnect: () => { connects += 1 } })
    while (!page.getPort()) {
        await new Promise((res) => setTimeout(res, 5))
    }
})
after(() => page.stop())
beforeEach(() => send({ tab: 7, isVisible: false }))

test('the page becomes a reading with the exact code', () => {
    const seen = readPage(DATA)
    assert.strictEqual(seen.code, CODE)
    assert.deepStrictEqual([seen.place, seen.problem, seen.language, seen.focus, seen.result, seen.contest, seen.isExact], ['LeetCode', 'Next Permutation', 'Python', 5, null, false, true])
    // the page starts at 200, 200 on the screen
    assert.deepStrictEqual(seen.spots, [{ x: 900, y: 300, w: 120, h: 20 }, null, { x: 940, y: 340, w: 30, h: 20 }])
})

test('places are right when the page is zoomed, the window was moved, or the mouse was never there', () => {
    const at = (extra) => readPage({ ...DATA, ...extra }).spots[0]
    assert.deepStrictEqual(at({ window: { x: 40, y: 60, ratio: 3 }, mouse: { ...DATA.mouse, screenX: 350, screenY: 275 } }), { x: 1250, y: 350, w: 180, h: 30 })
    assert.deepStrictEqual(at({ window: { x: 90, y: 60, ratio: 2 } }), { x: 950, y: 300, w: 120, h: 20 })
    assert.strictEqual(at({ mouse: null }), null)
})

test('the name fits the address, also while the title is still the old one', () => {
    const name = (slug, title) => readPage({ ...DATA, slug, title }).problem
    assert.strictEqual(name('kth-largest-element-in-an-array', 'Kth Largest Element in an Array - LeetCode'), 'Kth Largest Element in an Array')
    assert.strictEqual(name('two-sum', 'Next Permutation - LeetCode'), 'Two Sum')
    assert.strictEqual(readPage({ ...DATA, slug: null }), null)
    assert.strictEqual(readPage({ ...DATA, slug: '../x' }), null)
})

test('running, submitting, and a contest', () => {
    assert.strictEqual(findPageResult('Accepted', ''), 'samples passed')
    assert.strictEqual(findPageResult('', 'Accepted'), 'accepted')
    assert.strictEqual(findPageResult('Wrong Answer', 'Accepted'), 'wrong answer')
    assert.strictEqual(findPageResult('Time Limit Exceeded', ''), 'time limit exceeded')
    assert.strictEqual(findPageResult('', ''), null)
    const seen = readPage({ isContest: true, code: 'secret' })
    assert.deepStrictEqual([seen.contest, seen.code], [true, null])
})

test('strange data does no harm', () => {
    const seen = readPage({ slug: 'x', title: 5, code: { a: 1 }, language: [], line: -4, ran: null, spots: [['a', 1, 2, 3], 'x', [1]], mouse: {}, window: null })
    assert.deepStrictEqual([seen.code, seen.language, seen.focus, seen.spots], [null, null, null, [null, null, null]])
    assert.strictEqual(readPage({ ...DATA, code: 'x'.repeat(50000) }).code.length, 20000)
})

test('only the extension may talk to the app, and it never gets an answer', async () => {
    const id = [...crypto.createHash('sha256').update(Buffer.from(manifest.key, 'base64')).digest('hex').slice(0, 32)].map((ch) => String.fromCharCode(97 + parseInt(ch, 16))).join('')
    assert.strictEqual(ORIGIN, `chrome-extension://${id}`)
    assert.deepStrictEqual(manifest.host_permissions, [`http://127.0.0.1:${PORT}/*`])
    assert.ok(!manifest.permissions && !manifest.optional_permissions)

    for (const extra of [{ origin: 'https://leetcode.com' }, { origin: null }, { origin: 'chrome-extension://other' }, { host: 'evil.example:80' }]) {
        assert.strictEqual((await send(DATA, extra)).status, 403)
    }
    assert.strictEqual((await send(DATA, { method: 'GET' })).status, 404)
    assert.strictEqual((await send(DATA, { path: '/other' })).status, 404)
    assert.strictEqual((await send('{')).status, 400)
    assert.strictEqual((await send('null')).status, 400)
    assert.strictEqual((await send('x'.repeat(300000))).status, 'cut')
    assert.strictEqual(page.getSeen(), null)

    const { status, headers } = await send(DATA)
    assert.strictEqual(status, 204)
    assert.strictEqual(headers['access-control-allow-origin'], undefined)
    assert.strictEqual(page.getSeen().code, CODE)
    await send(DATA)
    assert.strictEqual(connects, 1)
})

test('the page that was used last counts, and a hidden one does not', async () => {
    await send(DATA)
    await send({ ...DATA, tab: 8, slug: 'two-sum', isFocused: false })
    assert.strictEqual(page.getSeen().problem, 'Next Permutation')
    await new Promise((res) => setTimeout(res, 5))
    await send({ ...DATA, tab: 8, slug: 'two-sum' })
    assert.strictEqual(page.getSeen().problem, 'Two Sum')
    await send({ tab: 8, isVisible: false })
    assert.strictEqual(page.getSeen().problem, 'Next Permutation')
})

test('uses the page while the browser is in front, and the picture otherwise', async () => {
    let front = 'company.thebrowser.dia'
    const reader = { ask: async () => ({ app: front }), isAllowed: async () => false, look: async () => ({ code: 'picture' }) }
    const eyes = createEyes(reader, page)
    await send({ ...DATA, isFocused: false })
    assert.strictEqual((await eyes.look()).code, CODE)
    front = 'com.microsoft.VSCode'
    assert.strictEqual((await eyes.look()).error, 'not-allowed')
    reader.isAllowed = async () => true
    assert.strictEqual((await eyes.look()).code, 'picture')
})
