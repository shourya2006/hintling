const { app } = require('electron')
const fs = require('fs')
const path = require('path')
const { addEvent, findOutcome, toDay } = require('../engine/history')

const filePath = () => path.join(process.env.PET_CHECK || app.getPath('userData'), 'history.json')
let onChange = () => {}

const readHistory = () => {
    try {
        const data = JSON.parse(fs.readFileSync(filePath(), 'utf-8'))
        return Array.isArray(data) ? data : []
    } catch (err) {
        return []
    }
}

const writeHistory = (lst) => {
    fs.mkdirSync(path.dirname(filePath()), { recursive: true })
    fs.writeFileSync(filePath(), JSON.stringify(lst, null, 2))
    onChange()
}

// names, hints and questions are kept, never the code
const record = (event) => writeHistory(addEvent(readHistory(), event, Date.now()))

const getHistory = () => readHistory().map((ele) => ({
    ...ele,
    outcome: findOutcome(ele),
    isToday: toDay(ele.startedAt) === toDay(Date.now())
}))

const markSolved = (id) => {
    const found = readHistory().find((ele) => ele.id === id)
    if (found) {
        record({ type: 'solved', place: found.place, problem: found.name })
    }
}

const clearHistory = () => writeHistory([])
const watchHistory = (fn) => {
    onChange = fn
}

module.exports = { record, getHistory, markSolved, clearHistory, watchHistory }
