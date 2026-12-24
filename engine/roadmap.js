const { topics } = require('./topics')

const findTopic = (id) => topics.find((ele) => ele.id === id)

const setKnown = (known, id, state) => {
    const visited = new Set(known)

    const add = (curr) => {
        visited.add(curr)
        findTopic(curr).needs.forEach((val) => add(val))
    }

    const remove = (curr) => {
        visited.delete(curr)
        topics.forEach((ele) => {
            if (ele.needs.includes(curr) && visited.has(ele.id)) {
                remove(ele.id)
            }
        })
    }

    if (state) {
        add(id)
    } else {
        remove(id)
    }
    return topics.map((ele) => ele.id).filter((ele) => visited.has(ele))
}

const isReady = (known, topic) => topic.needs.every((id) => known.includes(id))

// the ready topic that opens up the most new ones
const nextTopic = (known) => {
    let ans = null
    let maxi = -1

    topics.forEach((curr) => {
        if (known.includes(curr.id) || !isReady(known, curr)) {
            return
        }

        let count = 0
        const leadsTo = []
        topics.forEach((ele) => {
            if (known.includes(ele.id)) {
                return
            }
            if (ele.needs.includes(curr.id)) {
                count += 2
                leadsTo.push(ele.name)
            } else if (ele.helps.includes(curr.id)) {
                count += 1
                leadsTo.push(ele.name)
            }
        })

        if (count > maxi) {
            maxi = count
            ans = { ...curr, leadsTo: leadsTo.slice(0, 2) }
        }
    })
    return ans
}

module.exports = { setKnown, isReady, nextTopic, findTopic }
