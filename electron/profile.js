const { app } = require('electron')
const fs = require('fs')
const path = require('path')
const roadmap = require('../engine/roadmap')
const { carryOver } = require('../engine/carry')

const filePath = () => path.join(process.env.PET_CHECK || app.getPath('userData'), 'profile.json')

// the app used to be called DSA Tutor
const bringOldData = () => {
    if (!process.env.PET_CHECK) {
        carryOver(path.join(app.getPath('appData'), 'DSA Tutor', 'profile.json'), filePath())
    }
}

const readData = () => {
    try {
        const { known = [], code = {}, ai = null, aiService = null, watch = null, theme = null, size = 1 } = JSON.parse(fs.readFileSync(filePath(), 'utf-8'))
        return { known: known.filter((id) => roadmap.findTopic(id)), code, ai, aiService, watch, theme, size: Math.min(1, Math.max(0.4, Number(size) || 1)) }
    } catch (err) {
        return { known: [], code: {}, ai: null, aiService: null, watch: null, theme: null, size: 1 }
    }
}

const writeData = (data) => {
    fs.mkdirSync(path.dirname(filePath()), { recursive: true })
    fs.writeFileSync(filePath(), JSON.stringify(data, null, 2))
}

const setKnown = (id, state) => {
    const data = readData()
    data.known = roadmap.setKnown(data.known, id, state)
    writeData(data)
    return data.known
}

const saveCode = (id, code) => {
    const data = readData()
    data.code[id] = code
    writeData(data)
}

// ai and watch are true or false once the person has answered, and null before that
const save = (data) => writeData({ ...readData(), ...data })

module.exports = { bringOldData, readData, setKnown, saveCode, save }
