// asks the AI server for a hint. Any problem returns null, and the written hints are used instead
const fs = require('fs')
const path = require('path')
const { app } = require('electron')

const LIMIT = 30000

const readSettings = () => {
    try {
        return JSON.parse(fs.readFileSync(path.join(app.getAppPath(), 'server.json'), 'utf-8'))
    } catch (err) {
        return {}
    }
}

const askHint = async ({ code, problem, language, result }, known) => {
    const { url, code: appCode = '' } = readSettings()
    try {
        const res = await fetch(process.env.TUTOR_URL || url || 'http://127.0.0.1:8787', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-app-code': appCode },
            body: JSON.stringify({ code, problem, language, result, known }),
            signal: AbortSignal.timeout(LIMIT)
        })
        if (!res.ok) {
            return null
        }
        const { text, line } = await res.json()
        return typeof text === 'string' ? { text, line: Number.isInteger(line) ? line : -1 } : null
    } catch (err) {
        return null
    }
}

module.exports = { askHint }
