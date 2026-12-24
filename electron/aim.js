// points at a line of code. Seconds can pass before a hint is ready, so it looks at the
// window again first, and does not point when the line is no longer there
const { showCard } = require('./pet')
const { pointAt, hidePointer } = require('./pointer')
const { findSpot } = require('../engine/hint')

const createAim = (reader) => {
    let turn = 0
    let target = null

    const aim = async (seen, line) => {
        turn += 1
        const curr = turn
        target = null
        if (line === undefined || line === -1) {
            return hidePointer()
        }
        const now = await reader.look()
        if (curr !== turn) {
            return
        }
        const spot = now.error ? null : findSpot(seen, line, now)
        if (!spot) {
            return hidePointer()
        }
        target = { seen, line, spot }
        pointAt(spot)
    }

    // the page was scrolled, or another tab is open
    const check = (now) => {
        if (!target) {
            return
        }
        const spot = findSpot(target.seen, target.line, now)
        if (!spot || Math.abs(spot.y - target.spot.y) > 8 || Math.abs(spot.x - target.spot.x) > 40) {
            target = null
            hidePointer()
        }
    }

    // a card in the bubble, and the pet's cursor at the line it is about
    const showOn = (seen) => (card) => {
        showCard(card)
        aim(seen, card.line)
    }

    return { showOn, check }
}

module.exports = { createAim }
