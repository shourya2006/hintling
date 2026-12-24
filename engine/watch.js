// follows someone while they code, and decides when it is worth speaking.
// The waiting times are starting guesses, to be changed after trying them with real people
const { findMistakes, hasStarted, sameCode, findProblem } = require('./hint')

const SECOND = 1000
const TIMES = {
    start: 300 * SECOND,
    idle: 120 * SECOND,
    pause: 12 * SECOND,
    gap: 120 * SECOND,
    spotGap: 40 * SECOND
}

const createWatch = () => {
    const visited = new Set()
    let curr = null

    const open = (key, seen, now) => {
        curr = {
            key, code: seen.code || '', result: seen.result, openedAt: now, changedAt: now,
            fails: 0, refused: 0, lastOffer: -Infinity, told: new Set(), won: false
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
        const changed = code !== '' && !sameCode(code, curr.code)
        if (changed) {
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
            if (seen.result) {
                curr.fails += 1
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
            const found = findMistakes(curr.code).find((ele) => !curr.told.has(ele.text))
            if (found) {
                curr.told.add(found.text)
                return offer('spotted', now, { line: found.line })
            }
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

    return { feed, refuse, accept }
}

module.exports = { createWatch, TIMES }
