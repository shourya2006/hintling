// asks the AI for steps, a check or an answer. Any problem gives back { error }.
// With a key on this Mac the app asks by itself, otherwise it uses a server
const fs = require('fs')
const path = require('path')
const { parseEnv } = require('util')
const { app } = require('electron')
const { handle } = require('../server/handler')
const { setKey } = require('../server/ai')

const LIMIT = 30000

const readSettings = () => {
    try {
        return JSON.parse(fs.readFileSync(path.join(app.getAppPath(), 'server.json'), 'utf-8'))
    } catch (err) {
        return {}
    }
}

// saved by npm run key. Read every time, so a new key works at once
const readKey = () => {
    if (process.env.PET_CHECK) {
        return null
    }
    try {
        const { AI_KEY: key, AI_SERVICE: id } = parseEnv(fs.readFileSync(path.join(app.getPath('userData'), 'ai.env'), 'utf-8'))
        return key ? { key, id } : null
    } catch (err) {
        return null
    }
}

const send = async (method, body) => {
    const { url = process.env.TUTOR_URL, code: appCode = '' } = readSettings()
    const own = url ? null : readKey()
    if (own) {
        setKey(own)
        return handle({ method, headers: {}, who: 'this Mac', isLocal: true, body })
    }
    const res = await fetch(url || 'http://127.0.0.1:8787', {
        method,
        headers: { 'content-type': 'application/json', 'x-app-code': appCode },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(body ? LIMIT : 4000)
    })
    return { status: res.status, json: await res.json() }
}

// the name of the AI service, or null when there is no key
const findService = async () => {
    try {
        const { status, json } = await send('GET')
        return status === 200 ? json.service : null
    } catch (err) {
        return null
    }
}

// type is path, check or ask
const askTutor = async (type, { code, problem, language, result, known, goal, part, step, question, talk, isQuiet, isExact }) => {
    try {
        const { status, json } = await send('POST', { type, code: code || '', problem, language, result, known, goal, part, step, question, talk, isQuiet, isExact })
        return status === 200 ? json : { error: json.error }
    } catch (err) {
        return { error: 'offline' }
    }
}

module.exports = { askTutor, findService }
