// npm run logo : draws the logo files in brand/
const { app, BrowserWindow } = require('electron')
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const OUT = path.join(__dirname, '../brand')
const INK = '#1d2b28'
const GREEN = '#2fae88'
const DEEP = '#178063'
const LIGHT = '#8fe3c6'
const CORAL = '#e8573a'

// the same drawing every time
let seed = 7
const random = (low = 0, high = 1) => {
    seed = (seed * 16807) % 2147483647
    return low + (seed / 2147483647) * (high - low)
}
const round = (n) => Math.round(n * 10) / 10

// a furry ball: a wobbly outline made of tufts, then short hairs on top
const drawFur = (cx, cy, r, tufts, hairs) => {
    const points = []
    for (let i = 0; i < tufts; i++) {
        const a = (i / tufts) * Math.PI * 2
        const next = ((i + 0.5) / tufts) * Math.PI * 2
        const tip = r * random(1.07, 1.17)
        points.push(`${i === 0 ? 'M' : 'L'} ${round(cx + Math.cos(a) * r * 0.97)} ${round(cy + Math.sin(a) * r * 0.97)}`)
        points.push(`L ${round(cx + Math.cos(next + 0.05) * tip)} ${round(cy + Math.sin(next + 0.05) * tip)}`)
    }
    const lines = []
    for (let i = 0; i < hairs; i++) {
        const a = random(0, Math.PI * 2)
        const d = r * Math.sqrt(random(0.22, 0.9))
        const x = cx + Math.cos(a) * d
        const y = cy + Math.sin(a) * d
        const long = r * random(0.1, 0.17)
        // no hair over the face
        if (Math.abs(x - cx) < r * 0.62 && y > cy - r * 0.42 && y < cy + r * 0.52) {
            continue
        }
        lines.push(`<path d="M ${round(x)} ${round(y)} L ${round(x + Math.cos(a) * long)} ${round(y + Math.sin(a) * long)}" stroke="${random() < 0.55 ? DEEP : LIGHT}"/>`)
    }
    return `<path d="${points.join(' ')} Z" fill="${GREEN}" stroke="${INK}" stroke-width="${round(r * 0.055)}" stroke-linejoin="round"/>
    <g stroke-width="${round(r * 0.035)}" stroke-linecap="round">${lines.join('')}</g>`
}

const drawFace = (cx, cy, r) => {
    const eye = (side) => {
        const x = cx + side * r * 0.33
        const y = cy - r * 0.08
        return `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(r * 0.235)}" ry="${round(r * 0.27)}" fill="#fff" stroke="${INK}" stroke-width="${round(r * 0.05)}"/>
        <circle cx="${round(x + r * 0.05)}" cy="${round(y - r * 0.03)}" r="${round(r * 0.135)}" fill="${INK}"/>
        <circle cx="${round(x + r * 0.005)}" cy="${round(y - r * 0.085)}" r="${round(r * 0.05)}" fill="#fff"/>`
    }
    const mouth = `<path d="M ${round(cx - r * 0.17)} ${round(cy + r * 0.34)} Q ${round(cx + r * 0.02)} ${round(cy + r * 0.54)} ${round(cx + r * 0.2)} ${round(cy + r * 0.32)}" fill="none" stroke="${INK}" stroke-width="${round(r * 0.065)}" stroke-linecap="round"/>`
    return eye(-1) + eye(1) + mouth
}

const drawFeet = (cx, cy, r) => [-1, 1].map((side) =>
    `<ellipse cx="${round(cx + side * r * 0.36)}" cy="${round(cy + r * 1.05)}" rx="${round(r * 0.23)}" ry="${round(r * 0.14)}" fill="${CORAL}" stroke="${INK}" stroke-width="${round(r * 0.05)}"/>`).join('')

// a hand-drawn { ; the right one is the same shape turned round
const drawBrace = (x, cy, h, side, width) => {
    const w = h * 0.2 * side
    const top = cy - h / 2
    const bottom = cy + h / 2
    const d = `M ${round(x + w)} ${round(top)} C ${round(x - w * 0.15)} ${round(top - h * 0.01)} ${round(x + w * 0.45)} ${round(cy - h * 0.09)} ${round(x - w * 0.55)} ${round(cy)} C ${round(x + w * 0.5)} ${round(cy + h * 0.08)} ${round(x - w * 0.1)} ${round(bottom + h * 0.015)} ${round(x + w * 1.05)} ${round(bottom)}`
    return `<path d="${d}" fill="none" stroke="${CORAL}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
}

const drawMark = (cx, cy, r, { braces = true, tufts = 38, hairs = 190 } = {}) => {
    seed = 7
    const sides = braces ? drawBrace(cx - r * 1.5, cy, r * 2.15, 1, round(r * 0.15)) + drawBrace(cx + r * 1.5, cy, r * 2.15, -1, round(r * 0.15)) : ''
    return sides + drawFeet(cx, cy, r) + drawFur(cx, cy, r, tufts, hairs) + drawFace(cx, cy, r)
}

const svg = (w, h, content) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content}</svg>`

const files = () => {
    const font = fs.readFileSync(path.join(__dirname, '../node_modules/@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2')).toString('base64')
    const style = `<style>@font-face{font-family:'Patrick Hand';src:url(data:font/woff2;base64,${font}) format('woff2')}</style>`
    const card = '<rect x="100" y="100" width="824" height="824" rx="186" fill="#ffffff"/>'
    const word = (color) => `${style}<text x="640" y="330" font-family="'Patrick Hand', sans-serif" font-size="270" fill="${color}">Hintling</text>`

    return {
        'logo-mark': [1024, 1024, drawMark(512, 500, 262)],
        'app-icon': [1024, 1024, card + drawMark(512, 500, 186, { tufts: 34, hairs: 150 })],
        // fewer, bigger shapes, so it still reads when it is tiny
        'app-icon-small': [1024, 1024, card + drawMark(512, 490, 296, { braces: false, tufts: 22, hairs: 0 })],
        'logo-full': [1560, 500, drawMark(310, 240, 150) + word(INK)],
        'logo-full-dark': [1560, 500, drawMark(310, 240, 150) + word('#ffffff')]
    }
}

const main = async () => {
    fs.mkdirSync(OUT, { recursive: true })
    const win = new BrowserWindow({ width: 800, height: 600, show: false })
    const lst = files()

    const toPng = (code, w, h) => win.webContents.executeJavaScript(`new Promise((res, rej) => {
        const img = new Image()
        img.onload = () => {
            const canvas = document.createElement('canvas')
            canvas.width = ${w}; canvas.height = ${h}
            const ctx = canvas.getContext('2d')
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(img, 0, 0, ${w}, ${h})
            res(canvas.toDataURL('image/png'))
        }
        img.onerror = () => rej(new Error('could not draw'))
        img.src = 'data:image/svg+xml;base64,${Buffer.from(code).toString('base64')}'
    })`)
    const save = async (name, file, w, h) => {
        const [fullW, fullH, content] = lst[name]
        const url = await toPng(svg(fullW, fullH, content), w, h)
        fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
    }

    await win.loadURL('data:text/html,<body></body>')
    for (const name of Object.keys(lst)) {
        const [w, h, content] = lst[name]
        fs.writeFileSync(path.join(OUT, `${name}.svg`), svg(w, h, content))
        await save(name, path.join(OUT, `${name}.png`), w, h)
    }

    // the Mac icon file, with the simple drawing at small sizes
    const set = path.join(app.getPath('temp'), 'hintling.iconset')
    fs.mkdirSync(set, { recursive: true })
    for (const size of [16, 32, 128, 256, 512]) {
        for (const scale of [1, 2]) {
            const px = size * scale
            const file = path.join(set, `icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`)
            await save(px <= 64 ? 'app-icon-small' : 'app-icon', file, px, px)
        }
    }
    execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(OUT, 'app-icon.icns')])
    app.quit()
}

app.whenReady().then(main).catch((err) => {
    console.log(err.message)
    app.exit(1)
})
