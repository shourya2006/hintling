// talks to the Swift helper that sees which app is in front and reads its window
const { spawn } = require('child_process')
const readline = require('readline')
const { readScreen, findCodeArea } = require('../engine/screen')

// macOS sometimes never answers when it is asked for a picture of a window, for example while
// its Screenshot tool is open. Then the helper is stuck, and a new one has to take over
const LIMIT = 12000

const createReader = (program, onApp = () => {}, limit = LIMIT) => {
    let que = []
    let helper = null
    let stopped = false

    const start = () => {
        const curr = spawn(program, [], { stdio: ['pipe', 'pipe', 'ignore'] })
        helper = curr
        const stopWaiting = () => {
            if (curr === helper) {
                que.splice(0).forEach((ele) => ele.finish({ error: 'helper-stopped' }))
            }
        }
        curr.on('error', stopWaiting)
        curr.on('exit', stopWaiting)
        curr.stdin.on('error', stopWaiting)

        readline.createInterface({ input: curr.stdout }).on('line', (line) => {
            // an old helper may still finish a line after it was replaced
            if (curr !== helper) {
                return
            }
            const message = JSON.parse(line)
            if (message.type === 'app') {
                onApp(message)
                return
            }
            const first = que.shift()
            if (first) {
                first.finish(message)
            }
        })
    }
    start()

    const isRunning = () => helper.exitCode === null && helper.pid !== undefined && helper.stdin.writable

    const restart = () => {
        const old = helper
        const waiting = que
        que = []
        if (!stopped) {
            start()
        }
        old.kill('SIGKILL')
        waiting.forEach((ele) => ele.finish({ error: 'stuck' }))
    }

    // answers come back in the order they were asked
    const ask = (command) => new Promise((res) => {
        if (!isRunning() && !stopped) {
            start()
        }
        if (!isRunning()) {
            return res({ error: 'helper-stopped' })
        }
        const timer = setTimeout(restart, limit)
        que.push({ finish: (message) => {
            clearTimeout(timer)
            res(message)
        } })
        helper.stdin.write(command + '\n')
    })

    // one look at a time, because the second reading uses the picture of the first
    let last = Promise.resolve()
    const look = (...args) => {
        last = last.catch(() => {}).then(() => lookNow(...args))
        return last
    }

    const lookNow = async (command = 'read', extra = {}) => {
        const seen = { ...(await ask(command)), ...extra }
        if (seen.error) {
            return { error: seen.error }
        }

        const area = findCodeArea(seen)
        if (area) {
            const close = await ask(`zoom ${area.x} ${area.y} ${area.w} ${area.h}`)
            if (close.error === 'stuck') {
                return { error: 'stuck' }
            }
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
        stop: () => {
            stopped = true
            helper.kill()
        }
    }
}

module.exports = { createReader }
