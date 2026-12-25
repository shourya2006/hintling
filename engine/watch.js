// follows someone while they code, and decides when it is worth speaking.
// The waiting times are starting guesses, to be changed after trying them with real people
const { findMistakes, hasStarted, sameCode, findChange, findProblem } = require('./hint')

const SECOND = 1000
const TIMES = {
    start: 120 * SECOND,
    idle: 60 * SECOND,
    pause: 8 * SECOND,
    gap: 60 * SECOND,
    spotGap: 30 * SECOND
}

const createWatch = () => {
    const visited = new Set()
    let curr = null

    const open = (key, seen, now) => {
        curr = {
            key, code: seen.code || '', result: seen.result, openedAt: now, changedAt: now,
            fails: 0, refused: 0, lastOffer: -Infinity, told: new Set(), focus: null, won: false, failedCode: null
        }
    }

    const offer = (type, now, extra = {}) => {
        curr.lastOffer = now
        return { type, ...extra }
    }

    // looks at one reading, and gives back what to say, or null
    const feed = (seen, now) => {
        const key = `${seen.place} ${seen.problem || seen.title || ''}`
        if (!curr || curr.key !== key) {
            open(key, seen, now)
            if (seen.contest) {
                return { type: 'contest' }
            }
            if (!visited.has(key)) {
                visited.add(key)
                return seen.problem ? { type: 'hello', problem: seen.problem, isKnown: findProblem(seen.problem) !== null } : null
            }
            return null
        }
        if (seen.contest) {
            return null
        }

        const code = seen.code || ''
        const { isExact = false } = seen
        const changed = code !== '' && !sameCode(code, curr.code, isExact)
        if (changed) {
            curr.focus = findChange(curr.code, code, isExact)
            curr.code = code
            curr.changedAt = now
        }

        // a new result after running the code
        if (seen.result !== curr.result) {
            curr.result = seen.result
            if (seen.result === 'accepted') {
                if (curr.won) {
                    return null
                }
                curr.won = true
                return { type: 'accepted' }
            }
            if (seen.result === 'samples passed') {
                return { type: 'samples' }
            }
            if (seen.result) {
                curr.fails += 1
                curr.won = false
                curr.failedCode = curr.code
                // after two "not now", only speak on every third failure
                if (curr.refused < 2 || curr.fails % 3 === 0) {
                    return offer('failed', now, { result: seen.result, fails: curr.fails })
                }
                return null
            }
        }
        if (changed) {
            return { type: 'changed' }
        }
        if (curr.refused >= 2 || curr.won) {
            return null
        }

        const quiet = now - curr.changedAt
        const sinceOffer = now - curr.lastOffer
        const started = hasStarted(curr.code)

        // something in the code itself, once they stop typing
        if (started && quiet >= TIMES.pause && sinceOffer >= TIMES.spotGap) {
            const found = findMistakes(curr.code, isExact).find((ele) => !curr.told.has(ele.text))
            if (found) {
                curr.told.add(found.text)
                return offer('spotted', now, found)
            }
        }
        // the same failure can stay on the screen, so a changed code is the sign of a new try
        if (curr.failedCode !== null && !sameCode(curr.failedCode, curr.code, isExact) && quiet >= TIMES.pause && sinceOffer >= TIMES.spotGap) {
            curr.failedCode = curr.code
            return offer('edited', now)
        }
        if (sinceOffer < TIMES.gap) {
            return null
        }
        if (started && quiet >= TIMES.idle) {
            return offer('idle', now)
        }
        if (!started && now - curr.openedAt >= TIMES.start) {
            return offer('start', now)
        }
        return null
    }

    const refuse = () => {
        if (curr) {
            curr.refused += 1
        }
    }

    // asking for help means they do want it
    const accept = (now) => {
        if (curr) {
            curr.refused = 0
            curr.lastOffer = now
        }
    }

    // the code works, but they want a faster way, so keep following along
    const goFaster = (now) => {
        if (curr && curr.won) {
            curr.won = false
            curr.refused = 0
            curr.failedCode = curr.code
            curr.changedAt = now
            curr.lastOffer = now
        }
    }

    // the line that was typed on last
    const getFocus = () => (curr && curr.focus !== -1 ? curr.focus : null)

    return { feed, refuse, accept, goFaster, getFocus }
}

module.exports = { createWatch, TIMES }
