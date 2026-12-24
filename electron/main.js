const { app, Menu, Tray, globalShortcut, ipcMain, nativeImage } = require('electron')
const path = require('path')
const { registerScheme, serveFiles } = require('./files')
const { createPet, showMood, setTouchable } = require('./pet')
const { pointAt, hidePointer, closePointer } = require('./pointer')
const { createReader } = require('./reader')
const { createLook } = require('./look')
const { createWatcher } = require('./watcher')
const dashboard = require('./dashboard')
const profile = require('./profile')
const history = require('./history')
const { helpWith, makeSimpler, remember, getLast, getLesson, offerFaster, startFaster, stopFaster, answerAi, HINT_BUTTONS } = require('./helper')
const { findApp } = require('../engine/editors')

const HELPER = path.join(__dirname, '../dist/native/reader').replace('app.asar', 'app.asar.unpacked')

let pet = null
let tray = null
let reader = null
let look = null
let watcher = null
let quitting = false
const visited = new Set()

const buildMenu = () => Menu.buildFromTemplate([
    { label: 'Look at my code', accelerator: 'Control+Alt+H', click: look },
    { label: 'Open dashboard', click: () => dashboard.openDashboard() },
    { label: 'Watch while I code', type: 'checkbox', checked: profile.readData().watch === true, click: ({ checked }) => setWatching(checked) },
    { label: 'Use AI hints', type: 'checkbox', checked: profile.readData().ai === true, click: ({ checked }) => setAi(checked) },
    { type: 'separator' },
    { label: pet.isVisible() ? 'Hide pet' : 'Show pet', click: togglePet },
    { label: 'Quit', role: 'quit' }
])

const setWatching = (state) => {
    watcher.setWatching(state)
    tray.setContextMenu(buildMenu())
}

const setAi = (state) => {
    answerAi(state)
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

const sendHint = (hint) => dashboard.send('dash:aiHint', hint)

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
        offerFaster({ place: 'Practice', problem: title, language: 'Python', code, result: null }, sendHint)
    } else if (fails >= 3) {
        showMood('worried', "That's three tries. Want a nudge?", [['Yes, a hint', 'hint'], ['Not now', 'close']])
    } else {
        showMood('watching')
    }
}

// in the dashboard the code is already known, elsewhere the screen is read again
const giveAnother = () => {
    const last = getLast()
    if (last && last.seen.place === 'Practice') {
        return helpWith({ ...last.seen, onlyAi: true }, last.show)
    }
    look()
}

const actions = {
    simpler: makeSimpler,
    faster: () => {
        watcher.goFaster()
        startFaster()
    },
    enough: stopFaster,
    teach: () => dashboard.openDashboard(`learn/${getLesson()}`),
    another: giveAnother,
    look: () => look(),
    dashboard: () => dashboard.openDashboard(),
    hint: () => dashboard.send('dash:hint'),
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
    ipcMain.on('dash:hint', (event, title, text) => history.record({ type: 'hint', place: 'Practice', problem: title, text }))
    ipcMain.on('dash:solved', (event, id) => history.markSolved(id))
    ipcMain.on('dash:clearHistory', history.clearHistory)
    history.watchHistory(() => dashboard.send('dash:historyChanged'))
    ipcMain.handle('dash:lineHint', (event, id, code) => dashboard.getLineHint(id, code))
    ipcMain.handle('dash:lesson', (event, id) => dashboard.getLesson(id))
    ipcMain.on('dash:askAi', (event, id, code) => {
        const problem = dashboard.getState().problems.find((ele) => ele.id === id)
        if (problem) {
            const seen = { place: 'Practice', problem: problem.title, language: 'Python', code, result: null, onlyAi: true }
            helpWith(seen, sendHint)
        }
    })
    ipcMain.on('dash:code', (event, id, code) => profile.saveCode(id, code))
    ipcMain.on('dash:clear', hidePointer)
    ipcMain.on('dash:theme', (event, theme) => {
        if (theme === 'dark' || theme === 'light') {
            profile.save({ theme })
        }
    })
    ipcMain.on('dash:video', (event, id) => dashboard.openVideo(id))
    ipcMain.on('dash:run', (event, data) => onRun(data))
    ipcMain.on('dash:say', (event, { mood, text, spot, hint }) => {
        if (hint) {
            const seen = { place: 'Practice', problem: hint.problem, language: 'Python', code: hint.code, result: null }
            remember(seen, sendHint, { text, line: hint.line })
        }
        showMood(mood, text, hint ? HINT_BUTTONS : [])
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
    look = createLook(reader)
    // the dot in the menu bar shows that it is watching right now
    watcher = createWatcher(reader, { onState: (state) => tray.setTitle(state ? '{ • }' : '{ }') })
    listen()

    tray = new Tray(nativeImage.createEmpty())
    tray.setTitle('{ }')
    tray.setToolTip('Hintling')
    tray.setContextMenu(buildMenu())
    pet.once('show', () => tray.setContextMenu(buildMenu()))
    globalShortcut.register('Control+Alt+H', look)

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
})
app.on('will-quit', () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => {})
