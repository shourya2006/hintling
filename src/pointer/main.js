import { pen, CORAL, INK } from '../doodle/doodle.js'

const svg = document.querySelector('svg')
const mark = document.getElementById('mark')
const cursor = document.getElementById('cursor')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const FLY = 850
const STAY = 7000
// a cursor lying on its side, so it fits beside a line without touching the next one
const ARROW = 'M 0 0 L 17 -9 L 14 -3 L 29 -3 L 29 3 L 14 3 L 17 9 Z'

let id = 0

const drawCursor = (seed = 1) => {
    cursor.replaceChildren(pen(svg).path(ARROW, {
        seed, fill: CORAL, fillStyle: 'solid', stroke: INK, strokeWidth: 1.6, roughness: 0.6
    }))
}

const moveTo = (x, y) => cursor.setAttribute('transform', `translate(${x} ${y})`)

// a thin wavy underline in the gap below the line of code
const drawMark = ({ x, y, w, h }, part, seed) => {
    const wide = Math.max(w, 30) * part
    const bottom = y + h + 1
    const points = []
    for (let i = 0; i <= wide; i += 7) {
        points.push([x + i, bottom + (points.length % 2 === 0 ? 0 : 2)])
    }
    if (points.length < 2) {
        return mark.replaceChildren()
    }
    mark.replaceChildren(pen(svg).curve(points, { seed, stroke: CORAL, strokeWidth: 1.8, roughness: 0.4 }))
}

const go = (data) => {
    id += 1
    const curr = id
    if (!data) {
        return hide(curr)
    }

    const { from, to } = data
    const endX = to.x + Math.max(to.w, 30) + 14
    const endY = to.y + to.h / 2
    const start = performance.now()
    let seed = 1
    let lastDraw = 0

    mark.replaceChildren()
    cursor.style.opacity = 1
    drawCursor()

    const step = (now) => {
        if (curr !== id) {
            return
        }
        const time = now - start
        const t = still ? 1 : Math.min(1, time / FLY)
        const ease = 1 - (1 - t) ** 3

        // fly in a small curve, not a straight line
        const lift = Math.sin(ease * Math.PI) * -70
        const wiggle = t === 1 && !still ? Math.sin(time / 180) * 3 : 0
        moveTo(from.x + (endX - from.x) * ease + wiggle, from.y + (endY - from.y) * ease + lift)

        if (t === 1 && now - lastDraw > (still ? STAY : 260)) {
            lastDraw = now
            seed = seed === 3 ? 1 : seed + 1
            const part = still ? 1 : Math.min(1, (time - FLY) / 500 + 0.15)
            drawMark(to, part, seed)
            drawCursor(seed)
        }

        if (time > FLY + STAY) {
            return hide(curr)
        }
        requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
}

const hide = (curr) => {
    mark.replaceChildren()
    cursor.style.opacity = 0
    setTimeout(() => {
        if (curr === id) {
            window.pointer.done()
        }
    }, 280)
}

window.pointer.onGo(go)
