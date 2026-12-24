// decides whether a hint written by the AI may be shown
const { topics } = require('./topics')

const WORDS = {
    sorting: /\bsort(ed|ing)?\b/i,
    hashing: /\bhash|\bdictionar|\bdict\b|\ba set\b|\bsets\b|\bmaps?\b/i,
    prefix: /\bprefix|running total|cumulative/i,
    pointers: /two pointers|both ends|left and right pointer/i,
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
    tries: /\btries?\b(?! (to|it|again|this|that|a|the|one|your|an|with))/i,
    bits: /\bbitwise|\bbit mask|\bxor\b/i,
    dp1: /dynamic programming|\bdp\b|\bmemo|\btabulat/i
}

const USED = {
    sorting: /\.sort\(|\bsorted\(|\bsort\(/,
    hashing: /\{\}|\bset\(|\bdict\(|new (Map|Set|HashMap|HashSet)|unordered_/,
    heap: /heapq|PriorityQueue|priority_queue/,
    stack: /\bdeque\b|\bStack\b|stack</
}

// using something in your own code counts as knowing it
const findUsed = (code) => Object.keys(USED).filter((id) => USED[id].test(code))

// a list of numbers is an example, not code
const looksLikeCode = (text) => /```|`|->|[{};]|==|\+=|-=|\w+\(.*\)|\[\w*\]|\breturn\b.*\bif\b|\bdef \w|\bfor \w+ in\b/.test(text.replace(/\[[-\d,\s]*\]/g, ''))

// questions that carry the answer inside them
const GIVEAWAY = /\b(what|which) (starting |initial |first )?(value|range|number|index|type|condition)s?\b.*\bshould\b|\binstead of\b|\bto (avoid|handle|prevent|fix|correct)\b|\b(you|it) (forgot|missed|need to|needs to)\b|\bshould(n't| not)\b.*\b(start|begin)\b|\bis missing\b|^why (does|do|is|are|did)\b|\bdoes (the|your) (code|function|loop) ever\b/i

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const LINE = new RegExp(`\\b(lines?) (\\d+|${NUMBERS.slice(1).join('|')})\\b`, 'gi')

// the numbers can differ from the ones in the editor, and the pet points at the line anyway
const hideNumber = (text, line) => text.replace(LINE, (all, word, n) => {
    const value = /^\d/.test(n) ? Number(n) : NUMBERS.indexOf(n.toLowerCase())
    if (value !== line || word.toLowerCase() !== 'line') {
        return all
    }
    return word[0] === 'L' ? 'This line' : 'this line'
})

// "another one" has to be a new question, not the same one with other words
const isRepeat = (text, old) => {
    const toWords = (value) => new Set(value.toLowerCase().match(/[a-z]{3,}/g) || [])
    const a = toWords(text)
    const b = toWords(old)
    const same = [...a].filter((word) => b.has(word)).length
    return same >= 4 && same / Math.min(a.size, b.size) > 0.65
}

const checkHint = ({ question, line }, { known, code, avoid = [] }) => {
    const allowed = new Set([...known, ...findUsed(code)])
    const last = code.split('\n').length
    const isLine = Number.isInteger(line) && line >= 1 && line <= last
    const clean = typeof question === 'string' ? question.trim().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u00a0\u202f]/g, ' ') : ''

    const text = isLine ? hideNumber(clean, line) : clean

    if (text === '') return { ok: false, reason: 'The question was empty.' }
    if (text.length > 200) return { ok: false, reason: 'It was too long. Use at most 25 words.' }
    if (!text.endsWith('?')) return { ok: false, reason: 'It was not a question.' }
    if (looksLikeCode(text)) return { ok: false, reason: 'It contained code. Use plain words only.' }

    if (GIVEAWAY.test(text)) return { ok: false, reason: 'It gave the fix away. Ask what happens on a small example.' }

    if (text.search(LINE) !== -1) return { ok: false, reason: 'It said a line number. Say "this line" or "the inner loop".' }
    if (avoid.some((ele) => isRepeat(text, ele))) return { ok: false, reason: 'It was almost the same as an earlier question.' }

    const bad = Object.keys(WORDS).find((id) => !allowed.has(id) && WORDS[id].test(text))
    if (bad) {
        const { name } = topics.find((ele) => ele.id === bad)
        return { ok: false, reason: `It mentioned "${name}", which this person has not learned.` }
    }

    return { ok: true, text, line: isLine ? line - 1 : -1 }
}

module.exports = { checkHint, findUsed }
