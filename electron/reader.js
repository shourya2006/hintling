// talks to the Swift helper that sees which app is in front and reads its window
const { spawn } = require('child_process')
const readline = require('readline')
const { readScreen, findCodeArea } = require('../engine/screen')

const createReader = (program, onApp = () => {}) => {
    const que = []
    const helper = spawn(program, [], { stdio: ['pipe', 'pipe', 'ignore'] })

    const stopWaiting = () => {
        que.splice(0).forEach((res) => res({ error: 'helper-stopped' }))
    }
    helper.on('error', stopWaiting)
    helper.on('exit', stopWaiting)
    helper.stdin.on('error', stopWaiting)

    readline.createInterface({ input: helper.stdout }).on('line', (line) => {
        const message = JSON.parse(line)
        if (message.type === 'app') {
            onApp(message)
            return
        }
        const res = que.shift()
        if (res) {
            res(message)
        }
    })

    const isRunning = () => helper.exitCode === null && helper.pid !== undefined && helper.stdin.writable

    // answers come back in the order they were asked
    const ask = (command) => new Promise((res) => {
        if (!isRunning()) {
            return res({ error: 'helper-stopped' })
        }
        que.push(res)
        helper.stdin.write(command + '\n')
    })

    const look = async (command = 'read', extra = {}) => {
        const seen = { ...(await ask(command)), ...extra }
        if (seen.error) {
            return { error: seen.error }
        }

        const area = findCodeArea(seen)
        if (area) {
            const close = await ask(`zoom ${area.x} ${area.y} ${area.w} ${area.h}`)
            seen.closeWords = close.words
        }
        return readScreen(seen)
    }

    return {
        ask,
        look,
        isAllowed: async () => (await ask('allowed')).allowed === true,
        askPermission: () => ask('ask'),
        warmUp: () => isRunning() && helper.stdin.write('warm\n'),
        stop: () => helper.kill()
    }
}

module.exports = { createReader }
