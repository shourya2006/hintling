// looks at the code in front: exactly, from the LeetCode page itself, when the browser extension
// is there. Everywhere else it reads a picture of the window
const { findApp } = require('../engine/editors')

const createEyes = (reader, page) => {
    const readPage = async () => {
        const seen = page.getSeen()
        if (!seen) {
            return null
        }
        const { app = '' } = await reader.ask('front')
        // the page can also be seen beside another app that is in front
        return seen.isFocused || findApp(app).kind === 'browser' ? { ...seen, app } : null
    }

    const look = async () => {
        const seen = await readPage()
        if (seen) {
            return seen
        }
        return await reader.isAllowed() ? reader.look() : { error: 'not-allowed' }
    }

    return { readPage, look }
}

module.exports = { createEyes }
