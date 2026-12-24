const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createReader } = require('../electron/reader')

// stands in for the Swift helper. The first one stops answering when it has to take a picture
const makeHelper = () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hintling-'))
    const script = path.join(folder, 'helper.js')
    const file = path.join(folder, 'helper')
    fs.writeFileSync(file, `#!/bin/sh\nexec "${process.execPath}" "${script}"\n`, { mode: 0o755 })
    fs.writeFileSync(script, `const fs = require('fs')
const mark = ${JSON.stringify(path.join(folder, 'mark'))}
const isFirst = !fs.existsSync(mark)
fs.writeFileSync(mark, '')
let stuck = false
require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
    if (line === 'peek' && isFirst) stuck = true
    if (!stuck) console.log(JSON.stringify({ type: 'text', command: line }))
})`)
    return file
}

test('a helper that never answers is replaced, and the next question works', async (t) => {
    // long enough to start a helper on a busy Mac
    const reader = createReader(makeHelper(), () => {}, 3000)
    t.after(() => reader.stop())
    assert.strictEqual((await reader.ask('title')).command, 'title')
    const lost = await Promise.all([reader.ask('peek'), reader.ask('title')])
    assert.deepStrictEqual(lost, [{ error: 'stuck' }, { error: 'stuck' }])
    const next = await Promise.all(['title', 'peek', 'title'].map(reader.ask))
    assert.deepStrictEqual(next.map((ele) => ele.command), ['title', 'peek', 'title'])
    reader.stop()
    assert.deepStrictEqual(await reader.ask('title'), { error: 'helper-stopped' })
})
