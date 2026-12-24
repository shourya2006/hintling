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

const findUrl = () => process.env.TUTOR_URL || readSettings().url || 'http://127.0.0.1:8787'

// the name of the AI service, or null when the server or its key is missing
const findService = async () => {
    try {
        const res = await fetch(findUrl(), { signal: AbortSignal.timeout(4000) })
        return res.ok ? (await res.json()).service : null
    } catch (err) {
        return null
    }
}

const askHint = async ({ code, problem, language, result, avoid, simpler, goal, step }, known) => {
    const { code: appCode = '' } = readSettings()
    try {
        const res = await fetch(findUrl(), {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-app-code': appCode },
            body: JSON.stringify({ code, problem, language, result, known, avoid, simpler, goal, step }),
            signal: AbortSignal.timeout(LIMIT)
        })
        if (!res.ok) {
            return null
        }
        const { text, line, done, needs } = await res.json()
        if (done === true || typeof needs === 'string') {
            return { done, needs }
        }
        return typeof text === 'string' ? { text, line: Number.isInteger(line) ? line : -1 } : null
    } catch (err) {
        return null
    }
}

module.exports = { askHint, findService }
