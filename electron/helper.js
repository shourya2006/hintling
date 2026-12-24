// picks where a hint comes from: the written ones first, then the AI if the person agreed
const { showMood } = require('./pet')
const { askHint } = require('./tutor')
const { readData, setAi } = require('./profile')
const { giveHint, findProblem } = require('../engine/hint')

const visited = new Set()
let waiting = null

const helpWith = async (seen, show) => {
    const { known, ai } = readData()
    const written = giveHint(seen, known)
    const key = `${seen.place} ${seen.problem}`
    const isFirst = !visited.has(key)
    visited.add(key)

    const hasWritten = findProblem(seen.problem) !== null && isFirst && !seen.skipWritten
    if (!seen.code || seen.result === 'accepted' || hasWritten || ai === false) {
        return show(written)
    }

    if (ai !== true) {
        waiting = { seen, show }
        showMood('asking', "For this I'd send your code to Google's free AI. People at Google may read it. Is that okay?", [['Yes, send it', 'aiYes'], ['No, keep it here', 'aiNo']])
        return
    }

    showMood('reading', 'Let me think...')
    const timer = setTimeout(() => showMood('reading', 'Still thinking. The AI is slow right now...'), 8000)
    const hint = await askHint(seen, known)
    clearTimeout(timer)
    show(hint || written)
}

const answerAi = (state) => {
    setAi(state)
    const curr = waiting
    waiting = null
    if (curr) {
        return helpWith({ ...curr.seen, skipWritten: true }, curr.show)
    }
    showMood('watching')
}

module.exports = { helpWith, answerAi }
