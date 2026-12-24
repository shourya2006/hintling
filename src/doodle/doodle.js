import rough from 'roughjs'

// Everything hand-drawn comes from here, so the whole app shares one pen.
// The colours are named in doodle.css, so they can change with the theme
export const INK = 'var(--ink)'
export const GREEN = 'var(--green)'
export const CORAL = 'var(--coral)'
export const QUIET = 'var(--faint)'
export const PAPER = 'var(--paper)'
export const LINE = 'var(--line)'
export const FRAME = 'var(--frame)'
export const CARD = 'var(--card)'

// "Two pointers" -> "two pointers" inside a sentence, but "1-D DP" stays
export const small = (name) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name)

export const newSvg = (className) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    if (className) svg.setAttribute('class', className)
    svg.setAttribute('aria-hidden', 'true')
    return svg
}

export const pen = (svg) => rough.svg(svg)

// a rounded box; with a tail it becomes a speech bubble
const boxPath = (w, h, r, tail, middle) => {
    const bottom = tail
        ? `L ${middle + 11} ${h} L ${middle + 1} ${h + tail} L ${middle - 9} ${h}`
        : ''
    return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} ${bottom} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`
}

export const drawBox = (svg, w, h, { seed = 1, radius = 14, tail = 0, tailAt = w / 2, color = FRAME, fill = CARD, width = 1.7 } = {}) => {
    svg.replaceChildren(pen(svg).path(boxPath(w, h, Math.min(radius, h / 2), tail, tailAt), {
        seed, stroke: color, strokeWidth: width, roughness: 1.1, bowing: 1.4, fill, fillStyle: 'solid'
    }))
}

export const makeButton = (label, onClick, { color = FRAME, seed = 3 } = {}) => {
    const button = document.createElement('button')
    button.className = 'doodle-button'
    button.textContent = label
    const svg = newSvg()
    button.append(svg)
    button.addEventListener('click', onClick)
    // drawn again whenever the button appears or changes size
    new ResizeObserver(() => {
        if (button.offsetWidth > 0) {
            drawBox(svg, button.offsetWidth, button.offsetHeight, { seed, color, radius: 16 })
        }
    }).observe(button)
    return button
}
