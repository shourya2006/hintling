// the pet's own cursor: it flies across the screen and marks a line of code
const { BrowserWindow, screen } = require('electron')
const path = require('path')
const { page } = require('./files')
const { center } = require('./pet')

let win = null
let ready = null

const isAlive = () => win !== null && !win.isDestroyed()

// made the first time it is needed, to save memory
const createPointer = () => {
    win = new BrowserWindow({
        type: 'panel',
        enableLargerThanScreen: true,
        transparent: true,
        frame: false,
        hasShadow: false,
        resizable: false,
        movable: false,
        focusable: false,
        fullscreenable: false,
        skipTaskbar: true,
        show: false,
        webPreferences: { preload: path.join(__dirname, 'preload/pointer.js'), backgroundThrottling: false }
    })
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.setIgnoreMouseEvents(true)
    win.on('closed', () => {
        win = null
    })
    ready = win.loadURL(page('pointer'))
}

// spot is the line of code, in screen positions
const pointAt = async (spot) => {
    if (!isAlive()) {
        createPointer()
    }
    await ready
    if (!isAlive()) {
        return
    }
    const { bounds } = screen.getDisplayNearestPoint({ x: Math.round(spot.x), y: Math.round(spot.y) })
    win.setBounds(bounds)
    win.showInactive()

    // macOS can move the window below the menu bar, so measure from where it really is
    const { x, y } = win.getContentBounds()
    const start = center()
    win.webContents.send('pointer:go', {
        from: { x: start.x - x, y: start.y - y },
        to: { ...spot, x: spot.x - x, y: spot.y - y }
    })
}

const hidePointer = () => {
    if (isAlive() && win.isVisible()) {
        win.webContents.send('pointer:go', null)
    }
}

const closePointer = () => {
    if (isAlive()) {
        win.hide()
    }
}

module.exports = { pointAt, hidePointer, closePointer }
