const LIMIT = 300

const toDay = (time) => {
    const date = new Date(time)
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

// adds what just happened to today's entry for that question, or starts a new one
const addEvent = (lst, { type, place, problem, text, from = 'written', goal = null, question = null }, now) => {
    const name = problem || `Something in ${place}`
    const isSame = (ele) => ele.name === name && ele.place === place && toDay(ele.startedAt) === toDay(now)
    const old = lst.find(isSame)
    const curr = old ? { ...old, hints: [...old.hints] } : { id: `${now}-${lst.length}`, name, place, startedAt: now, hints: [], solvedAt: null, answerAt: null }

    curr.updatedAt = now
    if (type === 'hint' && !curr.hints.some((ele) => ele.text === text)) {
        curr.hints.push({ text, from, goal, question, at: now })
    }
    if (type === 'solved' && curr.solvedAt === null) {
        curr.solvedAt = now
    }
    if (type === 'answer' && curr.answerAt === null) {
        curr.answerAt = now
    }

    const rest = lst.filter((ele) => ele !== old)
    return [curr, ...rest].slice(0, LIMIT)
}

// seeing the answer after solving it does not take the win away
const findOutcome = ({ hints, solvedAt, answerAt }) => {
    if (answerAt !== null && (solvedAt === null || answerAt < solvedAt)) {
        return 'answer'
    }
    if (solvedAt === null) {
        return 'open'
    }
    return hints.some((ele) => ele.at <= solvedAt) ? 'hints' : 'alone'
}

module.exports = { addEvent, findOutcome, toDay }
