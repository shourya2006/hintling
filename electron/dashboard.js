const { app, BrowserWindow, nativeTheme, shell } = require('electron')
const path = require('path')
const { page } = require('./files')
const { problems } = require('../engine/problems')
const { topics } = require('../engine/topics')
const { lessons } = require('../engine/lessons')
const { nextTopic, isReady, findTopic } = require('../engine/roadmap')
const { pickSolution } = require('../engine/solution')
const { findInnerLoop, giveHint } = require('../engine/hint')
const { readData } = require('./profile')
const { hidePointer } = require('./pointer')

let win = null

const getState = () => {
    const { known, code, theme } = readData()
    return {
        theme,
        known,
        code,
        next: nextTopic(known),
        topics: topics.map((ele) => ({ ...ele, ready: isReady(known, ele) })),
        // solutions stay here until the person asks for one
        problems: problems.map(({ solutions, ...rest }) => rest)
    }
}

const send = (name, data) => {
    if (win && !win.isDestroyed()) {
        win.webContents.send(name, data)
    }
}

const isDark = () => {
    const { theme } = readData()
    return theme ? theme === 'dark' : nativeTheme.shouldUseDarkColors
}

const openDashboard = (view = 'map', quiet = false) => {
    hidePointer()
    if (win && !win.isDestroyed()) {
        win.show()
        win.focus()
        send('dash:view', view)
        return win
    }

    win = new BrowserWindow({
        width: 1080,
        height: 740,
        minWidth: 900,
        minHeight: 640,
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 18, y: 20 },
        // the right colour from the start, so it never flashes white
        backgroundColor: isDark() ? '#18211f' : '#ffffff',
        show: false,
        webPreferences: { preload: path.join(__dirname, 'preload/dashboard.js') }
    })
    win.loadURL(page('dashboard') + `#${view}`)
    win.once('ready-to-show', () => {
        if (quiet) {
            return win.showInactive()
        }
        app.setActivationPolicy('regular')
        win.show()
        app.focus({ steal: true })
    })
    // the cursor points at a place on the screen, so it is wrong once the window moves
    const events = ['move', 'resize', 'blur', 'minimize', 'hide', 'closed']
    events.forEach((event) => win.on(event, hidePointer))
    win.on('closed', () => {
        win = null
        app.setActivationPolicy('accessory')
    })
    return win
}

const getSolution = (id) => {
    const problem = problems.find((ele) => ele.id === id)
    return problem ? { ...pickSolution(problem, readData().known), title: problem.title } : null
}

// the hint for a line in our own editor
const getLineHint = (id, code) => {
    const problem = problems.find((ele) => ele.id === id)
    if (!problem || findInnerLoop(code) === -1) {
        return null
    }
    return giveHint({ problem: problem.title, code, result: null }, readData().known)
}

const getLesson = (id) => {
    const topic = findTopic(id)
    if (!topic) {
        return null
    }
    const { known } = readData()
    const practice = problems.find((ele) => ele.solutions.some((val) => val.needs.includes(id)))
    return {
        ...topic,
        lesson: lessons[id],
        missing: topic.needs.filter((val) => !known.includes(val)).map((val) => ({ id: val, name: findTopic(val).name })),
        practice: practice ? { id: practice.id, title: practice.title } : null
    }
}

const openVideo = (id) => {
    const topic = findTopic(id)
    if (topic && topic.video) {
        shell.openExternal(topic.video.url)
    }
}

// a place in the window, turned into a place on the screen
const toScreen = (spot) => {
    const { x, y } = win.getContentBounds()
    return { ...spot, x: spot.x + x, y: spot.y + y }
}

const isOpen = () => win !== null && !win.isDestroyed()
const isFocused = () => isOpen() && win.isFocused()

module.exports = { openDashboard, getState, getSolution, getLineHint, getLesson, openVideo, toScreen, send, isOpen, isFocused }
