import { drawBox, makeButton, newSvg, pen, small, CORAL, GREEN, FRAME } from '../doodle/doodle.js'
import { createEditor } from './editor.js'
import { createPython } from './python.js'

const get = (id) => document.getElementById(id)

const show = (value) => {
    if (value === true) return 'True'
    if (value === false) return 'False'
    if (value === null) return 'None'
    return JSON.stringify(value)
}

export const createPractice = ({ onLearn }) => {
    let problems = []
    let code = {}
    let curr = 0
    let fails = 0
    let result = null
    let running = false
    let saveTimer = null

    let python = null
    const editor = createEditor(get('editor'), {
        onRun: () => run(),
        onScroll: () => window.dash.clearPointer(),
        onChange: (text) => {
            window.dash.clearPointer()
            const { id } = problems[curr]
            code[id] = text
            result = null
            clearTimeout(saveTimer)
            saveTimer = setTimeout(() => window.dash.saveCode(id, text), 400)
        }
    })

    const drawFrame = () => {
        const frame = get('frame')
        drawBox(frame.querySelector('svg'), frame.offsetWidth, frame.offsetHeight, { seed: 7, radius: 18 })
    }

    // ---------- hand-drawn notes on the left ----------
    const addNote = (...children) => {
        const note = document.createElement('div')
        note.className = 'note'
        const svg = newSvg('sketch')
        note.append(...children, svg)
        get('notes').append(note)
        const seed = get('notes').children.length + 2
        // drawn again when a step gets longer
        new ResizeObserver(() => drawBox(svg, note.offsetWidth, note.offsetHeight, { seed, radius: 16 })).observe(note)
        note.scrollIntoView({ block: 'nearest' })
        return note
    }

    const line = (text, className = '') => {
        const p = document.createElement('p')
        p.className = className
        p.textContent = text
        return p
    }

    const drawCode = (text) => {
        const pre = document.createElement('pre')
        pre.textContent = text
        return pre
    }

    // the pet says it, and a note keeps it on the page
    const showCard = (card) => {
        const { title, text, code: example, note, line: n, isBrief } = card
        const parts = [line(text), ...(example ? [drawCode(example.replace(/^\s*\n/, ''))] : []), ...(note ? [line(note)] : [])]
        // everything about one step stays together
        const old = [...get('notes').children].pop()
        if (!isBrief && title && old && old.dataset.title === title) {
            old.append(...parts)
            old.scrollIntoView({ block: 'nearest' })
        } else if (!isBrief) {
            addNote(...(title ? [line(title, 'name')] : []), ...parts).dataset.title = title || ''
        }
        const spot = n === undefined || n === -1 ? null : editor.markLine(n + 1)
        window.dash.say({ ...card, spot })
    }

    // the help depends on the code, the line the cursor is on and the last run
    const sendSeen = (action = 'guide', text = '') => window.dash.sendSeen({
        id: problems[curr].id, action, text, code: editor.getCode(), focus: editor.getFocus(), result
    })

    const showSolution = async () => {
        const { solution, learn, time } = await window.dash.getSolution(problems[curr].id)
        const children = []

        if (solution) {
            children.push(line(`${solution.idea} ${solution.time}, using only what you know.`), drawCode(solution.code))
        } else {
            children.push(line('Nothing fits what you know yet, and that is fine.'))
        }
        if (learn) {
            children.push(line(solution ? `Want a better way? Learn ${small(learn.name)} next. It leads to ${time}.` : `Learn ${small(learn.name)} first, then come back.`))
            const row = document.createElement('div')
            row.className = 'row'
            row.append(makeButton(`Learn ${small(learn.name)}`, () => onLearn(learn.id), { color: CORAL }))
            children.push(row)
        }

        const old = document.querySelector('.note.solution')
        if (old) {
            old.remove()
        }
        addNote(...children).classList.add('solution')
    }

    // ---------- running the code ----------
    const drawMark = (ok, i) => {
        const svg = newSvg()
        const path = ok ? 'M 4 13 L 10 19 L 21 5' : 'M 5 5 L 19 19 M 19 5 L 5 19'
        svg.append(pen(svg).path(path, { seed: i + 1, roughness: 1, strokeWidth: 2.4, stroke: ok ? GREEN : CORAL }))
        return svg
    }

    const showResults = ({ results, printed }) => {
        const marks = document.createElement('div')
        marks.className = 'marks'
        results.forEach((ele, i) => marks.append(drawMark(ele.ok, i)))

        const passed = results.filter((ele) => ele.ok).length
        const children = [marks, line(`${passed} of ${results.length} tests pass`)]
        const bad = results.find((ele) => !ele.ok)
        if (bad) {
            children.push(drawCode(`${problems[curr].fn}(${bad.args.map(show).join(', ')})\nwanted ${show(bad.want)}, got ${bad.got}`))
        } else if (printed) {
            children.push(drawCode(printed))
        }
        get('results').replaceChildren(...children)
        return passed
    }

    const run = async () => {
        if (running) {
            return
        }
        running = true
        editor.markLine(null)
        window.dash.clearPointer()
        get('results').replaceChildren(line('Running...'))

        try {
            const { fn, tests } = problems[curr]
            const ans = await python.run(editor.getCode(), fn, tests)

            if (ans.error) {
                fails += 1
                get('results').replaceChildren(line(ans.line ? `Line ${ans.line}: ${ans.error}` : ans.error, 'bad'))
                result = 'runtime error'
                window.dash.ran({ title: problems[curr].title, error: ans.error, spot: ans.line ? editor.markLine(ans.line) : null })
                return
            }

            const passed = showResults(ans)
            fails = passed === ans.results.length ? 0 : fails + 1
            result = fails > 0 ? 'wrong answer' : null
            window.dash.ran({ title: problems[curr].title, code: editor.getCode(), passed, total: ans.results.length, fails })
        } catch (err) {
            get('results').replaceChildren(line(`Python could not start. ${err.message}`, 'bad'))
        } finally {
            running = false
        }
    }

    // ---------- moving between problems ----------
    const open = (i) => {
        curr = (i + problems.length) % problems.length
        fails = 0
        result = null
        window.dash.clearPointer()
        const { id, title, text, example, start } = problems[curr]
        get('place').textContent = `${curr + 1} of ${problems.length}`
        get('title').textContent = title
        get('text').textContent = text
        get('example').textContent = example
        get('notes').replaceChildren()
        get('results').replaceChildren()
        editor.setCode(code[id] || start)
    }

    const openByTitle = (title) => open(Math.max(0, problems.findIndex((ele) => ele.title === title)))
    const openById = (id) => open(problems.findIndex((ele) => ele.id === id))

    const setState = (state) => {
        const first = problems.length === 0
        problems = state.problems
        if (first) {
            code = { ...state.code }
            open(0)
        }
    }

    get('back').addEventListener('click', () => open(curr - 1))
    get('forward').addEventListener('click', () => open(curr + 1))
    get('actions').append(
        makeButton('Run', run, { color: GREEN, seed: 2 }),
        makeButton('Guide me', () => sendSeen('guide'), { color: FRAME, seed: 5 }),
        makeButton('Show a solution', showSolution, { color: FRAME, seed: 8 })
    )
    new ResizeObserver(drawFrame).observe(get('frame'))

    // Python is big, so it only loads when this page opens
    const start = () => {
        python = python || createPython()
        editor.focus()
    }

    window.dash.onCard(showCard)

    return { setState, sendSeen, start, openById, openByTitle, editor, run, open, showSolution }
}
