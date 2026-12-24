const { app, Menu, Tray, globalShortcut, ipcMain, nativeImage } = require('electron')
const path = require('path')
const { registerScheme, serveFiles } = require('./files')
const { createPet, showMood, setTouchable } = require('./pet')
const { pointAt, hidePointer, closePointer } = require('./pointer')
const { createReader } = require('./reader')
const { createLook } = require('./look')
const dashboard = require('./dashboard')
const profile = require('./profile')
const { helpWith, answerAi } = require('./helper')
const { findApp } = require('../engine/editors')

const HELPER = path.join(__dirname, '../dist/native/reader').replace('app.asar', 'app.asar.unpacked')

let pet = null
let tray = null
let reader = null
let look = null
let quitting = false
const visited = new Set()

const buildMenu = () => Menu.buildFromTemplate([
    { label: 'Look at my code', accelerator: 'Control+Alt+H', click: look },
    { label: 'Open dashboard', click: () => dashboard.openDashboard() },
    { label: 'Use AI hints', type: 'checkbox', checked: profile.readData().ai === true, click: ({ checked }) => setAi(checked) },
    { type: 'separator' },
    { label: pet.isVisible() ? 'Hide pet' : 'Show pet', click: togglePet },
    { label: 'Quit', role: 'quit' }
])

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

const onRun = ({ passed, total, fails, error, spot }) => {
    if (error) {
        showMood('worried', error)
        if (spot) {
            pointAt(dashboard.toScreen(spot))
        }
        return
    }
    hidePointer()
    if (passed === total) {
        showMood('happy', 'Every test passes! Well done.')
    } else if (fails >= 3) {
        showMood('worried', "That's three tries. Want a nudge?", [['Yes, a hint', 'hint'], ['Not now', 'close']])
    } else {
        showMood('watching')
    }
}

const actions = {
    look: () => look(),
    dashboard: () => dashboard.openDashboard(),
    hint: () => dashboard.send('dash:hint'),
    close: () => showMood('watching'),
    aiYes: () => setAi(true),
    aiNo: () => setAi(false)
}

const listen = () => {
    ipcMain.on('pet:touchable', (event, state) => setTouchable(state))
    ipcMain.on('pet:menu', () => buildMenu().popup({ window: pet }))
    ipcMain.on('pet:choose', (event, name) => actions[name] && actions[name]())
    ipcMain.on('pointer:done', closePointer)

    ipcMain.handle('dash:state', () => dashboard.getState())
    ipcMain.handle('dash:known', (event, id, state) => {
        profile.setKnown(id, state)
        return dashboard.getState()
    })
    ipcMain.handle('dash:solution', (event, id) => dashboard.getSolution(id))
    ipcMain.handle('dash:lineHint', (event, id, code) => dashboard.getLineHint(id, code))
    ipcMain.handle('dash:lesson', (event, id) => dashboard.getLesson(id))
    ipcMain.on('dash:askAi', (event, id, code) => {
        const problem = dashboard.getState().problems.find((ele) => ele.id === id)
        if (problem) {
            const seen = { place: 'dashboard', problem: problem.title, language: 'Python', code, result: null, skipWritten: true }
            helpWith(seen, (hint) => dashboard.send('dash:aiHint', hint))
        }
    })
    ipcMain.on('dash:code', (event, id, code) => profile.saveCode(id, code))
    ipcMain.on('dash:clear', hidePointer)
    ipcMain.on('dash:video', (event, id) => dashboard.openVideo(id))
    ipcMain.on('dash:run', (event, data) => onRun(data))
    ipcMain.on('dash:say', (event, { mood, text, spot }) => {
        showMood(mood, text)
        if (spot) {
            pointAt(dashboard.toScreen(spot))
        }
    })
}

registerScheme()
if (!app.requestSingleInstanceLock()) {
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
