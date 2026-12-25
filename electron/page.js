// takes in what the browser extension sees on LeetCode. It only listens on this Mac, only to that one
// extension, never answers with anything, and keeps only the last look in memory
const http = require('http')
const { readPage } = require('../engine/page')

const PORT = 47811
// comes from the key in extension/manifest.json, so a web page or another extension cannot pretend to be it
const ORIGIN = 'chrome-extension://agblgnkpmmiedgibfhlohoikjjfbmgbh'
const LIMIT = 200000
const FRESH = 5000

const createPage = ({ port = PORT, findScale = () => 2, onConnect = () => {} } = {}) => {
    const tabs = new Map()
    let connected = false

    const save = (data) => {
        const old = tabs.get(data.tab) || { focusedAt: 0 }
        if (data.isVisible !== true) {
            tabs.delete(data.tab)
            return
        }
        const now = Date.now()
        tabs.set(data.tab, { data, at: now, focusedAt: data.isFocused === true ? now : old.focusedAt })
    }

    const server = http.createServer((req, res) => {
        const answer = (status) => {
            res.writeHead(status, { connection: status === 204 ? 'keep-alive' : 'close' })
            res.end()
        }
        const { host, origin } = req.headers
        if (origin !== ORIGIN || host !== `127.0.0.1:${server.address().port}`) {
            return answer(403)
        }
        if (req.method !== 'POST' || req.url !== '/page') {
            return answer(404)
        }
        let text = ''
        req.on('data', (part) => {
            text += part
            if (text.length > LIMIT) {
                req.destroy()
            }
        })
        req.on('end', () => {
            try {
                const data = JSON.parse(text)
                if (!data || !Number.isInteger(data.tab)) {
                    return answer(400)
                }
                save(data)
                if (!connected) {
                    connected = true
                    onConnect()
                }
                answer(204)
            } catch (err) {
                answer(400)
            }
        })
    })
    // another Hintling may still be closing. The picture of the screen works without this
    server.on('error', (err) => console.log('no browser extension today:', err.code))
    server.listen(port, '127.0.0.1')

    // the LeetCode page that was used last and can still be seen, or null
    const getSeen = () => {
        const now = Date.now()
        const lst = [...tabs.values()].filter((ele) => now - ele.at < FRESH).sort((a, b) => b.focusedAt - a.focusedAt || b.at - a.at)
        for (let i = 0; i < lst.length; i++) {
            const { mouse } = lst[i].data
            const seen = readPage(lst[i].data, findScale(mouse && Number.isFinite(mouse.screenX) && Number.isFinite(mouse.screenY) ? { x: mouse.screenX, y: mouse.screenY } : null))
            if (seen) {
                return seen
            }
        }
        return null
    }

    return { getSeen, isConnected: () => connected, getPort: () => server.address() && server.address().port, stop: () => server.close() }
}

module.exports = { createPage, ORIGIN, PORT }
