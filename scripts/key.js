// npm run key : asks for the AI key without showing it, and saves it for the app and for the server
const fs = require('fs')
const os = require('os')
const path = require('path')
const readline = require('readline/promises')
const { callAi, guessService, SERVICES } = require('../server/ai')

const FILE = path.join(__dirname, '../server/.env')
const APP_FILE = path.join(os.homedir(), 'Library/Application Support/Hintling/ai.env')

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

// only asked when the key itself does not show where it is from
const askService = async () => {
    const line = readline.createInterface({ input: process.stdin, output: process.stdout })
    const ans = await line.question('Where is this key from? Type 1 for Groq, 2 for Grok (xAI), 3 for Gemini: ')
    line.close()
    return { 1: 'groq', 2: 'grok', 3: 'gemini' }[ans.trim()] || null
}

const main = async () => {
    const key = await askHidden('Paste your Groq or Grok key, then press Enter (it stays hidden): ')
    if (key === '') {
        throw new Error('No key was pasted. Nothing was saved.')
    }
    const id = guessService(key) || await askService()
    if (!id) {
        throw new Error('Please type 1, 2 or 3. Nothing was saved.')
    }

    // this replaces any older key, and keeps other settings in the file
    const old = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf-8').split('\n') : []
    const lines = old.filter((line) => line.trim() !== '' && !/^(GEMINI_API_KEY|AI_KEY|AI_SERVICE)=/.test(line))
    lines.push(`AI_KEY=${key}`, `AI_SERVICE=${id}`)
    fs.writeFileSync(FILE, lines.join('\n') + '\n', { mode: 0o600 })
    fs.chmodSync(FILE, 0o600)
    fs.mkdirSync(path.dirname(APP_FILE), { recursive: true })
    fs.writeFileSync(APP_FILE, `AI_KEY=${key}\nAI_SERVICE=${id}\n`, { mode: 0o600 })
    fs.chmodSync(APP_FILE, 0o600)
    console.log(`Saved. Checking it with ${SERVICES[id].name}...`)

    process.env.AI_KEY = key
    process.env.AI_SERVICE = id
    const start = Date.now()
    const { error } = await callAi({ system: 'Answer with one word.', input: 'Say hello.' })
    if (!error) {
        console.log(`It works, and answered in ${((Date.now() - start) / 1000).toFixed(1)} seconds.`)
    } else if (error === 'bad-key') {
        console.log(`${SERVICES[id].name} did not accept this key. Please check it and run: npm run key`)
    } else if (error === 'no-credit') {
        console.log(`${SERVICES[id].name} says this account has no credit yet.`)
    } else {
        console.log(`The key is saved, but the check did not finish (${error}).`)
    }
}

main().catch((err) => {
    console.log(err.message)
    process.exitCode = 1
})
