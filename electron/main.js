const { app, Menu, Tray, globalShortcut, ipcMain, nativeImage, screen } = require('electron')
const path = require('path')
const { registerScheme, serveFiles } = require('./files')
const { createPet, showMood, showCard, stopTyping, setTouchable, setSize } = require('./pet')
const { pointAt, hidePointer, closePointer } = require('./pointer')
const { createReader } = require('./reader')
const { createPage } = require('./page')
const { createEyes } = require('./eyes')
const { connectBrowser } = require('./connect')
const { createLook, ACTIONS } = require('./look')
const { createWatcher } = require('./watcher')
const { createAim } = require('./aim')
const dashboard = require('./dashboard')
const profile = require('./profile')
const history = require('./history')
const { addLine } = require('./log')
const { goDeeper, skip, goAnyway, showAgain, follow, isGuided, getLesson, offerFaster, startFaster, stopFaster, answerAi } = require('./helper')
const { findApp } = require('../engine/editors')

const HELPER = path.join(__dirname, '../dist/native/reader').replace('app.asar', 'app.asar.unpacked')

let pet = null
let tray = null
let reader = null
let page = null
let look = null
let watcher = null
let quitting = false
let typing = false
// the question and code on the Practice page, as they were last seen
let practice = null
const visited = new Set()

const SIZES = [['Small', 0.5], ['Medium', 0.75], ['Large', 1]]

const buildMenu = () => Menu.buildFromTemplate([
    { label: 'Guide me', accelerator: 'Control+Alt+H', click: () => look() },
    { label: 'Open dashboard', click: () => dashboard.openDashboard() },
    { label: 'Watch while I code', type: 'checkbox', checked: profile.readData().watch === true, click: ({ checked }) => setWatching(checked) },
    { label: (watcher && watcher.getWhy()) || 'Not watching yet', enabled: false },
    { label: page && page.isConnected() ? 'LeetCode extension is connected' : 'Connect LeetCode in your browser...', enabled: !(page && page.isConnected()), click: connectBrowser },
    { label: 'Use the AI', type: 'checkbox', checked: profile.readData().ai === true, click: ({ checked }) => setAi(checked) },
    { type: 'separator' },
    { label: 'Pet size', submenu: SIZES.map(([label, value]) => ({ label, type: 'radio', checked: profile.readData().size === value, click: () => resizePet(value, true) })) },
    { label: pet.isVisible() ? 'Hide pet' : 'Show pet', click: togglePet },
    { label: 'Quit', role: 'quit' }
])

const showState = ({ isActive, why, app: front }) => {
    addLine(`${why}${front ? ` (${front})` : ''}`)
    tray.setTitle(isActive ? '{ • }' : '{ }')
    tray.setContextMenu(buildMenu())
}

const setWatching = (state) => {
    watcher.setWatching(state)
    tray.setContextMenu(buildMenu())
}

const setAi = (state) => {
    answerAi(state)
    tray.setContextMenu(buildMenu())
}

const resizePet = (value, isFromMenu = false) => {
    setSize(value, isFromMenu)
    profile.save({ size: value })
    tray.setContextMenu(buildMenu())
}

const togglePet = () => {
    if (pet.isVisible()) {
        pet.hide()
    } else {
        pet.showInactive()
    }
    tray.setContextMenu(buildMenu())
}

const onApp = ({ app: bundle }) => {
    if (quitting) {
        return
    }
    hidePointer()
    const { kind, name } = findApp(bundle)
    if (kind !== 'editor' || visited.has(name)) {
        return
    }
    visited.add(name)
    showMood('watching', `${name}? Good, I can help you here.`)
}

const sendCard = (card) => dashboard.send('dash:card', card)

const onRun = ({ title, code, passed, total, fails, error, spot }) => {
    if (error) {
        showMood('worried', error)
        if (spot) {
            pointAt(dashboard.toScreen(spot))
        }
        return
    }
    hidePointer()
    if (passed === total) {
        history.record({ type: 'solved', place: 'Practice', problem: title })
        offerFaster({ place: 'Practice', problem: title, language: 'Python', code, result: null, isExact: true }, sendCard)
    } else if (fails >= 3) {
        showMood('worried', "That's three tries. Want me to find out why?", [['Yes, guide me', 'guide'], ['Not now', 'close']])
    } else {
        showMood('watching')
    }
}

// asked every time, because the dashboard can still be open behind the editor.
// A check runs beside whatever the person is doing, so there it only counts that it is open
const isInDashboard = async () => {
    if (!dashboard.isShown()) {
        return false
    }
    return process.env.PET_CHECK ? true : (await reader.ask('front')).own === true
}

// the code may have changed since the last time, so it is always read again first
const start = async (action, text = '') => {
    if (await isInDashboard()) {
        return dashboard.send('dash:look', { action, text })
    }
    look(action, text)
}

// on the Practice page the code comes from the page itself, so it can be followed without looking
const followPractice = () => {
    if (practice && !typing && dashboard.isFocused() && isGuided(practice)) {
        follow(practice, sendCard)
    }
}

const actions = {
    guide: () => start('guide'),
    check: () => start('check'),
    stuck: goDeeper,
    skip,
    step: showAgain,
    anyway: goAnyway,
    faster: () => {
        watcher.goFaster()
        startFaster()
    },
    enough: stopFaster,
    teach: () => dashboard.openDashboard(`learn/${getLesson()}`),
    dashboard: () => dashboard.openDashboard(),
    close: () => showMood('watching'),
    help: () => watcher.help(),
    refuse: () => watcher.refuse(),
    watchYes: () => setWatching(true),
    watchNo: () => setWatching(false),
    aiYes: () => setAi(true),
    aiNo: () => setAi(false)
}

// clicking the pet can take the keyboard away from the editor, so give it back
const giveBack = () => {
    if (typing) {
        return
    }
    stopTyping()
    if (app.isActive() && !dashboard.isFocused()) {
        reader.ask('back')
    }
}

const listen = () => {
    ipcMain.on('pet:touchable', (event, state) => {
        setTouchable(state)
        if (!state) {
            giveBack()
        }
    })
    ipcMain.on('pet:typing', (event, state) => {
        typing = state
        if (!state) {
            giveBack()
        }
    })
    ipcMain.on('pet:ask', (event, text) => {
        typing = false
        giveBack()
        start('ask', String(text).slice(0, 300))
    })
    ipcMain.handle('pet:getSize', () => profile.readData().size)
    ipcMain.on('pet:setSize', (event, value) => resizePet(value))
    ipcMain.on('pet:menu', () => buildMenu().popup({ window: pet }))
    ipcMain.on('pet:choose', (event, name) => {
        if (name !== 'dashboard' && name !== 'teach') {
            giveBack()
        }
        if (actions[name]) {
            actions[name]()
        }
    })
    ipcMain.on('pointer:done', closePointer)

    ipcMain.handle('dash:state', () => dashboard.getState())
    ipcMain.handle('dash:known', (event, id, state) => {
        profile.setKnown(id, state)
        return dashboard.getState()
    })
    ipcMain.handle('dash:solution', (event, id) => {
        const ans = dashboard.getSolution(id)
        if (ans && ans.solution) {
            history.record({ type: 'answer', place: 'Practice', problem: ans.title })
        }
        return ans
    })
    ipcMain.handle('dash:history', () => history.getHistory())
    ipcMain.on('dash:solved', (event, id) => history.markSolved(id))
    ipcMain.on('dash:clearHistory', history.clearHistory)
    history.watchHistory(() => dashboard.send('dash:historyChanged'))
    ipcMain.handle('dash:lesson', (event, id) => dashboard.getLesson(id))
    ipcMain.on('dash:seen', (event, { id, action, text, code, focus, result }) => {
        const problem = dashboard.getState().problems.find((ele) => ele.id === id)
        if (problem && ACTIONS[action]) {
            practice = { place: 'Practice', problem: problem.title, language: 'Python', code, focus, result, isExact: true }
            ACTIONS[action](practice, sendCard, text)
        }
    })
    ipcMain.on('dash:code', (event, id, code) => {
        profile.saveCode(id, code)
        if (practice && dashboard.getState().problems.some((ele) => ele.id === id && ele.title === practice.problem)) {
            practice = { ...practice, code, result: null }
        }
    })
    ipcMain.on('dash:clear', hidePointer)
    ipcMain.on('dash:theme', (event, theme) => {
        if (theme === 'dark' || theme === 'light') {
            profile.save({ theme })
        }
    })
    ipcMain.on('dash:video', (event, id) => dashboard.openVideo(id))
    ipcMain.on('dash:run', (event, data) => onRun(data))
    ipcMain.on('dash:say', (event, { spot, ...card }) => {
        showCard(card)
        if (spot) {
            pointAt(dashboard.toScreen(spot))
        }
    })
}

registerScheme()
// a check runs next to the real app without disturbing it
if (!process.env.PET_CHECK && !app.requestSingleInstanceLock()) {
    app.quit()
}
app.setActivationPolicy('accessory')

app.whenReady().then(() => {
    profile.bringOldData()
    serveFiles()
    pet = createPet()

    reader = createReader(HELPER, onApp)
    reader.warmUp()
    // a check must not take the place of the real app
    page = createPage({
        ...(process.env.PET_CHECK ? { port: 0 } : {}),
        findScale: (place) => (place ? screen.getDisplayNearestPoint(place) : screen.getPrimaryDisplay()).scaleFactor,
        onConnect: () => tray.setContextMenu(buildMenu())
    })
    const eyes = createEyes(reader, page)
    const aim = createAim(eyes)
    look = createLook(reader, eyes, aim, (seen) => watcher.onSeen(seen))
    setInterval(followPractice, 2500)
    // the dot in the menu bar shows that it is watching right now
    watcher = createWatcher(reader, eyes, aim, { onState: showState, isTyping: () => typing })
    listen()

    tray = new Tray(nativeImage.createEmpty())
    tray.setTitle('{ }')
    tray.setToolTip('Hintling')
    tray.setContextMenu(buildMenu())
    pet.once('show', () => tray.setContextMenu(buildMenu()))
    globalShortcut.register('Control+Alt+H', () => start('guide'))

    if (process.env.PET_CHECK) {
        require('./check').run(pet, reader)
    }
})

app.on('second-instance', () => dashboard.openDashboard())
app.on('before-quit', () => {
    quitting = true
    if (reader) {
        reader.stop()
    }
    if (page) {
        page.stop()
    }
})
app.on('will-quit', () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => {})
