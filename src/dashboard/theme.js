import { newSvg, pen, INK, CORAL } from '../doodle/doodle.js'

const system = matchMedia('(prefers-color-scheme: dark)')

const drawIcon = (button, isDark) => {
    const svg = newSvg()
    svg.setAttribute('viewBox', '0 0 24 24')
    const draw = pen(svg)
    const line = { roughness: 0.7, strokeWidth: 1.7, seed: 4 }

    if (isDark) {
        svg.append(draw.circle(12, 12, 10, { ...line, stroke: CORAL, fill: CORAL, fillStyle: 'zigzag', hachureGap: 3 }))
        for (let i = 0; i < 8; i++) {
            const x = Math.cos((i * Math.PI) / 4)
            const y = Math.sin((i * Math.PI) / 4)
            svg.append(draw.line(12 + x * 8, 12 + y * 8, 12 + x * 11, 12 + y * 11, { ...line, stroke: CORAL }))
        }
    } else {
        svg.append(draw.path('M 15 3 C 7 4 4 12 8 18 C 11 22 18 22 21 17 C 14 18 10 11 15 3 Z', { ...line, stroke: INK }))
    }
    button.replaceChildren(svg)
}

// follows the Mac until the person picks one
export const startTheme = (saved) => {
    const button = document.getElementById('theme')
    let chosen = saved

    const show = () => {
        const isDark = chosen ? chosen === 'dark' : system.matches
        document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
        button.setAttribute('aria-label', isDark ? 'Use light mode' : 'Use dark mode')
        drawIcon(button, isDark)
    }

    button.addEventListener('click', () => {
        chosen = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
        window.dash.setTheme(chosen)
        show()
    })
    system.addEventListener('change', show)
    show()
}
