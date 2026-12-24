// npm run key : asks for the Gemini key without showing it, and saves it in server/.env
const fs = require('fs')
const path = require('path')
const { callGemini } = require('../server/gemini')

const FILE = path.join(__dirname, '../server/.env')

const askHidden = (question) => new Promise((res, rej) => {
    const { stdin, stdout } = process
    if (!stdin.isTTY) {
        return rej(new Error('Run this in your own Terminal window.'))
    }
    stdout.write(question)
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf-8')
    let ans = ''

    const finish = (err) => {
        stdin.setRawMode(false)
        stdin.pause()
        stdout.write('\n')
        if (err) {
            return rej(err)
        }
        res(ans.trim())
    }

    stdin.on('data', (text) => {
        for (const ch of text) {
            if (ch === '\u0003') return finish(new Error('Stopped. Nothing was saved.'))
            if (ch === '\r' || ch === '\n') return finish()
            if (ch === '\u007f') {
                ans = ans.slice(0, -1)
            } else if (ch >= ' ' && ch <= '~') {
                ans += ch
            }
        }
    })
})

const main = async () => {
    const key = await askHidden('Paste your new Gemini key, then press Enter (it stays hidden): ')
    if (key === '') {
        throw new Error('No key was pasted. Nothing was saved.')
    }

    // keep any other settings that are already in the file
    const old = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf-8').split('\n') : []
    const lines = old.filter((line) => line.trim() !== '' && !line.startsWith('GEMINI_API_KEY='))
    lines.push(`GEMINI_API_KEY=${key}`)
    fs.writeFileSync(FILE, lines.join('\n') + '\n', { mode: 0o600 })
    fs.chmodSync(FILE, 0o600)
    console.log('Saved. Checking it with Google...')

    process.env.GEMINI_API_KEY = key
    const { error } = await callGemini({ system: 'Answer with one word.', input: 'Say hello.' })
    if (!error) {
        console.log('It works. Now start the AI server with: npm run server')
    } else if (error === 'bad-key') {
        console.log('Google did not accept this key. A new key can need a minute, so try: npm run key')
    } else {
        console.log(`The key is saved, but the check did not finish (${error}). Try: npm run server`)
    }
}

main().catch((err) => {
    console.log(err.message)
    process.exitCode = 1
})
