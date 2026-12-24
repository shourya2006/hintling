import { pen, newSvg, FRAME, GREEN, CORAL, CARD } from '../doodle/doodle.js'

const make = (name, attrs, text) => {
    const ele = document.createElementNS('http://www.w3.org/2000/svg', name)
    Object.keys(attrs).forEach((key) => ele.setAttribute(key, attrs[key]))
    if (text !== undefined) {
        ele.textContent = text
    }
    return ele
}

const PLAIN = { stroke: FRAME, strokeWidth: 1.6, roughness: 1 }
const FILL = { fill: GREEN, fillStyle: 'hachure', hachureGap: 6, fillWeight: 1, stroke: FRAME, strokeWidth: 1.6, roughness: 1 }

// rows of boxes, with small notes under some of them
const drawRows = (svg, draw, rows) => {
    const hasLabel = rows.some((row) => row.label)
    const left = hasLabel ? 74 : 4
    const size = 44
    let y = 6

    rows.forEach((row, r) => {
        if (row.label) {
            svg.append(make('text', { x: left - 12, y: y + 28, 'text-anchor': 'end', class: 'quiet' }, row.label))
        }
        row.values.forEach((val, i) => {
            const x = left + i * (size + 7)
            const isFilled = (row.fill || []).includes(i)
            svg.append(draw.rectangle(x, y, size, size - 4, { seed: r * 10 + i + 1, ...(isFilled ? FILL : PLAIN) }))
            svg.append(make('text', { x: x + size / 2, y: y + 27, 'text-anchor': 'middle', class: 'halo' }, val))
            if (row.marks && row.marks[i]) {
                svg.append(make('text', { x: x + size / 2, y: y + 58, 'text-anchor': 'middle', class: 'mark' }, row.marks[i]))
            }
        })
        y += row.marks ? 72 : 50
    })
    return y
}

// circles joined by lines
const drawNodes = (svg, draw, nodes, edges) => {
    edges.forEach(([a, b, label], i) => {
        const [, x1, y1] = nodes[a]
        const [, x2, y2] = nodes[b]
        svg.append(draw.line(x1, y1, x2, y2, { seed: i + 3, ...PLAIN }))
        if (label) {
            svg.append(make('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 + 5, 'text-anchor': 'middle', class: 'halo mark' }, label))
        }
    })
    let bottom = 0
    nodes.forEach(([text, x, y, isFilled], i) => {
        const wide = Math.max(38, text.length * 9 + 16)
        svg.append(make('ellipse', { cx: x, cy: y, rx: wide / 2 - 1, ry: 18, fill: CARD }))
        svg.append(draw.ellipse(x, y, wide, 38, { seed: i + 1, ...(isFilled ? FILL : { ...PLAIN, fill: CARD, fillStyle: 'solid' }) }))
        svg.append(make('text', { x, y: y + 6, 'text-anchor': 'middle', class: 'halo' }, text))
        bottom = Math.max(bottom, y + 24)
    })
    return bottom
}

export const drawPicture = ({ rows, nodes, edges }) => {
    const svg = newSvg('picture')
    const draw = pen(newSvg())
    const height = rows ? drawRows(svg, draw, rows) : drawNodes(svg, draw, nodes, edges)
    svg.setAttribute('viewBox', `0 0 370 ${height}`)
    svg.setAttribute('height', height)
    svg.setAttribute('width', 370)
    return svg
}

export const drawTick = (ok) => {
    const svg = newSvg('tick')
    svg.append(pen(svg).path(ok ? 'M 3 12 L 9 18 L 20 4' : 'M 4 4 L 18 18 M 18 4 L 4 18', {
        seed: 2, roughness: 1, strokeWidth: 2.4, stroke: ok ? GREEN : CORAL
    }))
    return svg
}
