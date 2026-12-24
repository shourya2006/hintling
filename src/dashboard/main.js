import { makeButton, newSvg, pen, small, CORAL, FRAME } from '../doodle/doodle.js'
import { drawMap } from './map.js'
import { createLearn } from './learn.js'
import { createPractice } from './practice.js'
import { startTheme } from './theme.js'
import { createHistory } from './history.js'

const views = {
    map: document.getElementById('map-view'),
    learn: document.getElementById('learn-view'),
    practice: document.getElementById('practice-view'),
    history: document.getElementById('history-view')
}
const tabs = [...document.querySelectorAll('.tab')]

let state = null
let chosen = null

const openLesson = async (id, isTest) => {
    const topic = await window.dash.getLesson(id)
    showView('learn')
    learn.open(topic, isTest)
}

const learn = createLearn({
    onKnown: (id) => toggle(id, true),
    onOpen: openLesson,
    onBack: () => showView('map'),
    onPractice: (id) => {
        showView('practice')
        practice.openById(id)
    }
})

const practice = createPractice({ onLearn: (id) => openLesson(id, false) })

const history = createHistory({
    onOpen: (title) => {
        showView('practice')
        practice.openByTitle(title)
    }
})

const drawNext = () => {
    const [title, text, row] = document.querySelector('.next').children
    const topic = state.topics.find((ele) => ele.id === chosen) || state.next
    row.replaceChildren()

    if (state.known.length === 0 && !chosen) {
        title.textContent = 'What do you already know?'
        text.textContent = "Tap a circle to tick it. Not sure, or never heard of it? Tap its name."
        return null
    }
    if (!topic) {
        title.textContent = 'You know the whole map!'
        text.textContent = 'Keep it fresh with a practice problem.'
        row.append(makeButton('Practise', () => showView('practice'), { color: CORAL }))
        return null
    }

    const { id, name, ready } = topic
    const teach = (label) => makeButton(label, () => openLesson(id, false), { color: CORAL })
    const test = makeButton('Not sure, test me', () => openLesson(id, true), { color: FRAME, seed: 8 })

    if (state.known.includes(id)) {
        title.textContent = `You know ${small(name)}`
        text.textContent = 'Want to check it, or see it again?'
        row.append(teach('Show me again'), test, makeButton('I forgot this', () => toggle(id, false), { color: FRAME, seed: 6 }))
        return id
    }

    title.textContent = chosen ? `Do you know ${small(name)}?` : `Next: ${small(name)}`
    const leads = topic.leadsTo || []
    if (!ready) {
        text.textContent = 'It builds on topics you have not ticked yet, but you can still look.'
    } else if (leads.length) {
        text.textContent = `You're ready for it, and it helps with ${leads.map(small).join(' and ')}.`
    } else {
        text.textContent = "You're ready for it."
    }
    row.append(teach(chosen ? "I don't, teach me" : 'Teach me'), test, makeButton('I know this', () => toggle(id, true), { color: FRAME, seed: 6 }))
    return id
}

const render = () => {
    const focus = drawNext()
    drawMap(document.getElementById('map'), {
        topics: state.topics,
        known: state.known,
        focus,
        onToggle: toggle,
        onOpen: (id) => {
            chosen = id
            render()
        }
    })
    practice.setState(state)
}

const toggle = async (id, on) => {
    state = await window.dash.setKnown(id, on)
    chosen = null
    render()
}

const showView = (name) => {
    window.dash.clearPointer()
    const view = views[name] ? name : 'map'
    Object.keys(views).forEach((key) => {
        views[key].hidden = key !== view
    })
    const active = view === 'learn' ? 'map' : view
    tabs.forEach((tab) => {
        tab.querySelectorAll('svg').forEach((ele) => ele.remove())
        if (tab.dataset.view !== active) {
            tab.removeAttribute('aria-current')
            return
        }
        tab.setAttribute('aria-current', 'page')
        const svg = newSvg()
        tab.append(svg)
        svg.append(pen(svg).line(2, 3, tab.offsetWidth - 2, 3, { seed: 4, roughness: 1.8, stroke: CORAL, strokeWidth: 2.2 }))
    })
    if (view === 'practice') {
        practice.start()
    }
    if (view === 'history') {
        history.load()
    }
}

tabs.forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)))
document.getElementById('leave').addEventListener('click', () => showView('map'))
// a place is the name of a view, or learn/hashing for one lesson
const goTo = (place) => {
    const [view, id] = place.split('/')
    if (view === 'learn' && id) {
        return openLesson(id, false)
    }
    showView(view)
}

window.dash.onView(goTo)
window.dash.onLook(({ action, text }) => {
    if (action !== 'ask') {
        showView('practice')
    }
    practice.sendSeen(action, text)
})

const start = async () => {
    state = await window.dash.getState()
    startTheme(state.theme)
    await document.fonts.ready
    goTo(location.hash.slice(1))
    render()
}

start()
window.practice = practice
window.openLesson = openLesson
