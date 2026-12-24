// Draws the sample screens as pictures: npx electron tests/screens/draw.js, with a name to draw only that one
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')
const samples = require('./samples')

const only = process.argv[2]

app.whenReady().then(async () => {
    const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: { deviceScaleFactor: 2 } } })
    for (const { name, html } of samples.filter((ele) => ele.html && (!only || ele.name === only))) {
        await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<meta charset="utf-8">' + html))
        await new Promise((done) => setTimeout(done, 350))
        fs.writeFileSync(path.join(__dirname, `${name}.png`), (await win.webContents.capturePage()).toPNG())
    }
    app.quit()
})
