// reads the window in front, and then helps with what the person asked for
const { showMood } = require('./pet')
const { helpWith, checkStep, answerQuestion, askFirst, getLast } = require('./helper')

const ACTIONS = { guide: helpWith, check: checkStep, ask: answerQuestion }

const createLook = (reader, { showOn }, onSeen = () => {}) => {
    let looking = false
    // apps we do not know, where they said that it is their code
    const allowed = new Set()

    const read = async () => {
        if (await reader.isAllowed()) {
            return reader.look()
        }
        return { error: 'not-allowed' }
    }

    return async (action = 'guide', question = '') => {
        if (looking) {
            return
        }
        looking = true
        showMood('reading', 'Let me look...')

        try {
            const seen = await read()
            onSeen(seen)
            if (seen.contest) {
                showMood('asleep', "This is a live contest, so I'm staying quiet.")
                return
            }
            // a question can be answered without seeing any code
            if (seen.error && action === 'ask') {
                const old = getLast()
                const about = old ? old.seen : { place: 'this Mac', problem: null, code: '', result: null }
                await answerQuestion(about, showOn(about), question)
                return
            }
            if (seen.error === 'not-allowed') {
                showMood('worried', 'I need Screen Recording permission to see your editor. Turn it on for me, then open me again.')
                await reader.askPermission()
                return
            }
            if (seen.error === 'stuck') {
                showMood('worried', "macOS isn't showing me the screen right now. If its Screenshot tool is open, close it and try again.")
                return
            }
            if (seen.error) {
                showMood('worried', "I couldn't read that window. Click on your editor and try again.")
                return
            }
            const isUnknown = seen.kind === 'other' && !seen.problem && !allowed.has(seen.app)
            if (isUnknown && action === 'ask') {
                await answerQuestion({ ...seen, code: '' }, showOn(seen), question)
                return
            }
            if (isUnknown) {
                askFirst("I don't know this app, so I'm not sure this is code you are practising. Should I help with it anyway?", () => {
                    allowed.add(seen.app)
                    return ACTIONS[action](seen, showOn(seen), question)
                })
                return
            }
            await ACTIONS[action](seen, showOn(seen), question)
        } finally {
            looking = false
        }
    }
}

module.exports = { createLook, ACTIONS }
