// picks where a hint comes from: the AI first if the person agreed, and the written ones otherwise.
// The same hint is never given twice for the same problem
const { showMood } = require('./pet')
const { askHint, findService } = require('./tutor')
const { record } = require('./history')
const { readData, save } = require('./profile')
const { getHints, getFasterHint, hasStarted, sameCode, findChange, findInnerLoop } = require('../engine/hint')
const { findTopic } = require('../engine/roadmap')

const HINT_BUTTONS = [['Simpler', 'simpler'], ['Another one', 'another']]

const memory = {}
let waiting = null
let last = null
let lesson = null

const getMemory = ({ place, problem }) => {
    const key = `${place} ${problem}`
    memory[key] = memory[key] || { given: [], code: '', goal: null, step: 0, from: 0, passed: '', fast: '' }
    return memory[key]
}

const isFailure = (result) => result !== null && result !== undefined && result !== 'accepted' && result !== 'samples passed'

// a faster way is only the goal while the code still works
const findGoal = (seen) => (isFailure(seen.result) ? null : getMemory(seen).goal)

// the hint that "Simpler" and "Another one" are about
const remember = (seen, show, hint) => {
    last = { seen, show, hint }
}

const present = (seen, show, hint) => {
    remember(seen, show, hint)
    show(hint)
}

const give = (seen, show, hint, from = 'written') => {
    const curr = getMemory(seen)
    // a simpler version stays on the same step
    if (findGoal(seen) && !hint.isSimpler) {
        curr.step += 1
    }
    curr.given.push(hint.text)
    curr.code = seen.code || ''
    record({ type: 'hint', place: seen.place, problem: seen.problem, text: hint.text, from, goal: findGoal(seen) })
    present(seen, show, hint)
}

// the service that may be used now, or null. A yes only counts for the service it was given to
const findAgreed = async () => {
    const { ai, aiService } = readData()
    if (ai !== true) {
        return null
    }
    const service = await findService()
    return service === aiService ? service : null
}

const askPermission = (service, run) => {
    waiting = { service, run }
    const extra = service === 'Google Gemini' ? ' People at Google may read it.' : ''
    showMood('asking', `For this I'd send your code to ${service}, an AI service online.${extra} Is that okay?`, [['Yes, send it', 'aiYes'], ['No, keep it here', 'aiNo']])
}

const think = async (seen) => {
    const { given, from, step } = getMemory(seen)
    const goal = findGoal(seen)
    const asked = given.slice(goal ? from : 0)
    showMood('reading', 'Let me think...')
    const timer = setTimeout(() => showMood('reading', 'Still thinking. The AI is slow right now...'), 8000)
    const hint = await askHint({ ...seen, goal, step: seen.simpler ? Math.max(step - 1, 0) : step, avoid: asked.slice(-4) }, readData().known)
    clearTimeout(timer)
    return hint && !given.includes(hint.text) ? hint : null
}

// ---------- after it is accepted: the way to a faster solution ----------
const offerFaster = (seen, show) => {
    const curr = getMemory(seen)
    const again = curr.goal !== null
    remember(seen, show, null)
    curr.passed = seen.code || ''

    if (curr.fast !== '' && sameCode(curr.fast, curr.passed)) {
        curr.goal = null
        return showMood('happy', "Accepted, and it's the fast way now. Really nice work!")
    }
    const text = again ? 'It passes! Want me to check if it can go faster still?' : 'Accepted! Well done. Want to find a faster way together?'
    showMood('happy', text, [['Yes, guide me', 'faster'], ['Not now', 'enough']])
}

const startFaster = () => {
    if (!last) {
        return showMood('watching')
    }
    const { seen, show } = last
    const curr = getMemory(seen)
    if (curr.goal === null) {
        curr.goal = 'faster'
        curr.from = curr.given.length
        curr.step = 0
    }
    return helpWith(seen, show)
}

const stopFaster = () => {
    if (last) {
        getMemory(last.seen).goal = null
    }
    showMood('watching')
}

const finishFaster = (seen) => {
    const curr = getMemory(seen)
    curr.fast = seen.code
    if (sameCode(curr.passed, seen.code)) {
        curr.goal = null
        return showMood('happy', "I can't think of a faster way than this. Really nice work!")
    }
    showMood('happy', 'This looks like the fast way! Run it and see if it passes.')
}

const offerLesson = (id) => {
    lesson = id
    showMood('asking', `A faster way uses "${findTopic(id).name}", and you haven't ticked that yet. Want to learn it first?`, [['Teach me', 'teach'], ['Not now', 'enough']])
}

const getLesson = () => lesson

const helpWith = async (seen, show) => {
    const { known, ai } = readData()
    const curr = getMemory(seen)
    const code = seen.code || ''
    const started = hasStarted(code)

    if (seen.result === 'accepted' && curr.goal === null) {
        record({ type: 'solved', place: seen.place, problem: seen.problem })
        return offerFaster(seen, show)
    }

    const goal = findGoal(seen)
    const agreed = started ? await findAgreed() : null
    if (agreed) {
        const hint = await think(seen)
        if (hint && hint.done) {
            return finishFaster(seen)
        }
        if (hint && hint.needs && findTopic(hint.needs)) {
            return offerLesson(hint.needs)
        }
        if (hint && hint.text) {
            return give(seen, show, hint, 'ai')
        }
    }

    const written = goal ? [getFasterHint(seen, known)].filter((ele) => ele !== null) : getHints(seen, known)
    if (goal && written.length && written[0].needs) {
        return offerLesson(written[0].needs)
    }
    const next = written.find((ele) => !curr.given.includes(ele.text))
    if (next && !seen.onlyAi) {
        return give(seen, show, next)
    }
    if (!started) {
        return present(seen, show, { text: 'Try writing one line, even a wrong one. What would it be?', line: -1 })
    }

    if (!agreed && ai !== false) {
        const service = await findService()
        if (service) {
            return askPermission(service, () => helpWith(seen, show))
        }
    }

    if (goal) {
        return present(seen, show, { text: 'Which line of your code runs the most times?', line: findInnerLoop(code) })
    }

    const line = curr.code !== '' && !sameCode(curr.code, code) ? findChange(curr.code, code) : -1
    curr.code = code
    if (line !== -1) {
        return present(seen, show, { text: 'You changed this line. What does it do now?', line })
    }
    present(seen, show, { text: 'Try your code by hand on a tiny example. Where does it first go wrong?', line: -1 })
}

// the same idea as the last hint, in easier words
const makeSimpler = async () => {
    if (!last || !last.hint) {
        return showMood('watching')
    }
    const { seen, show, hint } = last
    const canAsk = hasStarted(seen.code || '')
    const agreed = canAsk ? await findAgreed() : null

    if (agreed) {
        const ans = await think({ ...seen, simpler: hint.text })
        if (ans && ans.text) {
            return give(seen, show, { ...ans, isSimpler: true, line: ans.line === -1 ? hint.line : ans.line }, 'ai')
        }
    } else if (canAsk && readData().ai !== false) {
        const service = await findService()
        if (service) {
            return askPermission(service, makeSimpler)
        }
    }

    const text = hint.line === -1
        ? 'Take the smallest example you can think of. What should the answer be?'
        : 'Look only at this line. With a list of just two numbers, what does it do first?'
    show({ text, line: hint.line })
}

const getLast = () => last

const answerAi = async (state) => {
    const curr = waiting
    save({ ai: state, aiService: curr ? curr.service : await findService() })
    waiting = null
    if (curr) {
        return curr.run()
    }
    showMood('watching')
}

module.exports = { helpWith, makeSimpler, remember, getLast, getLesson, offerFaster, startFaster, stopFaster, answerAi, HINT_BUTTONS }
