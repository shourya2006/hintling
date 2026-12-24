const fs = require('fs')
const path = require('path')

// copies the data saved under the app's old name, but never over newer data
const carryOver = (oldFile, newFile) => {
    if (fs.existsSync(newFile) || !fs.existsSync(oldFile)) {
        return false
    }
    fs.mkdirSync(path.dirname(newFile), { recursive: true })
    fs.copyFileSync(oldFile, newFile)
    return true
}

module.exports = { carryOver }
