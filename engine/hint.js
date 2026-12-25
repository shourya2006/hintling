const { problems } = require('./problems')
const { depth, dropNotes } = require('./repair')
const { findSyntax } = require('./syntax')

const isLoop = (line) => /^\s*(for|while)\b/.test(line)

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
    return dropNotes(code).split('\n').some((line) => !isFrame(line))
}

// mistakes that can be seen without running the code. Single symbols are only judged when the
// code is exact, because a picture of it can be misread
const findMistakes = (code, isExact = false) => {
    const lines = code.split('\n')
    // wrong syntax always comes first
    const ans = findSyntax(code, isExact)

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
                ans.push({ text: `Both loops start at the same place, so when ${a[1]} and ${b[1]} are both 0 a number is paired with itself. Start the inner loop one place after the outer one.`, easy: `for ${b[1]} in ${a[2].replace(/^range\((?:0,)?/, `range(${a[1]} + 1, `)}:`, line })
            }
        })
    }

    // a loop that uses the name of an input again, so the input is gone
    const findLostInput = () => {
        let inputs = []
        lines.forEach((ele, line) => {
            const start = ele.match(/^\s*def \w+\((.*)$/)
            if (start) {
                inputs = start[1].replace(/\[[^\]]*\]/g, '').split(/[,)]/).map((part) => part.split(/[:=]/)[0].trim()).filter((name) => /^\w+$/.test(name) && name !== 'self')
                return
            }
            const loop = ele.match(/^\s*for\s+([\w, ]+?)\s+in\s/)
            const lost = loop && loop[1].split(',').map((name) => name.trim()).find((name) => inputs.includes(name))
            if (lost) {
                ans.push({ text: `This loop puts each number into ${lost}, so the ${lost} you were given is lost after the first turn. Give the loop a name of its own.`, easy: ele.trim().replace(lost, inputs.includes('num') ? 'x' : 'num'), line })
            }
        })
    }

    findLostInput()
    findSamePlace()
    return ans
}

// the part of the code the person is working on: their line, or the last one before an empty line
const findPart = (code, focus) => {
    const lines = dropNotes(code).split('\n')
    if (focus === null || focus === undefined || focus < 0) {
        return null
    }
    let line = Math.min(focus, lines.length - 1)
    while (line > 0 && lines[line].trim() === '') {
        line--
    }
    // on the name of the function they are not working on anything yet
    return hasStarted(lines[line]) ? { line, isNext: line < focus } : null
}

const findProblem = (name) => {
    if (!name) {
        return null
    }
    const clean = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
    return problems.find((ele) => clean(ele.like) === clean(name) || clean(ele.title) === clean(name)) || null
}

// two readings of the same screen can differ by a symbol, so only letters and numbers count.
// Code that comes from the page itself is exact, and then every symbol does
const sameCode = (a, b, isExact = false) => {
    const clean = (text) => (text || '').replace(isExact ? /[^\S\n]+(?=\n|$)|\n(?=\s*(\n|$))/g : /[^a-zA-Z0-9]/g, '')
    return clean(a) === clean(b)
}

const findChange = (before, after, isExact = false) => {
    const a = before.split('\n')
    return after.split('\n').findIndex((line, i) => line.trim() !== '' && !sameCode(line, a[i], isExact))
}

// where a line of older code is now, or -1 when it is gone
const findMoved = (before, line, now) => {
    const text = (before || '').split('\n')[line]
    if (!text || text.trim() === '') {
        return -1
    }
    let best = -1
    ;(now || '').split('\n').forEach((ele, i) => {
        if (ele.trim() !== '' && sameCode(ele, text) && (best === -1 || Math.abs(i - line) < Math.abs(best - line))) {
            best = i
        }
    })
    return best
}

// the same, as a place on the screen
const findSpot = (before, line, now) => {
    if (before.place !== now.place || before.problem !== now.problem) {
        return null
    }
    const found = findMoved(before.code, line, now.code)
    return found === -1 ? null : now.spots[found] || null
}

module.exports = { findInnerLoop, findMistakes, findProblem, hasStarted, sameCode, findChange, findPart, findMoved, findSpot }
