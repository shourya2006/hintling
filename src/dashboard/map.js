import { pen, newSvg, FRAME, GREEN, CORAL, QUIET, LINE } from '../doodle/doodle.js'

const LETTER = 7.7

const SPOTS = {
    complexity: [30, 150], arrays: [30, 330],
    prefix: [245, 24], hashing: [245, 71], strings: [245, 118], pointers: [245, 165], sorting: [245, 212], search: [245, 259],
    heap: [245, 306], stack: [245, 353], recursion: [245, 400], linked: [245, 447], union: [245, 494], bits: [245, 541],
    window: [520, 165], greedy: [520, 212], answer: [520, 259], monotonic: [520, 318], graphs: [520, 368], trees: [520, 418], backtracking: [520, 468], dp1: [520, 518],
    paths: [790, 306], topo: [790, 362], bst: [790, 418], tries: [790, 468], dp2: [790, 518]
}

const make = (name, attrs = {}, text) => {
    const ele = document.createElementNS('http://www.w3.org/2000/svg', name)
    Object.keys(attrs).forEach((key) => ele.setAttribute(key, attrs[key]))
    if (text) {
        ele.textContent = text
    }
    return ele
}

export const drawMap = (svg, { topics, known, focus, onToggle, onOpen }) => {
    svg.setAttribute('viewBox', '14 0 960 566')
    svg.setAttribute('preserveAspectRatio', 'xMinYMid meet')
    const draw = pen(newSvg())
    const lines = make('g')
    const nodes = make('g')
    const active = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null

    const drawLine = (from, to, i) => {
        const [x1, y1] = SPOTS[from.id]
        const [x2, y2] = SPOTS[to.id]
        const start = x1 + 20 + from.name.length * LETTER + 10
        const state = known.includes(from.id) && known.includes(to.id)
        const isNext = focus === to.id
        const middle = (start + x2 - 14) / 2
        lines.append(draw.path(`M ${start} ${y1} C ${middle} ${y1} ${middle} ${y2} ${x2 - 14} ${y2}`, {
            seed: i + 1, roughness: 0.9, strokeWidth: state || isNext ? 1.7 : 1,
            stroke: isNext ? CORAL : state ? GREEN : LINE
        }))
    }

    const drawNode = (topic, i) => {
        const [x, y] = SPOTS[topic.id]
        const isKnown = known.includes(topic.id)
        const isNext = focus === topic.id
        const wide = topic.name.length * LETTER

        const node = make('g', {
            class: `topic${isKnown ? ' known' : ''}${topic.ready ? '' : ' far'}`,
            role: 'button', tabindex: 0, 'aria-label': `${topic.name}, ${isKnown ? 'known' : 'not known yet'}`, 'data-id': topic.id
        })
        node.append(make('rect', { x: x - 14, y: y - 20, width: wide + 48, height: 40, fill: 'transparent' }))
        node.append(draw.circle(x, y, 19, {
            seed: i + 5, roughness: 1.1, strokeWidth: 1.6,
            stroke: isKnown ? GREEN : isNext ? CORAL : topic.ready ? FRAME : QUIET,
            ...(isKnown ? { fill: GREEN, fillStyle: 'zigzag', hachureGap: 3, fillWeight: 1.5 } : {})
        }))
        if (isNext) {
            node.append(draw.ellipse(x + wide / 2 + 9, y, wide + 70, 45, { seed: 9, roughness: 1.6, stroke: CORAL, strokeWidth: 1.8 }))
        }
        node.append(make('text', { x: x + 19, y: y + 6 }, topic.name))

        // the circle ticks it, the name opens it
        const area = make('circle', { cx: x, cy: y, r: 17, fill: 'transparent', class: 'tick-area' })
        area.append(make('title', {}, isKnown ? 'I forgot this' : 'I know this'))
        area.addEventListener('click', (e) => {
            e.stopPropagation()
            onToggle(topic.id, !isKnown)
        })
        node.append(area)
        node.addEventListener('click', () => onOpen(topic.id))
        node.addEventListener('keydown', (e) => {
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault()
                onOpen(topic.id)
            }
        })
        nodes.append(node)
    }

    let count = 0
    topics.forEach((to) => {
        to.needs.forEach((id) => {
            count += 1
            drawLine(topics.find((ele) => ele.id === id), to, count)
        })
    })
    topics.forEach(drawNode)
    svg.replaceChildren(lines, nodes)

    if (active) {
        const node = svg.querySelector(`[data-id="${active}"]`)
        if (node) {
            node.focus()
        }
    }
}
