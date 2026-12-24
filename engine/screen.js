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
    ['compile error', /compil(e|ation) error|syntaxerror/i]
]

const findName = (pairs, text) => {
    const found = pairs.find(([, test]) => test.test(text))
    return found ? found[0] : null
}

// LeetCode also writes "Accepted" above how many people solved it, and when only the
// sample tests pass. It is solved when every test passed after submitting
const findResult = (text, site) => {
    const bad = findName(RESULTS, text)
    if (bad) {
        return bad
    }
    const count = text.match(/(\d+)\s*\/\s*(\d+)\s*test\s*cases? passed/i)
    if (count && /^\s*accepted\b/im.test(text)) {
        return count[1] === count[2] ? 'accepted' : null
    }
    if (!/^\s*accepted\b(?!\s*[\d:=])/im.test(text)) {
        return null
    }
    if (site !== 'LeetCode') {
        return 'accepted'
    }
    return /runtime\s*:?\s*\d/i.test(text) ? 'samples passed' : null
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

// what is known about where the code sits: the first line, the step between lines and the left edge
const frameFromNumbers = (words) => {
    const numbers = findLineNumbers(words)
    if (!numbers) {
        return null
    }
    const alone = numbers.filter((ele) => ele.rest === '')
    return {
        numbers,
        first: numbers[0],
        last: numbers[numbers.length - 1].n,
        step: findStep(numbers),
        edge: Math.max(...(alone.length ? alone.map((ele) => ele.x + ele.w) : numbers.map((ele) => ele.x)))
    }
}

const STARTS = /^(class|def|for|while|if|elif|else|return|import|from|const|let|var|function|public|private|int|bool|void|vector|using|print|console|auto|string)\b|^#include|^[}\])]/
const looksLikeCode = (text) => STARTS.test(text) && (/[=()[\]{};:<>]/.test(text) || /^(class|import|from|using|return) /.test(text))

// buttons above the code, such as Submit, can have letters of the same width
const canBeCode = (text) => looksLikeCode(text) || /^(else|pass|break|continue)\b/.test(text) ||
    /^[\w#"'@([{\])}/*]/.test(text) && /[=()[\]{}:;]|\+\+|--/.test(text)

// many editors have line numbers that are too faint to read. But every letter of code
// has the same width, and the lines sit at equal steps, so the code can be found by that
const frameFromRows = (words) => {
    const size = (word) => word.w / word.text.length
    const lst = words.filter((word) => word.text.length >= 4 && word.h < word.w)
    const starts = lst.filter((word) => looksLikeCode(word.text) && word.text.length >= 6)

    // code can be on the screen twice: LeetCode shows a copy beside the editor after you submit.
    // So first find the separate columns of code, and never read past the start of the next one
    const blocks = []
    ;[...starts].sort((x, y) => x.x - y.x).forEach((word) => {
        const block = blocks[blocks.length - 1]
        if (block && word.x - block.end < size(word) * 25) {
            block.words.push(word)
            block.end = word.x
        } else {
            blocks.push({ left: word.x, end: word.x, words: [word] })
        }
    })
    const edges = blocks.filter((block) => block.words.length > 1).map((block) => block.left)

    const found = []
    starts.forEach((a) => {
        const same = (word) => Math.abs(size(word) - size(a)) < size(a) * (word.text.length < 9 ? 0.14 : 0.06)
        const left = Math.min(...starts.filter((word) => same(word) && Math.abs(word.x - a.x) < size(a) * 40).map((word) => word.x))
        const right = Math.min(...edges.filter((edge) => edge > a.x + size(a) * 25), Infinity)
        const column = lst.filter((word) => same(word) && word.x >= left - size(a) && word.x < right - size(a)).sort((x, y) => x.y - y.y)

        // go up and down from this line, as long as the gaps stay small
        const curr = [a]
        const grow = (words) => words.forEach((word) => {
            const last = curr[curr.length - 1]
            if (Math.abs(word.y - last.y) < a.h * 5) {
                curr.push(word)
            }
        })
        grow(column.filter((word) => word.y > a.y))
        curr.reverse()
        grow(column.filter((word) => word.y < a.y).reverse())
        found.push({ left, rows: curr })
    })

    // the editor is on the right, the copy and the question are on the left
    const most = Math.max(0, ...found.map((ele) => ele.rows.length))
    const big = found.filter((ele) => ele.rows.length >= most * 0.5)
    const edge = Math.max(...big.map((ele) => ele.left))
    const best = big.filter((ele) => edge - ele.left < size(ele.rows[0]) * 25).reduce((ans, ele) => (ele.rows.length > ans.length ? ele.rows : ans), [])
    if (best.filter((word) => looksLikeCode(word.text)).length < 2) {
        return null
    }

    const rows = best.map((word) => ({ ...word, mid: word.y + word.h / 2 })).sort((a, b) => a.mid - b.mid)
    const tall = middle(rows.map((word) => word.h))
    // something above that is far away and does not start like code is a menu
    const isMenu = ([first, next]) => !canBeCode(first.text) || (!looksLikeCode(first.text) && next !== undefined && next.mid - first.mid > tall * 3)
    while (rows.length > 1 && isMenu(rows)) {
        rows.shift()
    }
    const gaps = []
    for (let i = 1; i < rows.length; i++) {
        const gap = rows[i].mid - rows[i - 1].mid
        if (gap > tall * 0.8) {
            gaps.push(gap)
        }
    }
    if (gaps.length === 0) {
        return null
    }

    // blank lines make some gaps longer, so start with the smallest and then average over all rows
    const small = Math.min(...gaps)
    const usual = middle(gaps.filter((gap) => gap < small * 1.4))
    const height = rows[rows.length - 1].mid - rows[0].mid
    const step = height / Math.round(height / usual)
    const first = rows[0]
    return {
        numbers: [],
        first: { n: 1, y: first.mid - tall / 2, h: tall, x: first.x },
        last: 1 + Math.round(height / step),
        step,
        edge: Math.min(...rows.map((word) => word.x)) - size(first) * 0.8,
        right: Math.max(...rows.map((word) => word.x + word.w))
    }
}

const readFrame = (words, frame) => {
    const { numbers, first, last, step, edge } = frame
    const rows = {}
    const add = (n, piece) => {
        rows[n] = rows[n] || []
        rows[n].push(piece)
    }

    numbers.forEach((ele) => {
        if (ele.rest !== '') {
            add(ele.n, { text: ele.rest, right: ele.x + ele.w, w: 0 })
        }
    })
    words.forEach((word) => {
        const isNumber = numbers.some((ele) => ele.x === word.x && ele.y === word.y)
        if (word.x < edge - 2 || isNumber || word.h > step * 1.9) {
            return
        }
        const exact = (word.y + word.h / 2 - first.y - first.h / 2) / step
        const n = first.n + Math.round(exact)
        const inside = n >= first.n && n <= last
        const nearby = n >= 1 && n >= first.n - 3 && n <= last + 3 && Math.abs(exact - Math.round(exact)) < 0.2
        if (inside || nearby) {
            add(n, word)
        }
    })
    if (Object.keys(rows).length === 0) {
        return null
    }

    // a number such as 1 is easy to miss, so include the lines touching the block
    let from = first.n
    let to = last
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
    // without readable numbers, the count is only right when the top of the file is visible
    const isCounted = numbers.length > 0 || /^\s*(class|import|from|#include|def|function|var|const)\b/.test(lines[0])
    return { from, lines: repair(fixIndent(lines)), spots, y: spots[0].y, step, isCounted }
}

const sizeOf = (found) => (found ? found.lines.join('').replace(/\s/g, '').length : 0)

const findFrame = (words) => {
    const x = frameFromNumbers(words)
    const y = frameFromRows(words)
    if (!x || !y) {
        return x || y
    }
    return sizeOf(readFrame(words, x)) >= sizeOf(readFrame(words, y)) * 0.9 ? x : y
}

const findCode = (words) => {
    const frame = findFrame(words)
    return frame ? readFrame(words, frame) : null
}

// the part of the picture that holds the code, with a little room around it
const findCodeArea = ({ words, width, height }) => {
    const frame = findFrame(words)
    if (!frame) {
        return null
    }
    const { numbers, first, last, step, edge, right } = frame
    const left = numbers.length ? Math.min(...numbers.map((ele) => ele.x)) - step : edge - step * 2.5
    const x = Math.max(0, left)
    const y = Math.max(0, first.y - step * 3.5)
    const bottom = Math.min(height, first.y + (last - first.n) * step + step * 4.5)
    const end = right ? Math.min(width, right + step * 6) : width
    return { x, y, w: end - x, h: bottom - y }
}

// LeetCode and VS Code write the place of the cursor below the code, such as "Ln 6, Col 26"
const findFocus = (words, found) => {
    const place = words.map((word) => word.text.match(/\bLn\s*(\d+)/i)).find((ele) => ele !== null && ele !== undefined)
    if (!found || !found.isCounted || !place) {
        return null
    }
    const line = Number(place[1]) - found.from
    return line >= 0 && line <= found.lines.length + 30 ? line : null
}

const joinReadings = (far, close) => {
    if (!far || !close) {
        return far || close
    }
    // the zoomed reading is better, unless it lost part of the code
    const [main, other] = sizeOf(close) >= sizeOf(far) * 0.95 ? [close, far] : [far, close]

    // match the lines by their place on the page, because the numbers can start differently
    const shift = Math.round((main.y - other.y) / main.step)
    const lines = main.lines.map((line, i) => pickLine(line, other.lines[i + shift]))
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
        place: site || name || 'another app',
        app,
        title,
        site,
        kind,
        problem: findProblem(title, words, site),
        language: code ? findName(LANGUAGES, code) : null,
        code,
        result: findResult(all, site),
        focus: findFocus(words, found),
        contest: site !== null && /\/contests?\//i.test(top.replace(/\s/g, '')),
        spots: found && frame ? found.spots.map(toScreen) : []
    }
}

module.exports = { readScreen, findCodeArea, findResult, findFocus }
