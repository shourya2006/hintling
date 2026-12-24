// npm run server : runs the AI server on this Mac only
const http = require('http')
const fs = require('fs')
const path = require('path')
const { handle } = require('./handler')

const FILE = path.join(__dirname, '.env')
// read again until there is a key, so it can be added while the server is running
const loadKey = () => {
    if (!process.env.GEMINI_API_KEY && fs.existsSync(FILE)) {
        process.loadEnvFile(FILE)
    }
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
    if (!process.env.GEMINI_API_KEY) {
        console.log('There is no Gemini key yet. Add one with: npm run key')
    }
})
