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
const close = () => {
    clearTimeout(hideTimer)
    bubble.classList.remove('open')
}

const say = (text, buttons = []) => {
    clearTimeout(hideTimer)
    if (!text) return close()

    line.textContent = text
    choices.replaceChildren(...buttons.map(([label, action], i) => makeButton(label, () => {
        close()
        window.pet.choose(action)
    }, { seed: i + 4, color: i === 0 ? CORAL : undefined })))
    bubble.classList.add('open')
    redraw()
    character.speak(text)
    hideTimer = setTimeout(close, buttons.length ? 12000 : 4000 + text.length * 60)
}

document.fonts.ready.then(redraw)

const touch = createTouch({
    character,
    still,
    onClick: () => {
        if (isOpen() && choices.children.length) {
            return close()
        }
        say('What do you need?', [['Look at my code', 'look'], ['Open dashboard', 'dashboard']])
    }
})
window.touch = touch

window.pet.onMood(({ mood, text, buttons }) => {
    touch.setMood(mood)
    say(text, buttons)
})

window.pet.onCursor(({ dx, dy }) => {
    character.lookAt(dx / 420, dy / 420)
    touch.onCursor(Math.hypot(dx, dy))
})

// ---------- touching the pet ----------
let touchable = false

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
    const on = isOnPet(e) || isOnBubble(e)
    if (on === touchable) return
    touchable = on
    window.pet.setTouchable(on)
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
