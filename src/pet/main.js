import { Character } from './character.js'
import { drawBox, makeButton, CORAL, QUIET } from '../doodle/doodle.js'
import { createTouch } from './touch.js'
import { createSize } from './size.js'

const canvas = document.getElementById('pet')
const bubble = document.getElementById('bubble')
const sketch = bubble.querySelector('.sketch')
const choices = document.getElementById('choices')
const ask = document.getElementById('ask')
const input = ask.querySelector('input')
const character = new Character(canvas)
window.character = character

// ---------- its size ----------
const size = createSize({
    onChange: () => {
        character.resize()
        if (isOpen()) {
            redraw()
        }
    },
    onDone: (value) => window.pet.setSize(value)
})

// ---------- the speech bubble ----------
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const isOpen = () => bubble.classList.contains('open')

let seed = 1
const SIDE = 14

// the bubble sits above the pet, but never leaves the window, so the tail moves instead
const redraw = () => {
    const w = bubble.offsetWidth
    const { x } = size.middle()
    const left = Math.max(SIDE, Math.min(x - w / 2, innerWidth - SIDE - w))
    bubble.style.translate = `${left - SIDE}px`
    const tailAt = Math.max(34, Math.min(x - left, w - 34))
    drawBox(sketch, w, bubble.offsetHeight, { seed, radius: 20, tail: 13, tailAt })
    if (!ask.hidden) {
        drawBox(ask.querySelector('svg'), ask.offsetWidth, ask.offsetHeight, { seed: 6, radius: 15, color: isTyping() ? CORAL : QUIET, width: 1.4 })
    }
}

// redrawing with a different seed makes the line wobble, like a flip book
setInterval(() => {
    if (still || !isOpen()) return
    seed = seed === 3 ? 1 : seed + 1
    redraw()
}, 380)

const isTyping = () => document.activeElement === input && document.hasFocus()

let hideTimer = null
let last = null
let peeking = false
const close = () => {
    clearTimeout(hideTimer)
    peeking = false
    input.blur()
    bubble.classList.remove('open')
}

// it stays as long as someone is reading with the mouse on it, or writing a question
const hideAfter = (ms) => {
    clearTimeout(hideTimer)
    hideTimer = setTimeout(() => {
        if (touchable || isTyping()) {
            return hideAfter(3000)
        }
        close()
    }, ms)
}

const say = (card, quiet = false) => {
    const { text, title = '', code = '', note = '', buttons = [], canAsk = false } = card
    clearTimeout(hideTimer)
    if (!text) return close()

    peeking = quiet
    bubble.classList.toggle('card', Boolean(title || code || canAsk))
    bubble.querySelector('h2').textContent = title
    bubble.querySelector('.text').textContent = text
    bubble.querySelector('pre').textContent = dedent(code)
    bubble.querySelector('.note').textContent = note
    ask.hidden = !canAsk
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
    // code takes longer, because they look at it while they write
    const base = code ? 60000 : title ? 25000 : buttons.length ? 12000 : 4000
    hideAfter(base + text.length * 60)
}

// the code starts at the left, however deep it is in the real one
const dedent = (code) => {
    const lines = code.replace(/^\s*\n/, '').split('\n')
    const used = lines.filter((line) => line.trim() !== '')
    const depth = Math.min(...used.map((line) => line.length - line.trimStart().length))
    return used.length ? lines.map((line) => line.slice(depth)).join('\n') : ''
}

// ---------- asking something ----------
ask.addEventListener('submit', (e) => {
    e.preventDefault()
    const text = input.value.trim()
    if (text === '') {
        return
    }
    input.value = ''
    close()
    window.pet.ask(text)
})

const setTyping = (state) => {
    window.pet.setTyping(state)
    redraw()
}
input.addEventListener('focus', () => setTyping(true))
input.addEventListener('blur', () => setTyping(false))
input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        input.blur()
    }
})

document.fonts.ready.then(redraw)

// ---------- hovering shows the last thing it said ----------
let peekTimer = null

const startPeek = () => {
    clearTimeout(peekTimer)
    peekTimer = setTimeout(() => {
        if (!isOpen()) {
            say(last || { text: 'Nothing yet. Click me if you need something.' }, true)
        }
    }, 350)
}

const stopPeek = () => {
    clearTimeout(peekTimer)
    peekTimer = setTimeout(() => {
        if (peeking && !isTyping()) {
            close()
        }
    }, 450)
}

const touch = createTouch({
    character,
    size,
    still,
    onClick: () => {
        clearTimeout(peekTimer)
        if (isOpen() && !peeking && choices.children.length) {
            return close()
        }
        say({ text: 'What do you need?', buttons: [['Guide me', 'guide'], ['Open dashboard', 'dashboard']], canAsk: true })
    }
})
window.touch = touch

window.pet.onMood(({ mood, ...card }) => {
    const { text } = card
    touch.setMood(mood)
    // "Let me look..." is not worth repeating
    if (text && mood !== 'reading') {
        last = card
    }
    say(card)
})

window.pet.onCursor(({ dx, dy }) => {
    character.lookAt(dx / 420, dy / 420)
    touch.onCursor(Math.hypot(dx, dy))
    // in case the cursor left too fast for the page to notice
    if (Math.hypot(dx, dy) > 330 && !size.isDragging()) {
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
    return Math.hypot(x, y) < 100 * size.getSize()
}

const isOnBubble = (e) => {
    if (!isOpen() || (!choices.children.length && ask.hidden)) return false
    const box = bubble.getBoundingClientRect()
    return e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom
}

window.addEventListener('mousemove', (e) => {
    if (size.isDragging()) {
        size.drag(e)
        return
    }
    const onEdge = size.isOnEdge(e) && !isOnBubble(e)
    document.body.style.cursor = onEdge ? 'nwse-resize' : ''
    if (isOnPet(e) && !isOnBubble(e)) {
        touch.onMove(e)
    }
    setTouch(isOnPet(e) || isOnBubble(e))
})

window.addEventListener('mousedown', (e) => {
    if (e.button === 0 && size.isOnEdge(e) && !isOnBubble(e)) {
        clearTimeout(peekTimer)
        return size.start(e)
    }
    if (e.button === 0 && isOnPet(e) && !isOnBubble(e)) {
        touch.onDown()
    }
})
window.addEventListener('mouseup', () => {
    // a click on the edge is still a click on the pet
    if (size.isDragging() && !size.stop()) {
        touch.onDown()
    }
    touch.onUp()
})
document.addEventListener('mouseleave', () => touch.onUp(false))

window.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    window.pet.openMenu()
})

window.pet.onSize(size.setSize)
window.pet.getSize().then(size.setSize)
