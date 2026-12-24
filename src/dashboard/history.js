import { drawBox, makeButton, newSvg, pen, CORAL, GREEN, QUIET, LINE } from '../doodle/doodle.js'

const OUTCOMES = {
    alone: ['Solved on your own', 'good', 'M 3 12 L 9 18 L 20 4', GREEN],
    hints: ['Solved with help', 'good', 'M 3 12 L 9 18 L 20 4', GREEN],
    answer: ['Answer shown', 'shown', 'M 2 11 C 6 4 17 4 21 11 C 17 18 6 18 2 11 Z M 12 8 C 15 8 15 14 12 14 C 9 14 9 8 12 8', CORAL],
    open: ['Not solved yet', 'quiet', 'M 11 3 C 17 3 20 7 20 12 C 20 17 16 20 11 20 C 6 20 3 16 3 11 C 3 6 6 3 11 3 M 11 7 L 11 12 L 15 14', QUIET]
}

const make = (name, text = '', className = '') => {
    const ele = document.createElement(name)
    ele.textContent = text
    ele.className = className
    return ele
}

const toTime = (time) => new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase()
const toDate = (time) => new Date(time).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })

export const createHistory = ({ onOpen }) => {
    const view = document.getElementById('history-view')
    const summary = view.querySelector('.summary')
    const list = view.querySelector('.list')
    const tabs = view.querySelector('.when')
    let when = 'today'
    let lst = []

    const drawOutcome = ({ outcome, hints, solvedAt }) => {
        const [text, className, path, color] = OUTCOMES[outcome]
        const box = make('div', '', `outcome ${className}`)
        const svg = newSvg('tick')
        svg.append(pen(svg).path(path, { seed: 3, roughness: 0.8, strokeWidth: 1.9, stroke: color }))
        // hints for making it faster came after it was solved
        const count = hints.filter((ele) => ele.at <= solvedAt).length
        const label = outcome === 'hints' ? `Solved with ${count} step${count === 1 ? '' : 's'} of help` : text
        box.append(svg, make('span', label))
        return box
    }

    const drawRow = (entry, i) => {
        const row = make('article', '', 'entry')
        const middle = make('div')
        const title = make(entry.place === 'Practice' ? 'button' : 'h3', entry.name, 'name')
        if (entry.place === 'Practice') {
            title.addEventListener('click', () => onOpen(entry.name))
        }
        middle.append(title, make('p', entry.place, 'place'))

        if (entry.hints.length) {
            const hints = make('ol', '', 'hints')
            entry.hints.forEach(({ text, from, goal, question }) => {
                const item = make('li', '')
                if (question) {
                    item.append(make('span', `You asked: ${question} `, 'asked'))
                }
                item.append(text)
                if (goal === 'faster') {
                    item.append(make('span', ' to go faster', 'from'))
                }
                if (from === 'ai') {
                    item.append(make('span', ' AI', 'from'))
                }
                hints.append(item)
            })
            middle.append(hints)
        } else {
            middle.append(make('p', entry.outcome === 'alone' ? 'No help needed.' : 'No help asked for.', 'quiet'))
        }

        const right = make('div', '', 'end')
        right.append(drawOutcome(entry))
        if (entry.outcome === 'open') {
            right.append(makeButton('I solved it', () => window.dash.markSolved(entry.id), { color: QUIET, seed: i + 2 }))
        }
        row.append(make('time', toTime(entry.startedAt)), middle, right)

        if (i > 0) {
            const svg = newSvg('rule')
            svg.setAttribute('viewBox', '0 0 1000 4')
            svg.setAttribute('preserveAspectRatio', 'none')
            svg.append(pen(svg).line(0, 2, 1000, 2, { seed: i + 1, roughness: 1.2, stroke: LINE, strokeWidth: 1.4 }))
            row.append(svg)
        }
        return row
    }

    // one hand-drawn frame around each day
    const drawDay = (entries, title) => {
        const box = make('section', '', 'day')
        const frame = make('div', '', 'day-frame')
        const svg = newSvg('sketch')
        frame.append(svg, ...entries.map(drawRow))
        new ResizeObserver(() => {
            if (frame.offsetWidth > 0) {
                drawBox(svg, frame.offsetWidth, frame.offsetHeight, { seed: 5, radius: 18 })
            }
        }).observe(frame)
        if (title) {
            box.append(make('h2', title))
        }
        box.append(frame)
        return box
    }

    const drawTabs = () => {
        tabs.replaceChildren(...[['today', 'Today'], ['past', 'Past']].map(([name, label], i) => {
            const button = makeButton(label, () => {
                when = name
                render()
            }, { color: when === name ? CORAL : QUIET, seed: i + 4 })
            button.setAttribute('aria-pressed', when === name)
            return button
        }))
    }

    const render = () => {
        drawTabs()
        const entries = lst.filter((ele) => ele.isToday === (when === 'today'))
        const count = (...names) => entries.filter((ele) => names.includes(ele.outcome)).length

        if (entries.length === 0) {
            summary.textContent = when === 'today' ? 'Nothing yet today.' : 'Nothing from earlier days yet.'
            const empty = make('div', '', 'empty')
            empty.append(make('p', 'Ask for help with any question, and it will show up here with how it ended.', 'quiet'))
            return list.replaceChildren(empty)
        }

        const solved = count('alone', 'hints')
        summary.textContent = `${entries.length} question${entries.length === 1 ? '' : 's'}, ${solved} solved by you${count('alone') ? `, ${count('alone')} without any help` : ''}.`

        if (when === 'today') {
            return list.replaceChildren(drawDay(entries))
        }
        const days = new Map()
        entries.forEach((ele) => {
            const day = toDate(ele.startedAt)
            days.set(day, [...(days.get(day) || []), ele])
        })
        list.replaceChildren(...[...days].map(([day, items]) => drawDay(items, day)))
    }

    const load = async () => {
        lst = await window.dash.getHistory()
        render()
    }

    // two clicks, because it cannot be undone
    const clear = view.querySelector('.clear')
    let sure = null
    clear.addEventListener('click', () => {
        if (!sure) {
            clear.textContent = 'Really clear it all?'
            sure = setTimeout(() => {
                sure = null
                clear.textContent = 'Clear history'
            }, 4000)
            return
        }
        clearTimeout(sure)
        sure = null
        clear.textContent = 'Clear history'
        window.dash.clearHistory()
    })

    window.dash.onHistory(load)
    return { load }
}
