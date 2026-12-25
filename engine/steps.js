// a way to the answer in small steps. Every step says what to do and why (say), exactly what to
// write (how), and at last the lines themselves (code) with the reason they work (why)
const { depth, dropNotes } = require('./repair')
const { findProblem, hasStarted } = require('./hint')
const { pickSolution } = require('./solution')

const WORDS = new Set('for while if elif else return in not and or is None True False def class import from break continue pass lambda let const var function new int bool void auto null true false'.split(' '))
const CALLS = new Set('len range max min sorted set dict list enumerate sum abs float int str reversed zip map print Counter defaultdict deque'.split(' '))

// works for any problem, when there is no AI and nothing written for it
const GENERAL = [
    {
        title: 'Start tiny',
        say: 'Take the smallest input that is not empty, and write its answer beside your code as a comment. You need it to test every idea.',
        how: 'If the input is a list, use just two or three numbers. Work out the right answer by hand.'
    },
    {
        title: 'Solve it by hand',
        say: 'Now solve your tiny example slowly, on paper. Notice what you look at first, and what you have to remember on the way.',
        how: 'Say it out loud, one move at a time: "I look at the first number. I keep it in mind. I look at the next one."'
    },
    {
        title: 'Turn it into code',
        say: 'Every move you made is one line. Looking at each number is a loop, and remembering something is a variable you make before the loop.',
        how: 'Write the variable first, then the loop, then the check inside it. At the end, return what you remembered.'
    },
    {
        title: 'Follow it once',
        say: 'Go through your code with the tiny example, line by line, and write down every value. The first wrong value shows you the line to fix.',
        how: 'Make a small table with one column for each variable, and one row for each turn of the loop.'
    }
].map((ele) => ({ ...ele, code: '', why: '', line: -1 }))

// the same code with other names has the same shape, so names only count by the order they come in
const toExactShape = (line) => {
    const names = []
    return line
        .replace(/(^|\s)#.*$/, '')
        .replace(/(\.\s*)?\b([A-Za-z_]\w*)(?=(\s*\()?)/g, (all, dot, name, call) => {
            if (dot || WORDS.has(name) || (call && CALLS.has(name))) {
                return all
            }
            if (!names.includes(name)) {
                names.push(name)
            }
            return `$${names.indexOf(name)}`
        })
        .replace(/["']/g, '"')
        .replace(/([a-z])\s+(?=[\w$])/gi, '$1_')
        .replace(/\s/g, '')
}

// a picture of code can turn == into =, or lose a colon at the end
const toShape = (line) => toExactShape(line).replace(/==/g, '=').replace(/[:;]+$/, '')

// how far in a line is, counted from the function around it. That only matters in Python
const readLines = (code) => {
    const lines = dropNotes(code).split('\n')
    const start = lines.find((line) => /^\s*def \w+/.test(line))
    const base = start === undefined ? null : depth(start)
    return lines.map((line) => ({ shape: toShape(line), exact: toExactShape(line), depth: base === null || line.trim() === '' ? null : depth(line) - base }))
}

const isSameLine = (a, b, isExact) => (isExact ? a.exact === b.exact : a.shape === b.shape) && (a.depth === null || b.depth === null || a.depth === b.depth)

// steps are compared inside the whole code they come from, so it is known how far in they are
const readSteps = (full, steps) => {
    const lines = full.split('\n').map((line) => line.trim())
    const read = readLines(full)
    const used = new Set()

    return steps.map(({ code }) => code.split('\n').filter((line) => toShape(line) !== '').map((line) => {
        const at = lines.findIndex((ele, i) => ele === line.trim() && !used.has(i))
        if (at === -1) {
            return { shape: toShape(line), exact: toExactShape(line), depth: null }
        }
        used.add(at)
        return read[at]
    }))
}

const createPath = ({ code: full = '', steps, from = 'written' }) => ({ steps, from, parts: readSteps(full, steps) })

// the first step, from this one on, that is not in the code yet
const findNext = (code, { parts }, start = 0, isExact = false) => {
    const lines = readLines(code || '')
    let from = 0

    for (let i = 0; i < parts.length; i++) {
        let curr = from
        const isWritten = parts[i].length > 0 && parts[i].every((part) => {
            const found = lines.findIndex((line, j) => j >= curr && isSameLine(line, part, isExact))
            curr = found + 1
            return found !== -1
        })
        if (isWritten) {
            from = curr
        } else if (i >= start) {
            return i
        }
    }
    return parts.length
}

// everything they wrote belongs to this way. The last line may still be unfinished
const isOnTrack = (code, { parts }, isExact = false) => {
    const all = parts.flat()
    const lines = dropNotes(code).split('\n')
    const own = readLines(code).filter((ele, i) => hasStarted(lines[i]))
    let from = 0
    return own.every((line, i) => {
        const found = all.findIndex((part, j) => j >= from && isSameLine(line, part, isExact))
        from = found + 1
        // the start of a line that belongs here
        return found !== -1 || (i === own.length - 1 && all.some((part) => part.shape.startsWith(line.shape)))
    })
}

const isBasic = (id) => ['complexity', 'arrays', 'strings'].includes(id)

// the way written by hand for this problem, or null when their code goes another way
const findWritten = ({ place, problem: name, code, language, isExact }, known, goal = null) => {
    const problem = findProblem(name)
    if (!problem || (language && language !== 'Python')) {
        return null
    }
    // the same question somewhere else can want another kind of answer
    const solutions = place !== 'Practice' && problem.outside ? problem.outside : problem.solutions
    const { solution, learn } = pickSolution({ solutions }, known)
    const ways = solutions.map((ele) => ({ ...ele, path: createPath(ele) }))
    const best = ways.find((ele) => solution && ele.idea === solution.idea) || null
    const started = hasStarted(code || '')

    if (goal === 'faster') {
        const mine = ways.find((ele) => findNext(code, ele.path, 0, isExact) === ele.steps.length && isOnTrack(code, ele.path, isExact))
        if (!mine) {
            return null
        }
        if (best && ways.indexOf(best) > ways.indexOf(mine)) {
            return { path: best.path }
        }
        return learn ? { needs: learn.id } : { done: true }
    }

    if (!started) {
        if (best) {
            return { path: best.path }
        }
        const missing = solutions[0].needs.find((id) => !known.includes(id) && !isBasic(id))
        return missing ? { needs: learn ? learn.id : missing } : { path: ways[0].path }
    }
    // their own way comes first, even when a faster one exists
    const mine = [best, ...ways].find((ele) => ele !== null && isOnTrack(code, ele.path, isExact))
    return mine ? { path: mine.path } : null
}

const getGeneral = () => createPath({ steps: GENERAL, from: 'general' })

module.exports = { createPath, findNext, isOnTrack, findWritten, getGeneral, toShape }
