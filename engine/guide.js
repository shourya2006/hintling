// keeps track of where someone is on the way, and how much help the step needs.
// The waiting times are starting guesses, to be changed after trying them with real people
const { findNext } = require('./steps')
const { sameCode } = require('./hint')

const SECOND = 1000
const TIMES = {
    pause: 8 * SECOND,
    // stuck on what to do: say exactly what to write. Still stuck: show the lines
    stuck: [75 * SECOND, 90 * SECOND],
    // typing all the time, but getting nowhere
    long: 300 * SECOND,
    checkGap: 45 * SECOND
}

// 0 says what to do, 1 says exactly what to write, 2 shows the code
const createGuide = (path, { code = '', goal = null, isExact = false }, now) => {
    const { steps, from } = path
    const curr = { at: 0, level: 0, code: code || '', before: code || '', shownAt: now, changedAt: now, checked: code || '', checkedAt: -Infinity, tip: null }

    const goTo = (at, time) => {
        Object.assign(curr, { at, level: 0, shownAt: time, before: curr.code, checked: curr.code, tip: null })
    }
    goTo(findNext(curr.code, path, 0, isExact), now)

    const getStep = () => steps[curr.at] || null
    const getLater = () => steps.slice(curr.at + 1).map((ele) => ele.title)
    const isFinished = () => curr.at >= steps.length
    const getLast = () => (getStep() && getStep().code !== '' ? 2 : 1)

    const getCard = () => {
        const { title, say, how, code: lines, why, line } = getStep()
        const { level, tip } = curr
        const base = { title: `Step ${curr.at + 1} of ${steps.length}: ${title}`, line, start: code || '', level, isLast: level >= getLast() }
        if (level === 0) {
            return { ...base, text: say }
        }
        // something said about their own code helps more than the general words
        if (level === 1) {
            return tip ? { ...base, ...tip, isTip: true } : { ...base, text: how }
        }
        return { ...base, text: 'This part can look like this:', code: lines, note: why }
    }

    const update = (text, now) => {
        if (!sameCode(text, curr.code, isExact)) {
            curr.changedAt = now
        }
        curr.code = text || ''
    }

    // true when they are further than before
    const catchUp = (text, now) => {
        update(text, now)
        const at = findNext(curr.code, path, curr.at, isExact)
        if (at === curr.at) {
            return false
        }
        goTo(at, now)
        return true
    }

    const next = (now) => goTo(curr.at + 1, now)

    const goDeeper = (now) => {
        curr.level = Math.min(curr.level + 1, getLast())
        curr.shownAt = now
    }

    // looks at one reading, and says what happened: written, check, stuck or null
    const feed = (text, now) => {
        if (isFinished()) {
            return null
        }
        if (catchUp(text, now)) {
            return 'written'
        }
        const quiet = now - Math.max(curr.changedAt, curr.shownAt)
        if (now - curr.changedAt >= TIMES.pause && !sameCode(curr.code, curr.checked, isExact) && now - curr.checkedAt >= TIMES.checkGap && getStep().code !== '') {
            curr.checked = curr.code
            curr.checkedAt = now
            return 'check'
        }
        const isLong = now - curr.shownAt >= TIMES.long && now - curr.changedAt >= TIMES.pause
        return curr.level < getLast() && (quiet >= TIMES.stuck[curr.level] || isLong) ? 'stuck' : null
    }

    // something about their own code: text, line and the code it is about
    const showTip = (tip, now) => Object.assign(curr, { tip, level: 1, shownAt: now })
    const setChecked = (text) => {
        curr.checked = text
    }
    // nothing was typed since this step began
    const isUntouched = (text) => sameCode(text, curr.before, isExact)

    return { goal, from, start: code || '', getStep, getLater, getCard, getNumber: () => curr.at, isFinished, catchUp, next, goDeeper, feed, showTip, isUntouched, setChecked }
}

module.exports = { createGuide, TIMES }
