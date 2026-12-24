// the pet grows and shrinks from its corner, by dragging its top left edge. 1 is the largest
const MIN = 0.4
const RIGHT = 10
const HALF = 130

export const createSize = ({ onChange, onDone }) => {
    let size = 1
    let from = null
    let moved = false

    const middle = () => ({ x: innerWidth - RIGHT - HALF * size, y: innerHeight - HALF * size })
    const toCorner = (e) => innerWidth - RIGHT - e.clientX + innerHeight - e.clientY

    const setSize = (value) => {
        size = Math.min(1, Math.max(MIN, value))
        document.documentElement.style.setProperty('--size', size)
        onChange(size)
    }

    // only the outer part of the fur, so nothing beside the pet is ever covered
    const isOnEdge = (e) => {
        const { x, y } = middle()
        const dist = Math.hypot(e.clientX - x, e.clientY - y) / size
        return e.clientX < x && e.clientY < y && dist > 84 && dist < 100
    }

    const start = (e) => {
        from = { size, dist: toCorner(e) }
        moved = false
    }

    const drag = (e) => {
        const dist = toCorner(e)
        if (Math.abs(dist - from.dist) > 4) {
            moved = true
        }
        if (moved) {
            setSize(from.size * dist / from.dist)
        }
    }

    // gives back false when it was only a click
    const stop = () => {
        from = null
        if (moved) {
            onDone(size)
        }
        return moved
    }

    return { setSize, isOnEdge, start, drag, stop, middle, getSize: () => size, isDragging: () => from !== null }
}
