// looks at the editor every few seconds, if the person said yes.
// It only reads coding windows, only after something changed, and only on this Mac
const { showMood } = require('./pet')
const { pointAt, hidePointer } = require('./pointer')
const { readData, save } = require('./profile')
const { helpWith, offerFaster, HINT_BUTTONS } = require('./helper')
const { record } = require('./history')
const { createWatch } = require('../engine/watch')
const { findApp, findSite } = require('../engine/editors')

const EVERY = 2500
const HELP = [['Yes, help me', 'help'], ['Not now', 'refuse']]

const createWatcher = (reader, { onState }) => {
    const watch = createWatch()
    let busy = false
    let dirty = true
    let waited = 0
    let asked = false
    let active = false
    let lastTitle = ''
    let latest = null

    const setActive = (state) => {
        if (state !== active) {
            active = state
            onState(state)
        }
    }

    const point = (seen, line) => {
        if (line !== undefined && line !== -1 && seen.spots[line]) {
            pointAt(seen.spots[line])
        }
    }

    const showHint = (seen) => ({ text, line }) => {
        showMood('asking', text, HINT_BUTTONS)
        point(seen, line)
    }

    const act = (event, seen) => {
        const { type } = event
        const { place, problem } = seen
        if (type === 'hello') record({ type: 'open', place, problem })
        if (type === 'accepted') record({ type: 'solved', place, problem })
        if (type === 'changed') hidePointer()
        if (type === 'hello') showMood('watching', event.isKnown ? `${event.problem}! I know this one. Take your time.` : `${event.problem}! Take your time, I'm watching.`)
        if (type === 'contest') showMood('asleep', "This is a live contest, so I'm staying quiet.")
        if (type === 'accepted') offerFaster(seen, showHint(seen))
        if (type === 'samples') showMood('happy', 'The sample tests pass! Ready to submit?')
        if (type === 'edited') showMood('asking', 'You changed your code. Want to check it together?', HELP)
        if (type === 'start') showMood('asking', 'Not sure how to start? I can ask you something that helps.', HELP)
        if (type === 'idle') showMood('asking', 'You went quiet. Want a little nudge?', HELP)
        if (type === 'failed') showMood('worried', `${event.result[0].toUpperCase()}${event.result.slice(1)}. Want me to look at it with you?`, HELP)
        if (type === 'spotted') {
            showMood('asking', 'Something about this line caught my eye. Want a question about it?', HELP)
            point(seen, event.line)
        }
    }

    // a coding window is an editor, or a browser showing a coding site
    const isCoding = ({ app, title }) => {
        const { kind } = findApp(app || '')
        return kind === 'editor' || (kind === 'browser' && findSite(title || '', '') !== null)
    }

    const check = async () => {
        const { watch: agreed } = readData()
        if (agreed === false || !(await reader.isAllowed())) {
            return setActive(false)
        }

        // only the name of the window, not what is in it
        const front = await reader.ask('title')
        if (front.error || !isCoding(front)) {
            return setActive(false)
        }
        if (agreed !== true) {
            if (!asked) {
                asked = true
                showMood('asking', 'Can I watch while you code here? I read it on this Mac, and only save question names and hints.', [['Yes, watch', 'watchYes'], ['Only when I ask', 'watchNo']])
            }
            return
        }

        setActive(true)
        if (front.title !== lastTitle) {
            lastTitle = front.title
            dirty = true
        }

        const { changed, error } = await reader.ask('peek')
        if (error) {
            return
        }
        waited += 1
        if (changed) {
            dirty = true
        }

        // read once the screen is still, or every fourth time while it keeps moving
        if (dirty && (!changed || waited >= 4)) {
            const seen = await reader.look()
            if (seen.error) {
                return
            }
            dirty = changed
            waited = 0
            latest = { ...seen, title: front.title }
        }
        if (latest) {
            const event = watch.feed(latest, Date.now())
            if (event) {
                act(event, latest)
            }
        }
    }

    setInterval(async () => {
        if (busy) {
            return
        }
        busy = true
        try {
            await check()
        } finally {
            busy = false
        }
    }, EVERY)

    const help = async () => {
        watch.accept(Date.now())
        if (!latest) {
            return
        }
        await helpWith(latest, showHint(latest))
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
            setActive(false)
        }
        showMood(state ? 'happy' : 'watching', state ? "Great, I'm watching. I'll speak up when it helps." : 'Okay. Press Control + Option + H when you want me.')
    }

    const goFaster = () => watch.goFaster(Date.now())

    return { help, refuse, goFaster, setWatching, isActive: () => active }
}

module.exports = { createWatcher }
