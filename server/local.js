// npm run server : runs the AI server on this Mac only
const http = require('http')
const fs = require('fs')
const path = require('path')
const { parseEnv } = require('util')
const { handle } = require('./handler')
const { findService } = require('./ai')

const FILE = path.join(__dirname, '.env')
// read every time, so a new key works without starting the server again
const loadKey = () => {
    if (!fs.existsSync(FILE)) {
        return
    }
    const saved = parseEnv(fs.readFileSync(FILE, 'utf-8'))
    const names = ['AI_KEY', 'AI_SERVICE', 'GEMINI_API_KEY']
    names.forEach((name) => {
        if (saved[name]) {
            process.env[name] = saved[name]
        } else {
            delete process.env[name]
        }
    })
}
loadKey()
process.env.LOCAL_ONLY = 'yes'
const PORT = Number(process.env.PORT) || 8787

const readBody = (req) => new Promise((res) => {
    let text = ''
    req.on('data', (part) => {
        text += part
        if (text.length > 40000) {
            req.destroy()
            res(null)
        }
    })
    req.on('end', () => {
        try {
            res(JSON.parse(text))
        } catch (err) {
            res(null)
        }
    })
})

const server = http.createServer(async (req, res) => {
    loadKey()
    const body = req.method === 'POST' ? await readBody(req) : null
    const { status, json } = await handle({ method: req.method, headers: req.headers, who: 'this-mac', body })
    if (res.destroyed) {
        return
    }
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(json))
})

server.listen(PORT, '127.0.0.1', () => {
    console.log(`AI server is ready on this Mac (port ${PORT}).`)
    const service = findService()
    console.log(service ? `Using ${service.name}.` : 'There is no AI key yet. Add one with: npm run key')
})
