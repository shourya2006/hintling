// npm test : reads each sample screen and compares it with the real code
const { test, after } = require('node:test')
const assert = require('node:assert')
const path = require('path')
const samples = require('./screens/samples')
const { createReader } = require('../electron/reader')

const editDistance = (a, b) => {
    const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
    for (let i = 0; i <= a.length; i++) {
        for (let j = 0; j <= b.length; j++) {
            if (i === 0 || j === 0) {
                dp[i][j] = i + j
                continue
            }
            const x = dp[i - 1][j] + 1
            const y = dp[i][j - 1] + 1
            const z = dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            dp[i][j] = Math.min(x, y, z)
        }
    }
    return dp[a.length][b.length]
}

const reader = createReader(path.join(__dirname, '../dist/native/reader'))
after(() => reader.stop())

samples.forEach(({ name, app, title, want, least = 0.97 }) => {
    test(name, async () => {
        const picture = path.join(__dirname, 'screens', `${name}.png`)
        const { code, ...rest } = want
        const { code: gotCode, kind, spots, focus, app: gotApp, title: gotTitle, site, ...gotRest } = await reader.look(`picture ${picture}`, { app, title, frame: { x: 100, y: 50, w: 1280, h: 800 } })
        assert.strictEqual(gotCode.split('\n').length, code.split('\n').length)
        const right = 1 - editDistance(gotCode, code) / code.length
        assert.ok(right >= least, `${Math.round(right * 100)}% right\n${gotCode}`)
        assert.deepStrictEqual(gotRest, rest)
        assert.deepStrictEqual([gotApp, gotTitle], [app, title])

        // every line of code has a place on the screen, each one lower than the last
        assert.ok(spots.length >= code.split('\n').length)
        for (let i = 1; i < spots.length; i++) {
            assert.ok(spots[i].y > spots[i - 1].y)
        }
    })
})
