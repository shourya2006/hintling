// carries what page.js saw to the extension, because the page itself is not allowed to
const listen = ({ source, data }) => {
    if (source !== window || !data || data.from !== 'hintling-page') {
        return
    }
    // after an update of the extension, the page has to be loaded again
    if (!chrome.runtime || !chrome.runtime.id) {
        window.removeEventListener('message', listen)
        return
    }
    chrome.runtime.sendMessage(data.data).catch(() => {})
}

window.addEventListener('message', listen)
