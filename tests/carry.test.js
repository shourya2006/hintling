const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { carryOver } = require('../engine/carry')

test('carries topics and code to the new name once, and never over newer data', () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hintling-'))
    const oldFile = path.join(folder, 'DSA Tutor', 'profile.json')
    const newFile = path.join(folder, 'Hintling', 'profile.json')
    assert.strictEqual(carryOver(oldFile, newFile), false)

    const data = JSON.stringify({ known: ['arrays', 'hashing'], code: { pair: 'def has_pair(nums, target):' }, ai: true })
    fs.mkdirSync(path.dirname(oldFile))
    fs.writeFileSync(oldFile, data)
    assert.strictEqual(carryOver(oldFile, newFile), true)
    assert.strictEqual(fs.readFileSync(newFile, 'utf-8'), data)

    fs.writeFileSync(newFile, 'newer')
    assert.strictEqual(carryOver(oldFile, newFile), false)
    assert.strictEqual(fs.readFileSync(newFile, 'utf-8'), 'newer')
    assert.ok(fs.existsSync(oldFile))
})
