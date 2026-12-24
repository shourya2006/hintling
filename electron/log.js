// a small diary of why it was watching or not, to find problems. No window names and no code
const { app } = require('electron')
const fs = require('fs')
const path = require('path')

const LIMIT = 200
const filePath = () => path.join(process.env.PET_CHECK || app.getPath('userData'), 'watch.log')

const addLine = (text) => {
    try {
        const old = fs.existsSync(filePath()) ? fs.readFileSync(filePath(), 'utf-8').trim().split('\n') : []
        fs.writeFileSync(filePath(), [...old, `${new Date().toLocaleString('sv')} ${text}`].slice(-LIMIT).join('\n') + '\n')
    } catch (err) {
        console.log('no diary:', err.message)
    }
}

module.exports = { addLine }
