// leads someone through a problem in steps. Certain mistakes come first, then the steps written by
// hand if they fit the code, then the AI if the person agreed
const { showMood } = require('./pet')
const { askTutor, findService } = require('./tutor')
const { record } = require('./history')
const { readData, save } = require('./profile')
const { findMistakes, hasStarted, sameCode, findPart, findMoved } = require('../engine/hint')
const { createPath, findWritten, getGeneral } = require('../engine/steps')
const { createGuide } = require('../engine/guide')
const { findTopic } = require('../engine/roadmap')

const DONE = ['I did it', 'check']
const STUCK = ["I'm stuck", 'stuck']
const CODE = ['Show the code', 'stuck']
const SKIP = ['Go on anyway', 'skip']

const PROBLEMS = {
    limit: 'The free AI limit is used up for now. Try again in a few minutes.',
    offline: "I can't reach the AI. Is the internet on?",
    'bad-key': 'The AI key does not work any more. Add a new one with: npm run key'
}

const memory = {}
let waiting = null
let last = null
let lesson = null

const getMemory = ({ place, problem }) => {
    const key = `${place} ${problem}`
    memory[key] = memory[key] || { guide: null, told: [], talk: [], extra: [], goal: null, passed: '', fast: '', failed: '' }
    return memory[key]
}

const isFailure = (result) => result !== null && result !== undefined && result !== 'accepted' && result !== 'samples passed'

// a faster way is only the goal while the code still works
const findGoal = (seen) => (isFailure(seen.result) ? null : getMemory(seen).goal)

// after a failed run the mistake can be anywhere, but once they type again it is about their line
const findWork = (seen) => {
    const curr = getMemory(seen)
    const code = seen.code || ''
    if (!isFailure(seen.result)) {
        curr.failed = ''
    } else if (curr.failed === '') {
        curr.failed = code
    }
    return curr.failed !== '' && sameCode(curr.failed, code, seen.isExact) ? null : findPart(code, seen.focus)
}

// what the buttons under the bubble are about
const present = (seen, show, card) => {
    last = { seen, show }
    show({ mood: 'asking', canAsk: true, line: -1, ...card })
}

// ---------- asking before code leaves the Mac ----------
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

// any other question that needs a yes before going on
const askFirst = (text, run) => {
    waiting = { run }
    showMood('asking', text, [['Yes, help me', 'anyway'], ['No', 'close']])
}

const answerAi = async (state) => {
    const curr = waiting
    save({ ai: state, aiService: curr ? curr.service : await findService() })
    waiting = null
    if (curr) {
        return curr.run()
    }
    showMood('watching')
}

// topics they know, and the ones they want to use anyway
const findKnown = (seen) => [...readData().known, ...getMemory(seen).extra]

const think = async (text, type, data) => {
    showMood('reading', text)
    const timer = setTimeout(() => showMood('reading', 'Still thinking. The AI is slow right now...'), 9000)
    const ans = await askTutor(type, { ...data, known: findKnown(data) })
    clearTimeout(timer)
    return ans
}

// ---------- one step ----------
const getButtons = ({ level, isLast, isTip }) => {
    const more = isLast ? [] : [level === 0 ? STUCK : CODE]
    return isTip ? [DONE, ...more, SKIP] : [DONE, ...more]
}

const showStep = (seen, show, lead = '') => {
    const { guide } = getMemory(seen)
    const { place, problem } = seen
    const card = guide.getCard()
    // the line belongs to the code from when the way was made, or to what was checked
    const line = findMoved(card.start, card.line, seen.code)
    // only words are kept, never the code
    const kept = card.code ? `Saw the code for "${guide.getStep().title}".` : card.text
    record({ type: 'hint', place, problem, text: kept, from: guide.from, goal: guide.goal })
    present(seen, show, { ...card, line, text: lead === '' ? card.text : `${lead} ${card.text}`, buttons: getButtons(card) })
}

const finish = (seen, show, lead = 'Yes!') => {
    const { guide } = getMemory(seen)
    const text = guide.from === 'general' ? 'Now run it. If something is off, ask me again.' : 'That was the last step. Run it and see if it passes.'
    present(seen, show, { mood: 'happy', text: `${lead} ${text}` })
}

const goOn = (seen, show, lead) => {
    const { guide } = getMemory(seen)
    return guide.isFinished() ? finish(seen, show, lead) : showStep(seen, show, lead)
}

const offerLesson = (id, seen, show) => {
    const goal = findGoal(seen)
    lesson = id
    last = { seen, show }
    waiting = { run: () => {
        getMemory(seen).extra.push(id)
        return makeGuide(seen, show)
    } }
    const other = goal ? ['Not now', 'enough'] : ['Guide me anyway', 'anyway']
    showMood('asking', `${goal ? 'A faster way' : 'This one'} uses "${findTopic(id).name}", and you haven't ticked that yet. Want to learn it first?`, [['Teach me', 'teach'], other])
}

const startGuide = (seen, show, path, lead = '') => {
    const curr = getMemory(seen)
    curr.guide = createGuide(path, { code: seen.code, goal: findGoal(seen), isExact: seen.isExact }, Date.now())
    goOn(seen, show, curr.guide.isFinished() ? 'Your code looks complete.' : lead)
}

const goAnyway = () => {
    const curr = waiting
    waiting = null
    return curr ? curr.run() : showMood('watching')
}

// ---------- mistakes that are certain need no AI ----------
// first what is wrong and what to do, then how it looks, starting with the line they are on
const findMistake = (seen) => {
    const curr = getMemory(seen)
    const work = findWork(seen)
    const isHere = (ele) => (work !== null && ele.line === work.line ? 0 : 1)
    const all = findMistakes(seen.code || '', seen.isExact)
    // once it is fixed, the same mistake may be told again
    curr.told = curr.told.filter((text) => all.some((ele) => ele.text === text || ele.easy === text))
    const { told } = curr
    const found = all
        .sort((a, b) => isHere(a) - isHere(b))
        .find((ele) => !told.includes(ele.text) || !told.includes(ele.easy))
    return found ? { ...found, isAgain: told.includes(found.text) } : null
}

const showMistake = (seen, show, { text, easy, line, isAgain }) => {
    const { told } = getMemory(seen)
    told.push(isAgain ? easy : text)
    record({ type: 'hint', place: seen.place, problem: seen.problem, text, goal: findGoal(seen) })
    present(seen, show, {
        title: 'Fix this first', line,
        text: isAgain ? 'It looks like this:' : text,
        code: isAgain ? easy : '',
        buttons: isAgain ? [['I fixed it', 'guide']] : [['I fixed it', 'guide'], ['Show me how', 'guide']]
    })
}

// ---------- finding the way ----------
const finishFaster = (seen) => {
    const curr = getMemory(seen)
    curr.fast = seen.code
    curr.guide = null
    if (sameCode(curr.passed, seen.code, seen.isExact)) {
        curr.goal = null
        return showMood('happy', "I can't think of a faster way than this. Really nice work!")
    }
    showMood('happy', 'This looks like the fast way! Run it and see if it passes.')
}

const makeGuide = async (seen, show) => {
    const { ai } = readData()
    const goal = findGoal(seen)
    const work = findWork(seen)
    const written = findWritten(seen, findKnown(seen), goal)

    if (written && written.done) {
        return finishFaster(seen)
    }
    if (written && written.needs) {
        return offerLesson(written.needs, seen, show)
    }
    // code that is complete but fails needs a closer look than the written steps can give
    const isComplete = written && createGuide(written.path, { code: seen.code, isExact: seen.isExact }, 0).isFinished()
    if (written && !(isComplete && isFailure(seen.result))) {
        return startGuide(seen, show, written.path)
    }

    const canAsk = hasStarted(seen.code || '') || Boolean(seen.problem)
    const agreed = canAsk ? await findAgreed() : null
    let lead = ''
    if (agreed) {
        const text = isFailure(seen.result) ? 'Let me find out why...' : 'Let me plan the way...'
        const { code, steps, done, needs, error } = await think(text, 'path', { ...seen, part: goal ? null : work, goal })
        if (done && goal) {
            return finishFaster(seen)
        }
        if (done) {
            return present(seen, show, { mood: 'happy', text: 'This looks finished to me. Run it and see if it passes.' })
        }
        if (needs && findTopic(needs)) {
            return offerLesson(needs, seen, show)
        }
        if (steps) {
            return startGuide(seen, show, createPath({ code, steps, from: 'ai' }))
        }
        lead = error === 'limit' ? 'The free AI limit is used up for now, so here is a way that always works.' : "The AI couldn't help this time, so here is a way that always works."
    } else if (canAsk && ai !== false) {
        const service = await findService()
        if (service) {
            return askPermission(service, () => helpWith(seen, show))
        }
    }
    startGuide(seen, show, getGeneral(), lead)
}

// the way fits until it is finished, a run fails in a new way, or the goal is another one
const isFitting = (seen) => {
    const curr = getMemory(seen)
    const { guide } = curr
    if (!guide || guide.isFinished() || guide.goal !== findGoal(seen)) {
        return false
    }
    findWork(seen)
    return curr.failed === '' || sameCode(guide.start, curr.failed, seen.isExact)
}

const helpWith = async (seen, show) => {
    const curr = getMemory(seen)
    if (seen.result === 'accepted' && curr.goal === null) {
        record({ type: 'solved', place: seen.place, problem: seen.problem })
        return offerFaster(seen, show)
    }
    const mistake = findMistake(seen)
    if (mistake) {
        return showMistake(seen, show, mistake)
    }
    if (!isFitting(seen)) {
        return makeGuide(seen, show)
    }
    const isFurther = curr.guide.catchUp(seen.code, Date.now())
    goOn(seen, show, isFurther ? 'Yes, that works.' : '')
}

// ---------- "I did it" ----------
const askCheck = (seen) => {
    const { guide } = getMemory(seen)
    const { title, say, code } = guide.getStep()
    return { ...seen, step: { title, say, code, later: guide.getLater().join(', ') } }
}

const checkStep = async (seen, show) => {
    const { guide } = getMemory(seen)
    const mistake = guide ? findMistake(seen) : null
    if (mistake) {
        return showMistake(seen, show, mistake)
    }
    if (!isFitting(seen)) {
        return helpWith(seen, show)
    }
    const now = Date.now()
    if (guide.catchUp(seen.code, now)) {
        return goOn(seen, show, 'Yes, that works.')
    }
    if (guide.getStep().code === '') {
        guide.next(now)
        return goOn(seen, show, 'Good.')
    }
    if (guide.isUntouched(seen.code || '')) {
        const card = guide.getCard()
        return present(seen, show, { isBrief: true, title: card.title, text: "I can't see anything new in your code yet. Write this step, then tell me again.", buttons: getButtons({ ...card, isTip: true }) })
    }

    const number = guide.getNumber()
    const agreed = await findAgreed()
    const { state, text, line } = agreed ? await think('Let me check...', 'check', askCheck(seen)) : {}
    // they typed on in the meantime, and the next step is already open
    if (guide.getNumber() !== number) {
        return
    }
    guide.setChecked(seen.code)
    if (state === 'missing') {
        guide.showTip({ text, line, start: seen.code }, Date.now())
        return showStep(seen, show)
    }
    if (state === 'other') {
        return makeGuide(seen, show)
    }
    guide.next(Date.now())
    goOn(seen, show, state === 'done' ? 'Yes, that works.' : "I couldn't check it, so I trust you.")
}

// one level deeper: what exactly to write, and then the lines
const goDeeper = () => {
    if (!last) {
        return showMood('watching')
    }
    const { seen, show } = last
    const { guide } = getMemory(seen)
    if (!guide || guide.isFinished()) {
        return helpWith(seen, show)
    }
    guide.goDeeper(Date.now())
    showStep(seen, show)
}

const skip = () => {
    const { guide } = last ? getMemory(last.seen) : {}
    if (!guide || guide.isFinished()) {
        return showMood('watching')
    }
    guide.next(Date.now())
    goOn(last.seen, last.show, 'Okay.')
}

// ---------- questions they type ----------
const answerQuestion = async (seen, show, question) => {
    const curr = getMemory(seen)
    const agreed = await findAgreed()
    if (!agreed) {
        const service = await findService()
        const run = () => (readData().ai ? answerQuestion(seen, show, question) : showMood('watching', 'Okay, it stays here. The steps work without it.'))
        return service ? askPermission(service, run) : showMood('worried', 'I need an AI key to answer questions. Add one with: npm run key')
    }

    const isGuided = curr.guide && !curr.guide.isFinished()
    const { text, code, line, error } = await think('Let me think...', 'ask', { ...(isGuided ? askCheck(seen) : seen), question, talk: curr.talk })
    if (!text) {
        return present(seen, show, { mood: 'worried', text: PROBLEMS[error] || "I couldn't answer that. Try asking it in another way." })
    }
    curr.talk.push({ question, answer: text })
    record({ type: 'hint', place: seen.place, problem: seen.problem, text, question, from: 'ai', goal: findGoal(seen) })
    present(seen, show, { title: seen.problem ? `About ${seen.problem}` : '', text, code, line, buttons: isGuided ? [['Back to my step', 'step']] : [['Guide me', 'guide']] })
}

const showAgain = () => {
    const { guide } = last ? getMemory(last.seen) : {}
    return guide && !guide.isFinished() ? showStep(last.seen, last.show) : showMood('watching')
}

// ---------- following along while they type ----------
const isGuided = (seen) => {
    const { guide } = getMemory(seen)
    return guide !== null && !guide.isFinished()
}

const follow = async (seen, show) => {
    const { guide } = getMemory(seen)
    if (!isGuided(seen)) {
        return
    }
    const event = guide.feed(seen.code || '', Date.now())
    if (event === 'written') {
        return goOn(seen, show, 'Yes, that works.')
    }
    if (event === 'stuck') {
        guide.goDeeper(Date.now())
        return showStep(seen, show, 'Still on this one?')
    }
    // a quiet look, so it only speaks when the step is done
    if (event !== 'check' || !(await findAgreed())) {
        return
    }
    const number = guide.getNumber()
    const { state } = await askTutor('check', { ...askCheck(seen), known: findKnown(seen), isQuiet: true })
    if (guide !== getMemory(seen).guide || guide.getNumber() !== number) {
        return
    }
    if (state === 'done') {
        guide.next(Date.now())
        goOn(seen, show, 'Yes, that works.')
    }
}

// ---------- after it is accepted: the way to a faster solution ----------
const offerFaster = (seen, show) => {
    const curr = getMemory(seen)
    const again = curr.goal !== null
    last = { seen, show }
    curr.passed = seen.code || ''
    curr.guide = null

    if (curr.fast !== '' && sameCode(curr.fast, curr.passed, seen.isExact)) {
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
    getMemory(last.seen).goal = 'faster'
    return helpWith(last.seen, last.show)
}

const stopFaster = () => {
    if (last) {
        getMemory(last.seen).goal = null
    }
    showMood('watching')
}

const getLast = () => last
const getLesson = () => lesson

module.exports = { helpWith, checkStep, answerQuestion, showMistake, goDeeper, skip, askFirst, goAnyway, showAgain, follow, isGuided, getLast, getLesson, offerFaster, startFaster, stopFaster, answerAi }
