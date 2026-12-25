// decides whether something the AI wrote may be shown
const { topics } = require('./topics')
const { findSyntax } = require('./syntax')
const { dropNotes } = require('./repair')

const WORDS = {
    sorting: /\bsort(ed|ing)?\b/i,
    hashing: /\bhash|\bdictionar|\bdict\b|\ba set\b|\bsets\b|\bmaps?\b|\b(set|dict|Counter)\(/i,
    prefix: /\bprefix|cumulative/i,
    pointers: /two pointers|left and right pointer/i,
    window: /\bwindow\b/i,
    search: /binary search|\bhalve|half of the/i,
    recursion: /\brecurs|calls? itself/i,
    linked: /linked list/i,
    stack: /\bstack\b|\bqueue\b|\bdeque\b/i,
    monotonic: /\bmonotonic/i,
    trees: /\btrees?\b/i,
    heap: /\bheap|priority queue/i,
    backtracking: /\bbacktrack/i,
    greedy: /\bgreedy/i,
    graphs: /\bgraph|\bbfs\b|\bdfs\b|breadth-first|depth-first/i,
    topo: /\btopological/i,
    union: /union-find|disjoint/i,
    paths: /\bdijkstra/i,
    tries: /\btries?\b(?! (to|it|again|this|that|a|the|one|your|an|with|each|every|all|and))/i,
    bits: /\bbitwise|\bbit mask|\bxor\b/i,
    dp1: /dynamic programming|\bdp\b|\bmemo|\btabulat/i
}

const USED = {
    sorting: /\.sort\(|\bsorted\(|\bsort\(/,
    hashing: /\{\}|\{\w+ ?: ?\w+\}|\bset\(|\bdict\(|\bCounter\(|\bdefaultdict\(|new (Map|Set|HashMap|HashSet)|unordered_/,
    heap: /heapq|PriorityQueue|priority_queue/,
    stack: /\bdeque\b|\bStack\b|stack</
}

// using something in your own code counts as knowing it
const findUsed = (code) => Object.keys(USED).filter((id) => USED[id].test(code))

// every line number becomes "this line", because the pet points at the line anyway
const NUMBERS = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty'
const LINE = new RegExp(`\\b(on )?(?:(?:your|the|this|that) )?line (?:\\d+|${NUMBERS})\\b`, 'gi')

const toThisLine = (all, on = '') => {
    const text = `${on.toLowerCase()}this line`
    return /^[A-Z]/.test(all) ? text[0].toUpperCase() + text.slice(1) : text
}

const clean = (text) => (typeof text === 'string' ? text : '')
    .trim()
    .replace(/`/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\blines \d+(,? ?(and|to|-) ?\d+)?\b/g, 'these lines')
    .replace(LINE, toThisLine)

const cleanCode = (text) => (typeof text === 'string' ? text : '').replace(/^```\w*\n|\n?```\s*$/g, '').replace(/\t/g, '    ').replace(/^\s*\n|\s+$/g, '')

// the code was read from a picture, so an odd symbol is the picture's fault and never theirs
const isAboutSymbols = (text) => /[•●]|\b(stray|hidden|invisible|odd|strange|weird|unexpected|unusual|extra)\b[^.]{0,20}\b(symbols?|characters?|dots?|bullets?|marks?|signs?)\b/i.test(text)

const squeeze = (line) => line.replace(/\s/g, '')
const isEmpty = (line) => /^[{}\])();]*$/.test(squeeze(line))

const findNew = (text, allowed) => Object.keys(WORDS).find((id) => !allowed.includes(id) && WORDS[id].test(text))

// a way is only shown when its steps really build the finished code, with topics the person knows
const checkPath = ({ full: raw, steps }, { known, code, isExact = false }) => {
    const fail = (reason) => ({ ok: false, reason })
    const full = cleanCode(raw)
    const allowed = [...known, ...findUsed(code)]
    const lst = (Array.isArray(steps) ? steps : []).filter((ele) => ele && typeof ele === 'object').map((ele) => ({
        title: clean(ele.title).replace(/^step \d+:? */i, '').replace(/[.:]$/, ''),
        say: clean(ele.say),
        how: clean(ele.how),
        code: cleanCode(ele.code),
        why: clean(ele.why),
        line: Number.isInteger(ele.line) && ele.line >= 1 && ele.line <= code.split('\n').length && code.trim() !== '' ? ele.line - 1 : -1
    })).filter((ele) => ele.say !== '' && ele.code !== '')
        // coding sites bring the names of types and a note along, so those are nothing to learn
        .filter((ele) => dropNotes(ele.code).split('\n').some((line) => !/^\s*(#.*|from typing import .*)?$/.test(line)))

    if (full === '') return fail('The finished code was missing.')
    if (lst.length === 0) return fail('There were no steps.')
    if (lst.length > 7) return fail('There were too many steps. Use at most 6.')
    if (lst.some((ele) => ele.title.length > 45 || Math.max(ele.say.length, ele.how.length) > 300 || ele.why.length > 200)) {
        return fail('Something was too long. Use at most two short sentences.')
    }

    if (!isExact && lst.some((ele) => isAboutSymbols(`${ele.title} ${ele.say} ${ele.how} ${ele.why}`))) {
        return fail('It talked about an odd symbol, but that only comes from the picture. The student did not write it.')
    }

    const strange = findUsed(full).find((id) => !allowed.includes(id)) || findNew(lst.map((ele) => `${ele.title} ${ele.say} ${ele.how} ${ele.why}`).join(' '), allowed)
    if (strange) {
        return fail(`It used "${topics.find((ele) => ele.id === strange).name}", which this person has not learned.`)
    }
    if (findSyntax(full, true).length) return fail(`The finished code had wrong syntax. ${findSyntax(full, true)[0].text}`)

    const all = full.split('\n').map(squeeze)
    const pieces = lst.flatMap((ele) => ele.code.split('\n')).map(squeeze).filter((line) => line !== '')
    if (pieces.some((line) => !all.includes(line))) return fail('A step had code that is not in the finished code. Copy the lines exactly.')

    // nothing may be missing between their code and the finished one
    const own = code.split('\n').map(squeeze)
    const lost = dropNotes(full).split('\n').find((line) => !isEmpty(line) && !/^\s*(#|\/\/|import |from |class |def |#include|using |public|private)/.test(line) && !own.includes(squeeze(line)) && !pieces.includes(squeeze(line)))
    if (lost) return fail(`No step wrote this line: ${lost.trim()}`)

    return { ok: true, full, steps: lst }
}

const cut = (text, limit) => {
    if (text.length <= limit) {
        return text
    }
    const end = text.slice(0, limit).lastIndexOf('. ')
    return end === -1 ? `${text.slice(0, limit - 3)}...` : text.slice(0, end + 1)
}

// an answer to a question. The question can be about anything, so new topics are fine here
const checkAnswer = ({ answer, code: lines, line }, { code = '' }) => {
    const text = cut(clean(answer), 420)
    const isLine = Number.isInteger(line) && line >= 1 && line <= code.split('\n').length && code.trim() !== ''
    return text === '' ? null : { text, code: cleanCode(lines), line: isLine ? line - 1 : -1 }
}

module.exports = { checkPath, checkAnswer, findUsed, isAboutSymbols, clean }
