// puts the browser extension into a folder of its own, where it stays when the app is updated
const { app, shell } = require('electron')
const fs = require('fs')
const path = require('path')
const { showCard } = require('./pet')

const copyExtension = (to) => {
    const from = path.join(__dirname, '../extension')
    fs.mkdirSync(to, { recursive: true })
    fs.readdirSync(from).filter((name) => !name.startsWith('.')).forEach((name) => fs.writeFileSync(path.join(to, name), fs.readFileSync(path.join(from, name))))
    return to
}

const connectBrowser = () => {
    const folder = copyExtension(path.join(app.getPath('userData'), 'LeetCode extension'))
    shell.showItemInFolder(folder)
    showCard({
        mood: 'happy',
        title: 'Connect LeetCode',
        text: 'Open the Extensions page of your browser and turn on Developer mode. Drag the folder I just opened onto that page. Then load LeetCode again.',
        buttons: [['Got it', 'close']]
    })
}

module.exports = { connectBrowser, copyExtension }
