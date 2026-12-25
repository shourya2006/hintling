// looks at the editor every few seconds, if the person said yes.
// It only reads coding windows, only after something changed, and only on this Mac
const { powerMonitor } = require('electron')
const { showMood } = require('./pet')
const { hidePointer } = require('./pointer')
const { readData, save } = require('./profile')
const { helpWith, showMistake, offerFaster, follow, isGuided } = require('./helper')
const { record } = require('./history')
const { createWatch } = require('../engine/watch')
const { findApp, findSite } = require('../engine/editors')

const EVERY = 2500
// nobody has touched the Mac for this many seconds
const AWAY = 180
const HELP = [['Yes, guide me', 'help'], ['Not now', 'refuse']]
// while the steps are open, only these are worth saying besides the steps
const LOUD = ['contest', 'accepted', 'failed', 'spotted', 'samples']

const createWatcher = (reader, eyes, { showOn, check: checkAim }, { onState, isTyping, every = EVERY }) => {
    const watch = createWatch()
    let busy = false
    let dirty = true
    let waited = 0
    let asked = false
    let active = false
    let why = ''
    let lastTitle = ''
    let latest = null
    let stuck = 0
    // pages whose name does not say which site they are on, found by looking at them once
    const pages = new Set()

    // the menu always says why it is watching or not
    const setActive = (state, reason, app = '') => {
        if (state !== active || reason !== why) {
            active = state
            why = reason
            onState({ isActive: state, why: reason, app })
        }
    }

    const onError = (error) => {
        if (error !== 'stuck') {
            return setActive(false, "Not watching: I can't see this window")
        }
        stuck += 1
        setActive(false, 'Not watching: macOS is not showing me the screen')
        if (stuck === 2) {
            showMood('worried', "macOS isn't showing me the screen right now. If its Screenshot tool is open, close it. I'll keep trying.")
        }
    }

    const act = (event, seen) => {
        const { type } = event
        const { place, problem } = seen
        if (type === 'hello') record({ type: 'open', place, problem })
        if (type === 'accepted') record({ type: 'solved', place, problem })
        if (type === 'changed') hidePointer()
        if (type === 'hello') showMood('watching', `${event.problem}! Want to go through it step by step, or try it alone first?`, [['Guide me', 'help'], ["I'll try first", 'close']])
        if (type === 'contest') showMood('asleep', "This is a live contest, so I'm staying quiet.")
        if (type === 'accepted') offerFaster(seen, showOn(seen))
        if (type === 'samples') showMood('happy', 'The sample tests pass! Ready to submit?')
        if (type === 'edited') showMood('asking', 'You changed your code. Want me to check it?', HELP)
        if (type === 'start') showMood('asking', 'Not sure how to start? I can take you through it, one small step at a time.', HELP)
        if (type === 'idle') showMood('asking', 'You went quiet. Want me to show you the next step?', HELP)
        if (type === 'failed') showMood('worried', `${event.result[0].toUpperCase()}${event.result.slice(1)}. Want me to find out why?`, HELP)
        if (type === 'spotted') showMistake(seen, showOn(seen), event)
    }

    // a coding window is an editor, or a browser showing a coding site
    const isCoding = ({ app, title }) => {
        const { kind } = findApp(app || '')
        return kind === 'editor' || (kind === 'browser' && (findSite(title || '', '') !== null || pages.has(title)))
    }

    // they asked for help on a page, so now it is known that this is a coding site
    const onSeen = ({ kind, site, title }) => {
        if (kind === 'browser' && site && title) {
            pages.add(title)
        }
    }

    const askToWatch = () => {
        setActive(false, 'Not watching: waiting for your yes')
        if (!asked) {
            asked = true
            showMood('asking', 'Can I watch while you code here? I read it on this Mac, and only save question names, my hints and what you ask me.', [['Yes, watch', 'watchYes'], ['Only when I ask', 'watchNo']])
        }
    }

    const speak = () => {
        // nothing may pop up while they write a question
        if (!latest || isTyping()) {
            return
        }
        const event = watch.feed(latest, Date.now())
        const guided = isGuided(latest)
        const isLoud = event !== null && LOUD.includes(event.type)
        if (event && (isLoud || !guided || event.type === 'changed')) {
            act(event, latest)
        }
        // not awaited, because a check by the AI takes a while
        if (guided && !isLoud && powerMonitor.getSystemIdleTime() < AWAY) {
            follow(latest, showOn(latest))
        }
    }

    const check = async () => {
        const { watch: agreed } = readData()
        if (agreed === false) {
            return setActive(false, 'Not watching: turned off')
        }

        // the page itself is exact, quick and needs no picture
        const page = await eyes.readPage()
        if (page && agreed !== true) {
            return askToWatch()
        }
        if (page) {
            stuck = 0
            dirty = true
            latest = page
            setActive(true, 'Watching LeetCode, with your exact code')
            checkAim(page)
            return speak()
        }

        const { allowed, error: noAnswer } = await reader.ask('allowed')
        if (noAnswer) {
            return onError(noAnswer)
        }
        if (!allowed) {
            return setActive(false, 'Not watching: Screen Recording is not allowed yet')
        }

        // only the name of the window, not what is in it
        const front = await reader.ask('title')
        if (front.error) {
            return onError(front.error)
        }
        if (!isCoding(front)) {
            stuck = 0
            return setActive(false, 'Not watching: no code editor or coding site in front', front.app)
        }
        if (agreed !== true) {
            return askToWatch()
        }

        if (front.title !== lastTitle) {
            lastTitle = front.title
            dirty = true
        }

        const { changed, error } = await reader.ask('peek')
        if (error) {
            return onError(error)
        }
        stuck = 0
        setActive(true, `Watching ${findSite(front.title || '', '') || findApp(front.app).name}`)
        waited += 1
        if (changed) {
            dirty = true
        }

        // read once the screen is still, or every fourth time while it keeps moving
        if (dirty && (!changed || waited >= 4)) {
            const seen = await reader.look()
            if (seen.error) {
                return onError(seen.error)
            }
            dirty = changed
            waited = 0
            latest = { ...seen, title: front.title }
            checkAim(seen)
        }
        speak()
    }

    const timer = setInterval(async () => {
        if (busy) {
            return
        }
        busy = true
        try {
            await check()
        } finally {
            busy = false
        }
    }, every)

    const help = async () => {
        watch.accept(Date.now())
        latest = (await eyes.readPage()) || latest
        if (!latest) {
            return
        }
        const focus = latest.focus === null ? watch.getFocus() : latest.focus
        await helpWith({ ...latest, focus }, showOn(latest))
    }

    const refuse = () => {
        watch.refuse()
        hidePointer()
        showMood('watching')
    }

    const setWatching = (state) => {
        save({ watch: state })
        dirty = true
        latest = null
        if (!state) {
            setActive(false, 'Not watching: turned off')
        }
        showMood(state ? 'happy' : 'watching', state ? "Great, I'm watching. I'll speak up when it helps." : 'Okay. Press Control + Option + H when you want me.')
    }

    const goFaster = () => watch.goFaster(Date.now())

    return { help, refuse, goFaster, setWatching, onSeen, getWhy: () => why, stop: () => clearInterval(timer) }
}

module.exports = { createWatcher }
