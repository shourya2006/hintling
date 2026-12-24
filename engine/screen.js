// turns the words read from a window into: place, problem, language, code and last result
const { findApp, findSite } = require('./editors')
const { repair, pickLine, depth } = require('./repair')

const LANGUAGES = [
    ['Python', /^\s*(def \w+\(.*|class \w+.*:|from \w+ import|elif |import \w+$)/m],
    ['C++', /#include|vector<|std::|public:/],
    ['Java', /public (static|class|int|boolean|List)|System\.out/],
    ['JavaScript', /\b(const|let|var) \w+ ?=|function ?\w*\(|=>/]
]

const RESULTS = [
    ['wrong answer', /wrong answer/i],
    ['time limit exceeded', /time limit exceeded/i],
    ['runtime error', /runtime error|traceback \(most recent/i],
    ['compile error', /compil(e|ation) error|syntaxerror/i],
    ['accepted', /^\s*accepted\b/im]
]

const findName = (pairs, text) => {
    const found = pairs.find(([, test]) => test.test(text))
    return found ? found[0] : null
}

const middle = (lst) => {
    const sorted = [...lst].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
}

// line numbers sit at equal steps down the page, so keep the step that most numbers agree with
const findLineNumbers = (words) => {
    const numbers = []
    words.forEach((word) => {
        const match = word.text.match(/^(\d{1,4})(\s+\S.*)?$/)
        if (match) {
            numbers.push({ ...word, n: Number(match[1]), rest: (match[2] || '').trim() })
        }
    })

    let ans = []
    numbers.forEach((a) => {
        numbers.forEach((b) => {
            const step = (b.y - a.y) / (b.n - a.n)
            if (b.n <= a.n || step < a.h * 0.8 || step > a.h * 3) {
                return
            }
            const curr = numbers.filter((ele) => {
                const sameColumn = Math.abs(ele.x - a.x) < a.h * 1.6
                const onStep = Math.abs(ele.y - a.y - (ele.n - a.n) * step) < step * 0.3
                return sameColumn && onStep
            })
            if (curr.length > ans.length) {
                ans = curr
            }
        })
    })

    if (ans.length < 3) {
        return null
    }
    return ans.sort((a, b) => a.n - b.n)
}

const findStep = (numbers) => {
    const first = numbers[0]
    const last = numbers[numbers.length - 1]
    return (last.y - first.y) / (last.n - first.n)
}

// the reading is a pixel or two off, so move each line to the nearest indent
const fixIndent = (lines) => {
    const depths = lines.filter((line) => line.trim() !== '').map(depth).filter((ele) => ele > 1)
    if (depths.length === 0) {
        return lines
    }
    const size = Math.min(...depths) <= 2 ? 2 : 4
    return lines.map((line) => ' '.repeat(Math.round(depth(line) / size) * size) + line.trimStart())
}

const findCode = (words) => {
    const numbers = findLineNumbers(words)
    if (!numbers) {
        return null
    }

    const step = findStep(numbers)
    const first = numbers[0]
    const last = numbers[numbers.length - 1]
    const alone = numbers.filter((ele) => ele.rest === '')
    const edge = Math.max(...(alone.length ? alone.map((ele) => ele.x + ele.w) : numbers.map((ele) => ele.x)))

    const rows = {}
    const add = (n, piece) => {
        rows[n] = rows[n] || []
        rows[n].push(piece)
    }

    const collect = () => {
        numbers.forEach((ele) => {
            if (ele.rest !== '') {
                add(ele.n, { text: ele.rest, right: ele.x + ele.w, w: 0 })
            }
        })
        words.forEach((word) => {
            const isNumber = numbers.some((ele) => ele.x === word.x && ele.y === word.y)
            if (word.x < edge - 2 || isNumber) {
                return
            }
            const exact = (word.y + word.h / 2 - first.y - first.h / 2) / step
            const n = first.n + Math.round(exact)
            const inside = n >= first.n && n <= last.n
            const nearby = n >= 1 && n >= first.n - 3 && n <= last.n + 3 && Math.abs(exact - Math.round(exact)) < 0.2
            if (inside || nearby) {
                add(n, word)
            }
        })
    }

    collect()
    if (Object.keys(rows).length === 0) {
        return null
    }

    // a number such as 1 is easy to miss, so include the lines touching the block
    let from = first.n
    let to = last.n
    while (rows[from - 1]) from--
    while (rows[to + 1]) to++

    const pieces = []
    for (let n = from; n <= to; n++) {
        pieces.push(...(rows[n] || []))
    }
    const whole = pieces.filter((ele) => ele.right === undefined)
    if (whole.length === 0) {
        return null
    }
    const long = whole.filter((ele) => ele.text.length >= 6)
    const letter = middle((long.length ? long : whole).map((ele) => ele.w / ele.text.length))

    // here the number and its code came as one piece, so measure back from the right end
    pieces.forEach((ele) => {
        if (ele.right !== undefined) {
            ele.w = ele.text.length * letter
            ele.x = ele.right - ele.w
        }
    })
    const left = Math.min(...pieces.map((ele) => ele.x))

    const lines = []
    const spots = []
    for (let n = from; n <= to; n++) {
        const row = (rows[n] || []).sort((a, b) => a.x - b.x)
        let line = ''
        row.forEach((ele) => {
            const col = Math.round((ele.x - left) / letter)
            line = line.padEnd(Math.max(col, line === '' ? 0 : line.length + 1)) + ele.text
        })
        lines.push(line)

        const start = row.length ? row[0].x : left
        const end = row.length ? Math.max(...row.map((ele) => ele.x + ele.w)) : left
        spots.push({ x: start, y: first.y + (n - first.n) * step, w: end - start, h: first.h })
    }
    return { from, lines: repair(fixIndent(lines)), spots }
}

// the part of the picture that holds the code, with a little room around it
const findCodeArea = ({ words, width, height }) => {
    const numbers = findLineNumbers(words)
    if (!numbers) {
        return null
    }
    const step = findStep(numbers)
    const x = Math.max(0, Math.min(...numbers.map((ele) => ele.x)) - step)
    const y = Math.max(0, numbers[0].y - step * 3.5)
    const bottom = Math.min(height, numbers[numbers.length - 1].y + step * 4.5)
    return { x, y, w: width - x, h: bottom - y }
}

const joinReadings = (far, close) => {
    if (!far || !close) {
        return far || close
    }
    const size = (ele) => ele.lines.join('').replace(/\s/g, '').length

    // the zoomed reading is better, unless it lost part of the code
    const [main, other] = size(close) >= size(far) * 0.95 ? [close, far] : [far, close]
    const lines = main.lines.map((line, i) => pickLine(line, other.lines[main.from + i - other.from]))
    return { ...main, lines }
}

const findProblem = (title, words, site) => {
    if (site && / [-|–] /.test(title)) {
        const name = title.split(/ [-|–] /)[0].trim().replace(/^\(\d+\) /, '')
        if (name !== '' && !/^(problems?|explore|home)$/i.test(name)) {
            return name
        }
    }
    const headings = words.filter((word) => /^\d{1,4}\.\s+[A-Z]/.test(word.text)).sort((a, b) => b.h - a.h)
    if (headings.length === 0) {
        return null
    }
    return headings[0].text.replace(/^\d+\.\s+/, '').trim()
}

const readScreen = ({ app = '', title = '', words, closeWords, width, height, frame }) => {
    const { kind, name } = findApp(app)
    const top = words.filter((word) => word.y < height * 0.12).map((word) => word.text).join(' ')
    const all = words.map((word) => word.text).join('\n')
    const site = kind === 'editor' ? null : findSite(title, top)

    const found = joinReadings(findCode(words), closeWords ? findCode(closeWords) : null)
    const code = found ? found.lines.join('\n').trimEnd() : null

    // where each line sits on the real screen, so the pet can point at it
    const toScreen = ({ x, y, w, h }) => {
        const scale = width / frame.w
        return { x: frame.x + x / scale, y: frame.y + y / scale, w: w / scale, h: h / scale }
    }

    return {
        place: site || name,
        kind,
        problem: findProblem(title, words, site),
        language: code ? findName(LANGUAGES, code) : null,
        code,
        result: findName(RESULTS, all),
        contest: site !== null && /\/contests?\//i.test(top.replace(/\s/g, '')),
        spots: found && frame ? found.spots.map(toScreen) : []
    }
}

module.exports = { readScreen, findCodeArea }
