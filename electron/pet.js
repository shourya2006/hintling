const { BrowserWindow, screen } = require('electron')
const path = require('path')
const { page } = require('./files')
const { readData } = require('./profile')

const WIDTH = 400
const HEIGHT = 690
const GAP = 6
const SIDE = 10
const HALF = 130

let win = null
let timers = []
let size = 1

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
    return { x: x + WIDTH - SIDE - HALF * size, y: y + HEIGHT - HALF * size }
}

const showCard = ({ mood = 'asking', text = '', buttons = [], ...card }) => {
    timers.forEach(clearTimeout)
    if (isAlive()) {
        win.webContents.send('pet:mood', { mood, text, buttons, ...card })
    }
}

const showMood = (mood, text, buttons) => showCard({ mood, text, buttons })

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

// the menu tells the page, and dragging tells us
const setSize = (value, isFromMenu = false) => {
    size = value
    if (isFromMenu && isAlive()) {
        win.webContents.send('pet:size', value)
    }
}

const createPet = () => {
    size = readData().size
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
        // the keyboard stays with the editor, so without this the first click would only wake the window
        acceptFirstMouse: true,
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
    if (isAlive() && !process.env.PET_CHECK) {
        win.setIgnoreMouseEvents(!state, { forward: true })
    }
}

// the question is written, so the next key goes to the editor again
const stopTyping = () => {
    if (isAlive() && win.isFocused()) {
        win.blur()
    }
}

module.exports = { createPet, showMood, showCard, stopTyping, setTouchable, setSize, center, cornerSpot }
