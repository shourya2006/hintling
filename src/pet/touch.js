// what the pet does when you stroke, press, click or ignore it
import { pen, CORAL, GREEN, INK } from '../doodle/doodle.js'

const HOLD = 280
const DOUBLE = 230
const NAP = 180000
const NEAR = 260

const SHAPES = {
    heart: ['M 0 4 C -3 -5 -14 -3 -10 6 C -8 11 -2 14 0 17 C 2 14 8 11 10 6 C 14 -3 3 -5 0 4 Z', CORAL],
    star: ['M 0 -10 L 3 -3 L 10 -3 L 4 2 L 7 10 L 0 5 L -7 10 L -4 2 L -10 -3 L -3 -3 Z', GREEN],
    z: ['M -5 -5 L 5 -5 L -5 5 L 5 5', INK]
}

const random = (low, high) => low + Math.random() * (high - low)

export const createTouch = ({ character, still, onClick, size }) => {
    const sparks = document.getElementById('sparks')
    let mood = 'watching'
    let stroked = 0
    let lastHeart = 0
    let strokeTimer = null
    let holdTimer = null
    let clickTimer = null
    let napping = false
    let lastTouch = Date.now()

    // ---------- little drawings that float up ----------
    // places are measured from the middle of the pet
    const near = (dx, dy) => {
        const { x, y } = size.middle()
        return [x + dx * size.getSize(), y + dy * size.getSize()]
    }

    const puff = (name, place = near(random(-70, 70), random(-90, -20))) => {
        if (still) {
            return
        }
        const [x, y] = place
        const [path, color] = SHAPES[name]
        const node = pen(sparks).path(path, {
            seed: Math.ceil(random(1, 99)), roughness: 0.8, stroke: color, strokeWidth: 1.8,
            ...(name === 'z' ? {} : { fill: color, fillStyle: 'zigzag', hachureGap: 3 })
        })
        sparks.append(node)
        const side = random(-24, 24)
        node.animate([
            { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
            { transform: `translate(${x + side / 2}px, ${y - 30}px) scale(1)`, opacity: 1, offset: 0.3 },
            { transform: `translate(${x + side}px, ${y - 85}px) scale(0.9) rotate(${side}deg)`, opacity: 0 }
        ], { duration: 1500, easing: 'ease-out' }).onfinish = () => node.remove()
    }

    const burst = (name, count) => {
        for (let i = 0; i < count; i++) {
            setTimeout(() => puff(name), i * 70)
        }
    }

    // ---------- moods ----------
    const wake = () => {
        lastTouch = Date.now()
        if (!napping) {
            return
        }
        napping = false
        character.setMood(mood)
        character.poke()
    }

    const setMood = (name) => {
        lastTouch = Date.now()
        napping = false
        if (name === 'happy' && mood !== 'happy') {
            burst('star', 6)
        }
        mood = name
        character.setMood(name)
    }

    setInterval(() => {
        const asleep = napping || mood === 'asleep'
        if (asleep) {
            puff('z', near(random(25, 55), -75))
            return
        }
        if (mood === 'watching' && Date.now() - lastTouch > NAP) {
            napping = true
            character.setMood('asleep')
        }
    }, 1900)

    // ---------- your hand ----------
    const onMove = (e) => {
        wake()
        character.stroke(e.movementX, e.movementY)
        stroked += Math.hypot(e.movementX, e.movementY)
        clearTimeout(strokeTimer)
        strokeTimer = setTimeout(() => {
            stroked = 0
            character.setMood(mood)
        }, 900)

        if (stroked < 420 || mood === 'asleep') {
            return
        }
        if (character.mood !== 'happy') {
            character.setMood('happy')
        }
        if (Date.now() - lastHeart > 260) {
            lastHeart = Date.now()
            puff('heart', [e.clientX, e.clientY - 20])
        }
    }

    const onDown = () => {
        wake()
        character.hold(true)
        holdTimer = setTimeout(() => {
            holdTimer = null
        }, HOLD)
    }

    const onUp = (counts = true) => {
        if (!character.held) {
            return
        }
        character.hold(false)
        const isClick = counts && holdTimer !== null
        clearTimeout(holdTimer)
        holdTimer = null
        if (!isClick) {
            return
        }

        // a second click soon after the first makes it spin
        if (clickTimer) {
            clearTimeout(clickTimer)
            clickTimer = null
            character.spin()
            burst('star', 7)
            return
        }
        clickTimer = setTimeout(() => {
            clickTimer = null
            onClick()
        }, DOUBLE)
    }

    const onCursor = (dist) => {
        if (dist < NEAR) {
            wake()
        }
    }

    return { setMood, onMove, onDown, onUp, onCursor, burst, puff, isNapping: () => napping }
}
