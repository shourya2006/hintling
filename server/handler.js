const { timingSafeEqual, createHash } = require('crypto')
const { teach } = require('./teach')
const { findService } = require('./ai')

const PER_MINUTE = 10
const PER_DAY = 150
const visits = new Map()

const isAllowed = (who, now = Date.now()) => {
    const old = (visits.get(who) || []).filter((time) => now - time < 86400000)
    const lastMinute = old.filter((time) => now - time < 60000).length
    if (lastMinute >= PER_MINUTE || old.length >= PER_DAY) {
        visits.set(who, old)
        return false
    }
    visits.set(who, [...old, now])
    return true
}

const hasCode = (given) => {
    const wanted = process.env.APP_CODE
    if (!wanted) {
        // without a code, only this Mac may use it
        return process.env.LOCAL_ONLY === 'yes'
    }
    const hash = (text) => createHash('sha256').update(String(text || '')).digest()
    return timingSafeEqual(hash(given), hash(wanted))
}

// isLocal is only set by the app itself, never by a request
const handle = async ({ method, headers, who, body, isLocal = false }) => {
    // lets the app name the service before any code is sent
    if (method === 'GET') {
        const service = findService()
        return { status: 200, json: { service: service ? service.name : null } }
    }
    if (method !== 'POST') return { status: 405, json: { error: 'post-only' } }
    // the app never sends an origin, so this can only be a web page
    if (headers.origin) return { status: 403, json: { error: 'no-web-pages' } }
    if (!isLocal && !hasCode(headers['x-app-code'])) return { status: 401, json: { error: 'wrong-code' } }
    // on your own Mac only the limits of your own key count
    if (!isLocal && !isAllowed(who)) return { status: 429, json: { error: 'slow-down' } }
    return teach(body)
}

module.exports = { handle, visits }
