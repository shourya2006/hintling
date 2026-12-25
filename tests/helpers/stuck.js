#!/usr/bin/env node
// stands in for the Swift helper. The first one stops answering when it has to take a picture
const fs = require('fs')

const mark = process.env.STUCK_MARK
const isFirst = !fs.existsSync(mark)
fs.writeFileSync(mark, '')
let stuck = false

require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
    if (line === 'peek' && isFirst) {
        stuck = true
    }
    if (!stuck) {
        console.log(JSON.stringify({ type: 'text', command: line }))
    }
})
