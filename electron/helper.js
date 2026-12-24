// picks where a hint comes from: the written ones first, then the AI if the person agreed.
// The same hint is never given twice for the same problem
const { showMood } = require('./pet')
const { askHint, findService } = require('./tutor')
const { record } = require('./history')
const { readData, save } = require('./profile')
const { getHints, hasStarted, sameCode, findChange } = require('../engine/hint')

const memory = {}
let waiting = null

const helpWith = async (seen, show) => {
    const { known, ai, aiService } = readData()
    const key = `${seen.place} ${seen.problem}`
    memory[key] = memory[key] || { given: [], code: '' }
    const curr = memory[key]
    const code = seen.code || ''

    const give = (hint, from = 'written') => {
        curr.given.push(hint.text)
        curr.code = code
        record({ type: seen.result === 'accepted' ? 'solved' : 'hint', place: seen.place, problem: seen.problem, text: hint.text, from })
        show(hint)
    }

    const next = getHints(seen, known).find((ele) => !curr.given.includes(ele.text))
    if (next && !seen.onlyAi) {
        return give(next)
    }
    if (!hasStarted(code)) {
        return show({ text: 'Try writing one line, even a wrong one. What would it be?', line: -1 })
    }

    const showLast = () => {
        const line = curr.code !== '' && !sameCode(curr.code, code) ? findChange(curr.code, code) : -1
        curr.code = code
        if (line !== -1) {
            return show({ text: 'You changed this line. What does it do now?', line })
        }
        show({ text: 'Try your code by hand on a tiny example. Where does it first go wrong?', line: -1 })
    }

    if (ai === false) {
        return showLast()
    }

    const service = await findService()
    if (!service) {
        return showLast()
    }
    // a yes only counts for the service it was given to
    if (ai !== true || aiService !== service) {
        waiting = { seen, show, service }
        const extra = service === 'Google Gemini' ? ' People at Google may read it.' : ''
        return showMood('asking', `For this I'd send your code to ${service}, an AI service online.${extra} Is that okay?`, [['Yes, send it', 'aiYes'], ['No, keep it here', 'aiNo']])
    }

    showMood('reading', 'Let me think...')
    const timer = setTimeout(() => showMood('reading', 'Still thinking. The AI is slow right now...'), 8000)
    const hint = await askHint(seen, known)
    clearTimeout(timer)
    if (hint && !curr.given.includes(hint.text)) {
        return give(hint, 'ai')
    }
    showLast()
}

const answerAi = async (state) => {
    const curr = waiting
    save({ ai: state, aiService: curr ? curr.service : await findService() })
    waiting = null
    if (curr) {
        return helpWith(curr.seen, curr.show)
    }
    showMood('watching')
}

module.exports = { helpWith, answerAi }
