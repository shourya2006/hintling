// gives it to Hintling on this Mac, and to nobody else. When the app is closed, nothing happens
const APP = 'http://127.0.0.1:47811/page'

chrome.runtime.onMessage.addListener((data, { tab }) => {
    if (!tab) {
        return
    }
    fetch(APP, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...data, tab: tab.id })
    }).catch(() => {})
})
