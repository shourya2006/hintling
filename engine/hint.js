const { problems } = require('./problems')
const { pickSolution } = require('./solution')
const { depth } = require('./repair')

const isLoop = (line) => /^\s*(for|while)\b/.test(line)
const isSlow = (time) => /n²|n³|very fast/.test(time)

// the loops that sit inside another loop, with the line of the outer one
const findInnerLoops = (code) => {
    const lines = code.split('\n')
    const st = []
    const ans = []

    for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim() === '') {
            continue
        }
        const curr = depth(lines[i])
        while (st.length && st[st.length - 1].depth >= curr) {
            st.pop()
        }
        if (isLoop(lines[i])) {
            if (st.length) {
                ans.push({ line: i, outer: st[st.length - 1].line })
            }
            st.push({ depth: curr, line: i })
        }
    }
    return ans
}

const findInnerLoop = (code) => {
    const found = findInnerLoops(code)
    return found.length ? found[0].line : -1
}

// "class Solution" and an empty function do not count as having started
const hasStarted = (code) => {
    const isFrame = (line) => {
        const text = line.trim()
        return text === '' || /^[{}\])();]*$/.test(text) || /^(#|\/\/|\/\*|\*|'''|""")/.test(text) ||
            /^(class|def|import|from|using|public:|private:|#include|pass\b)/.test(text) ||
            /^[\w<>[\]:&*, ]+\(.*\)\s*(->.*)?[:{]?\s*$/.test(text) && /[{:]$/.test(text) && !/^(if|elif|else|for|while|return|switch)\b/.test(text)
    }
    return code.split('\n').some((line) => !isFrame(line))
}

// mistakes that can be seen without running the code. Single symbols are never judged,
// because a picture of code can be misread
const findMistakes = (code) => {
    const lines = code.split('\n')
    const ans = []

    // both loops go over the same range, and the two places are then compared
    const findSamePlace = () => {
        findInnerLoops(code).forEach(({ line, outer }) => {
            const parts = (text) => text.replace(/\s/g, '').match(/^for(\w+)in(range\(.*\)):?$/)
            const a = parts(lines[outer])
            const b = parts(lines[line])
            if (!a || !b || a[2] !== b[2] || a[1] === b[1]) {
                return
            }
            const rest = lines.slice(line + 1).join('\n')
            const uses = (name) => new RegExp(`\\w\\s?\\[\\s?${name}\\s?\\]`).test(rest)
            const isChecked = new RegExp(`\\b${a[1]}\\b ?(!=|==|<|>) ?\\b${b[1]}\\b|\\b${b[1]}\\b ?(!=|==|<|>) ?\\b${a[1]}\\b`).test(rest)
            if (uses(a[1]) && uses(b[1]) && !isChecked) {
                ans.push({ text: `Say ${a[1]} and ${b[1]} are both 0. Which two numbers does your code look at?`, line })
            }
        })
    }

    const findNoReturn = () => {
        const start = lines.findIndex((line) => /^\s*def \w+\(/.test(line))
        if (start === -1 || !hasStarted(code) || /\b(return|yield|print)\b/.test(code)) {
            return
        }
        let last = lines.length - 1
        while (last > 0 && lines[last].trim() === '') {
            last--
        }
        ans.push({ text: 'What does your function give back when it is done?', line: last })
    }

    findSamePlace()
    findNoReturn()
    return ans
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
        return `I can see ${where}, but I can't find any code. Could you click on your editor?`
    }
    const count = code.split('\n').filter((line) => line.trim() !== '').length
    const about = problem ? `${problem} on ${where}` : where
    const last = result ? `, and "${result}"` : ''
    return `I can see ${about}: ${count} line${count === 1 ? '' : 's'} of ${language || 'code'}${last}. Is that right?`
}

// every hint for this code, the most useful one first
const getHints = (seen, known) => {
    const { code, problem: name, result } = seen
    const problem = findProblem(name)

    if (!code || !hasStarted(code)) {
        return [{ text: problem ? problem.hints[0] : describe(seen), line: -1 }]
    }
    if (result === 'accepted') {
        return [{ text: 'It works! Could you explain why, in one sentence?', line: -1 }]
    }

    const ans = findMistakes(code)
    const line = findInnerLoop(code)

    if (!problem) {
        if (line !== -1) {
            ans.push({ text: 'This loop starts again on every turn. What does it look at that you have already seen?', line })
        }
        return ans
    }

    const { solution } = pickSolution(problem, known)
    if (line !== -1 && solution && !isSlow(solution.time)) {
        ans.push({ text: `This loop starts again on every turn. ${problem.hints[1]}`, line })
    } else if (line !== -1 && result === null) {
        ans.push({ text: 'This is a good way with what you know. What should happen inside this loop?', line })
    }
    if (line === -1) {
        problem.hints.forEach((text) => ans.push({ text, line: -1 }))
    }
    return ans
}

// for code that works but is slow: a hint, the topic a faster way needs, or null.
// Without running it, a loop inside a loop is the only slow part that can be seen
const getFasterHint = ({ code, problem: name }, known) => {
    const line = findInnerLoop(code)
    if (line === -1) {
        return null
    }
    const problem = findProblem(name)
    const { solution, learn } = problem ? pickSolution(problem, known) : {}
    if (solution && !isSlow(solution.time)) {
        return { text: `This loop starts again on every turn. ${problem.hints[1]}`, line }
    }
    if (learn) {
        return { needs: learn.id }
    }
    return { text: 'This loop starts again on every turn. What does it look at that you have already seen?', line }
}

const giveHint = (seen, known) => getHints(seen, known)[0] || { text: describe(seen), line: -1 }

// two readings of the same screen can differ by a symbol, so only letters and numbers count
const sameCode = (a, b) => {
    const clean = (text) => (text || '').replace(/[^a-zA-Z0-9]/g, '')
    return clean(a) === clean(b)
}

const findChange = (before, after) => {
    const a = before.split('\n')
    return after.split('\n').findIndex((line, i) => line.trim() !== '' && !sameCode(line, a[i]))
}

module.exports = { getHints, getFasterHint, giveHint, describe, findInnerLoop, findMistakes, findProblem, hasStarted, sameCode, findChange }
