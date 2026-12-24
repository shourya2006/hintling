import { Character } from './character.js'
import { drawBox, makeButton, CORAL } from '../doodle/doodle.js'
import { createTouch } from './touch.js'

const canvas = document.getElementById('pet')
const bubble = document.getElementById('bubble')
const line = bubble.querySelector('p')
const sketch = bubble.querySelector('.sketch')
const choices = document.getElementById('choices')
const character = new Character(canvas)
window.character = character

// ---------- the speech bubble ----------
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const isOpen = () => bubble.classList.contains('open')

let seed = 1
const redraw = () => drawBox(sketch, bubble.offsetWidth, bubble.offsetHeight, { seed, radius: 20, tail: 13 })

// redrawing with a different seed makes the line wobble, like a flip book
setInterval(() => {
    if (still || !isOpen()) return
    seed = seed === 3 ? 1 : seed + 1
    redraw()
}, 380)

let hideTimer = null
let last = null
let peeking = false
const close = () => {
    clearTimeout(hideTimer)
    peeking = false
    bubble.classList.remove('open')
}

const say = (text, buttons = [], quiet = false) => {
    clearTimeout(hideTimer)
    if (!text) return close()

    peeking = quiet
    line.textContent = text
    choices.replaceChildren(...buttons.map(([label, action], i) => makeButton(label, () => {
        close()
        // an answered question should not come back with its buttons
        if (last) {
            last = { ...last, buttons: [] }
        }
        window.pet.choose(action)
    }, { seed: i + 4, color: i === 0 ? CORAL : undefined })))
    bubble.classList.add('open')
    redraw()
    if (quiet) {
        return
    }
    character.speak(text)
    hideTimer = setTimeout(close, buttons.length ? 12000 + text.length * 60 : 4000 + text.length * 60)
}

document.fonts.ready.then(redraw)

// ---------- hovering shows the last thing it said ----------
let peekTimer = null

const startPeek = () => {
    clearTimeout(peekTimer)
    peekTimer = setTimeout(() => {
        if (!isOpen()) {
            const { text, buttons } = last || { text: 'Nothing yet. Click me if you need something.', buttons: [] }
            say(text, buttons, true)
        }
    }, 350)
}

const stopPeek = () => {
    clearTimeout(peekTimer)
    peekTimer = setTimeout(() => {
        if (peeking) {
            close()
        }
    }, 450)
}

const touch = createTouch({
    character,
    still,
    onClick: () => {
        clearTimeout(peekTimer)
        if (isOpen() && !peeking && choices.children.length) {
            return close()
        }
        say('What do you need?', [['Look at my code', 'look'], ['Open dashboard', 'dashboard']])
    }
})
window.touch = touch

window.pet.onMood(({ mood, text, buttons }) => {
    touch.setMood(mood)
    // "Let me look..." is not worth repeating
    if (text && mood !== 'reading') {
        last = { text, buttons }
    }
    say(text, buttons)
})

window.pet.onCursor(({ dx, dy }) => {
    character.lookAt(dx / 420, dy / 420)
    touch.onCursor(Math.hypot(dx, dy))
    // in case the cursor left too fast for the page to notice
    if (Math.hypot(dx, dy) > 330) {
        setTouch(false)
    }
})

// ---------- touching the pet ----------
let touchable = false

const setTouch = (on) => {
    if (on === touchable) {
        return
    }
    touchable = on
    window.pet.setTouchable(on)
    if (on) {
        startPeek()
    } else {
        stopPeek()
    }
}

const isOnPet = (e) => {
    const box = canvas.getBoundingClientRect()
    const x = e.clientX - (box.left + box.width / 2)
    const y = e.clientY - (box.top + box.height / 2)
    return Math.hypot(x, y) < 100
}

const isOnBubble = (e) => {
    if (!isOpen() || !choices.children.length) return false
    const box = bubble.getBoundingClientRect()
    return e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom
}

window.addEventListener('mousemove', (e) => {
    if (isOnPet(e) && !isOnBubble(e)) {
        touch.onMove(e)
    }
    setTouch(isOnPet(e) || isOnBubble(e))
})

window.addEventListener('mousedown', (e) => {
    if (e.button === 0 && isOnPet(e) && !isOnBubble(e)) {
        touch.onDown()
    }
})
window.addEventListener('mouseup', () => touch.onUp())
document.addEventListener('mouseleave', () => touch.onUp(false))

window.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    window.pet.openMenu()
})
