// turns what the LeetCode page says about itself into the same shape as a reading of the screen
const LANGUAGES = { python: 'Python', python3: 'Python', cpp: 'C++', c: 'C', java: 'Java', javascript: 'JavaScript', typescript: 'TypeScript', csharp: 'C#', go: 'Go', golang: 'Go', kotlin: 'Kotlin', swift: 'Swift', rust: 'Rust', ruby: 'Ruby', scala: 'Scala', php: 'PHP', dart: 'Dart' }
const RESULTS = ['wrong answer', 'time limit exceeded', 'runtime error', 'compile error']

const toText = (value, limit) => (typeof value === 'string' ? value.slice(0, limit) : '')
const areNumbers = (...lst) => lst.every((ele) => Number.isFinite(ele))

// the title changes a moment later than the address, so it only counts when both fit
const findName = (slug, title) => {
    const simple = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
    const name = title.replace(/ [-|–] LeetCode.*$/, '').trim()
    return simple(name) === simple(slug) ? name : slug.split('-').map((word) => word.slice(0, 1).toUpperCase() + word.slice(1)).join(' ')
}

// submitting shows if it is solved, running only tries the samples
const findPageResult = (ran, submitted) => {
    const text = `${submitted} ${ran}`.toLowerCase()
    const bad = RESULTS.find((ele) => text.includes(ele)) || (text.includes('memory limit exceeded') ? 'runtime error' : null)
    if (bad) {
        return bad
    }
    if (/accepted/i.test(submitted)) {
        return 'accepted'
    }
    return /accepted/i.test(ran) ? 'samples passed' : null
}

// the page only knows places inside itself. One place of the mouse, known both ways, gives the rest.
// scale is how many real dots the display uses for one point, so the zoom of the page can be told apart
const toScreen = (spots, mouse, view, scale) => {
    const isKnown = mouse && view && areNumbers(mouse.x, mouse.y, mouse.screenX, mouse.screenY, mouse.windowX, mouse.windowY, view.x, view.y, view.ratio)
    if (!isKnown) {
        return spots.map(() => null)
    }
    const zoom = view.ratio / scale
    const left = mouse.screenX - mouse.x * zoom + view.x - mouse.windowX
    const top = mouse.screenY - mouse.y * zoom + view.y - mouse.windowY
    return spots.map((spot) => {
        if (!Array.isArray(spot) || !areNumbers(...spot.slice(0, 4)) || spot.length < 4) {
            return null
        }
        const [x, y, w, h] = spot
        return { x: left + x * zoom, y: top + y * zoom, w: w * zoom, h: h * zoom }
    })
}

// null when the page is not a question
const readPage = (data, scale = 2) => {
    const base = { place: 'LeetCode', site: 'LeetCode', kind: 'browser', isExact: true, isFocused: data.isFocused === true }
    if (data.isContest === true) {
        return { ...base, title: 'Contest', problem: 'Contest', language: null, code: null, result: null, focus: null, contest: true, spots: [] }
    }
    const slug = toText(data.slug, 120)
    if (!/^[\w-]+$/.test(slug)) {
        return null
    }
    const problem = findName(slug, toText(data.title, 160))
    const code = toText(data.code, 20000).replace(/\t/g, '    ')
    const language = toText(data.language, 30)
    const spots = Array.isArray(data.spots) ? data.spots.slice(0, 1000) : []
    return {
        ...base,
        title: `${problem} - LeetCode`,
        problem,
        language: LANGUAGES[language] || language || null,
        code: code.trimEnd() === '' ? null : code,
        result: findPageResult(toText(data.ran, 300), toText(data.submitted, 300)),
        focus: Number.isInteger(data.line) && data.line >= 0 ? data.line : null,
        contest: false,
        spots: toScreen(spots, data.mouse, data.window, scale)
    }
}

module.exports = { readPage, toScreen, findPageResult }
