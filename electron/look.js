const { showMood } = require('./pet')
const { pointAt } = require('./pointer')
const { helpWith, HINT_BUTTONS } = require('./helper')

const createLook = (reader) => {
    let looking = false

    return async () => {
        if (looking) {
            return
        }
        looking = true
        showMood('reading', 'Let me look...')

        try {
            const allowed = await reader.isAllowed()
            if (!allowed) {
                showMood('worried', 'I need Screen Recording permission to see your editor. Turn it on for me, then open me again.')
                await reader.askPermission()
                return
            }

            const seen = await reader.look()
            if (seen.error) {
                showMood('worried', "I couldn't read that window. Click on your editor and try again.")
                return
            }
            if (seen.contest) {
                showMood('asleep', "This is a live contest, so I'm staying quiet.")
                return
            }

            await helpWith(seen, ({ text, line }) => {
                showMood('asking', text, HINT_BUTTONS)
                if (line !== -1 && seen.spots[line]) {
                    pointAt(seen.spots[line])
                }
            })
        } finally {
            looking = false
        }
    }
}

module.exports = { createLook }
