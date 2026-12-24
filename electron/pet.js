const { BrowserWindow, screen } = require('electron')
const path = require('path')
const { page } = require('./files')

const WIDTH = 280
const HEIGHT = 520
const GAP = 6
const PET_X = 140
const PET_Y = 390

let win = null
let timers = []

const isAlive = () => win !== null && !win.isDestroyed()

const cornerSpot = () => {
    const { workArea } = screen.getPrimaryDisplay()
    return {
        x: workArea.x + workArea.width - WIDTH - GAP,
        y: workArea.y + workArea.height - HEIGHT - GAP
    }
}

const center = () => {
    const { x, y } = cornerSpot()
    return { x: x + PET_X, y: y + PET_Y }
}

const showMood = (mood, text = '', buttons = []) => {
    timers.forEach(clearTimeout)
    if (isAlive()) {
        win.webContents.send('pet:mood', { mood, text, buttons })
    }
}

const sayHello = () => {
    timers = [setTimeout(() => {
        showMood('happy', "Hi, I'm Hintling! I'll be right here if you need me.")
        timers = [setTimeout(() => showMood('watching'), 4500)]
    }, 700)]
}

const sendCursor = () => {
    // a check moves its own cursor, so the real one must not disturb it
    if (process.env.PET_CHECK || !isAlive() || !win.isVisible()) {
        return
    }
    const cursor = screen.getCursorScreenPoint()
    const { x, y } = center()
    win.webContents.send('pet:cursor', { dx: cursor.x - x, dy: cursor.y - y })
}

const goToCorner = () => {
    if (!isAlive()) {
        return
    }
    const { x, y } = cornerSpot()
    win.setPosition(x, y)
}

const createPet = () => {
    win = new BrowserWindow({
        width: WIDTH,
        height: HEIGHT,
        ...cornerSpot(),
        type: 'panel',
        transparent: true,
        frame: false,
        hasShadow: false,
        resizable: false,
        movable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        show: false,
        webPreferences: { preload: path.join(__dirname, 'preload/pet.js'), backgroundThrottling: false }
    })

    // above every app and on every desktop; clicks pass through unless they are on the pet
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.setIgnoreMouseEvents(true, { forward: true })

    win.loadURL(page('pet'))
    win.once('ready-to-show', () => {
        win.showInactive()
        sayHello()
    })

    setInterval(sendCursor, 33)
    const events = ['display-metrics-changed', 'display-added', 'display-removed']
    events.forEach((event) => screen.on(event, goToCorner))
    return win
}

const setTouchable = (state) => {
    if (isAlive()) {
        win.setIgnoreMouseEvents(!state, { forward: true })
    }
}

module.exports = { createPet, showMood, setTouchable, center, cornerSpot }
