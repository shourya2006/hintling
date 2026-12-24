const { problems } = require('./problems')
const { pickSolution } = require('./solution')
const { depth } = require('./repair')

const isLoop = (line) => /^\s*(for|while)\b/.test(line)
const isSlow = (time) => /n²|n³|very fast/.test(time)

// the first loop that sits inside another loop
const findInnerLoop = (code) => {
    const lines = code.split('\n')
    const st = []

    for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim() === '') {
            continue
        }
        const curr = depth(lines[i])
        while (st.length && st[st.length - 1] >= curr) {
            st.pop()
        }
        if (isLoop(lines[i])) {
            if (st.length) {
                return i
            }
            st.push(curr)
        }
    }
    return -1
}

const findProblem = (name) => {
    if (!name) {
        return null
    }
    const clean = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
    return problems.find((ele) => clean(ele.like) === clean(name) || clean(ele.title) === clean(name)) || null
}

const describe = ({ place, problem, language, code, result }) => {
    const where = place || 'this window'
    if (!code) {
        if (problem) {
            return `I can see ${problem} on ${where}, but no code yet. What's your first idea?`
        }
        return `I can see ${where}, but I can't find any code. Is your editor showing line numbers?`
    }
    const count = code.split('\n').filter((line) => line.trim() !== '').length
    const about = problem ? `${problem} on ${where}` : where
    const last = result ? `, and "${result}"` : ''
    return `I can see ${about}: ${count} line${count === 1 ? '' : 's'} of ${language || 'code'}${last}. Is that right?`
}

// a question first, and the line it is about
const giveHint = (seen, known) => {
    const { code, problem: name, result } = seen
    const problem = findProblem(name)

    if (!code) {
        return { text: problem ? problem.hints[0] : describe(seen), line: -1 }
    }
    if (result === 'accepted') {
        return { text: 'It works! Could you explain why, in one sentence?', line: -1 }
    }

    const line = findInnerLoop(code)
    if (!problem) {
        if (line === -1) {
            return { text: describe(seen), line: 0 }
        }
        return { text: 'This loop runs inside another one. Do you need to start it again every time?', line }
    }

    const { solution } = pickSolution(problem, known)
    if (line !== -1 && solution && !isSlow(solution.time)) {
        return { text: `This loop runs inside another one. ${problem.hints[1]}`, line }
    }
    if (line !== -1 && result === null) {
        return { text: 'This is a good way with what you know. What should happen inside this loop?', line }
    }
    return { text: problem.hints[0], line: Math.max(line, 0) }
}

module.exports = { giveHint, describe, findInnerLoop, findProblem }
