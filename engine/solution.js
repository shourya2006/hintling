const { findTopic, isReady } = require('./roadmap')

// the fastest solution that only uses topics the person knows
const pickSolution = (problem, known) => {
    let ans = null
    let better = null

    problem.solutions.forEach((curr) => {
        if (curr.needs.every((id) => known.includes(id))) {
            ans = curr
            better = null
        } else if (!better) {
            better = curr
        }
    })

    // the first missing topic they are ready to learn
    const findMissing = () => {
        const visited = new Set()
        const dfs = (id) => {
            if (known.includes(id) || visited.has(id)) {
                return null
            }
            visited.add(id)
            const topic = findTopic(id)
            if (isReady(known, topic)) {
                return topic
            }
            for (let i = 0; i < topic.needs.length; i++) {
                const found = dfs(topic.needs[i])
                if (found) {
                    return found
                }
            }
            return null
        }

        for (let i = 0; i < better.needs.length; i++) {
            const found = dfs(better.needs[i])
            if (found) {
                return found
            }
        }
        return null
    }

    if (!better) {
        return { solution: ans, learn: null, time: null }
    }
    const topic = findMissing()
    return {
        solution: ans,
        learn: topic ? { id: topic.id, name: topic.name } : null,
        time: better.time
    }
}

module.exports = { pickSolution }
