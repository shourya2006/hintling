// serves the app's own pages at app://ui/...
const { protocol } = require('electron')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '../dist/ui')
const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.zip': 'application/zip'
}

const registerScheme = () => protocol.registerSchemesAsPrivileged([
    { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

const serveFiles = () => protocol.handle('app', async (req) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))
    if (!file.startsWith(ROOT + path.sep)) {
        return new Response('Not allowed', { status: 403 })
    }
    try {
        const data = await fs.promises.readFile(file)
        return new Response(data, { headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' } })
    } catch (err) {
        return new Response('Not found', { status: 404 })
    }
})

const page = (name) => `app://ui/${name}/index.html`

module.exports = { registerScheme, serveFiles, page }
