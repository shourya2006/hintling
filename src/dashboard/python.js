const LIMIT = 5000

export const createPython = () => {
    let worker = null
    let ready = null

    const start = () => {
        worker = new Worker('/python-worker.js', { type: 'module' })
        ready = new Promise((res, rej) => {
            worker.onmessage = ({ data }) => {
                if (data.type === 'ready') {
                    res()
                } else {
                    rej(new Error(data.error))
                }
            }
            worker.onerror = (err) => rej(new Error(err.message))
        })
        ready.catch(() => {})
    }

    const run = async (code, fn, tests) => {
        await ready
        return new Promise((res) => {
            // stop code that never ends, and start Python again
            const timer = setTimeout(() => {
                worker.terminate()
                start()
                res({ error: 'This is taking too long. Does a loop never end?', line: null, printed: '' })
            }, LIMIT)

            worker.onmessage = ({ data }) => {
                clearTimeout(timer)
                res(data)
            }
            worker.postMessage({ code, fn, tests })
        })
    }

    start()
    return { run }
}
