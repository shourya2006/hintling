// runs inside the LeetCode page, because only there the editor can be asked for its code.
// It only looks: nothing on the page is changed, and nothing is sent anywhere from here
(() => {
    const EVERY = 500
    const ALIVE = 2000

    let mouse = null
    let last = ''
    let sentAt = 0

    // where the page is on the screen can only be learned from the mouse
    window.addEventListener('mousemove', ({ clientX, clientY, screenX, screenY }) => {
        mouse = { x: clientX, y: clientY, screenX, screenY, windowX: window.screenX, windowY: window.screenY }
    }, { capture: true, passive: true })

    const getText = (name) => [...document.querySelectorAll(`[data-e2e-locator="${name}"]`)]
        .map((ele) => ele.textContent.trim().slice(0, 80))
        .join(' ')

    // the page has small hidden editors too, for the test cases and for old answers
    const findEditor = () => {
        const { monaco } = window
        const all = monaco && monaco.editor && monaco.editor.getEditors ? monaco.editor.getEditors() : []
        const area = (editor) => {
            const { width, height } = editor.getDomNode().getBoundingClientRect()
            return width * height
        }
        return all
            .filter((ele) => ele.getModel() && ele.getDomNode() && !ele.getOption(monaco.editor.EditorOption.readOnly))
            .filter((ele) => ele.getModel().getLanguageId() !== 'plaintext' && area(ele) > 5000)
            .sort((a, b) => area(b) - area(a))[0] || null
    }

    // the place of every line that can be seen now, as [x, y, width, height]
    const findSpots = (editor) => {
        const model = editor.getModel()
        const box = editor.getDomNode().getBoundingClientRect()
        const spots = Array(model.getLineCount()).fill(null)
        editor.getVisibleRanges().forEach(({ startLineNumber, endLineNumber }) => {
            for (let n = startLineNumber; n <= endLineNumber; n++) {
                const first = model.getLineFirstNonWhitespaceColumn(n)
                const start = first && editor.getScrolledVisiblePosition({ lineNumber: n, column: first })
                const end = first && editor.getScrolledVisiblePosition({ lineNumber: n, column: model.getLineMaxColumn(n) })
                if (!start || !end || start.top < 0 || start.top + start.height > box.height) {
                    continue
                }
                // a long line can go on below, and then only its first part is marked
                const right = end.top === start.top ? end.left : box.width - 20
                spots[n - 1] = [box.left + start.left, box.top + start.top, Math.max(right - start.left, 8), start.height].map(Math.round)
            }
        })
        return spots
    }

    const look = () => {
        const isContest = /^\/contest\//.test(location.pathname)
        const found = location.pathname.match(/^\/problems\/([\w-]+)/)
        // in a contest it only says that there is one, and never sends the code
        if (isContest || !found) {
            return { isContest, slug: null }
        }
        const editor = findEditor()
        const base = { isContest, slug: found[1], title: document.title.slice(0, 160) }
        if (!editor) {
            return base
        }
        const model = editor.getModel()
        const place = editor.getPosition()
        return {
            ...base,
            code: model.getLinesContent().join('\n').slice(0, 20000),
            language: model.getLanguageId(),
            line: place ? place.lineNumber - 1 : null,
            ran: getText('console-result'),
            submitted: getText('submission-result'),
            spots: findSpots(editor),
            mouse,
            window: { x: window.screenX, y: window.screenY, ratio: window.devicePixelRatio }
        }
    }

    const send = (data) => window.postMessage({ from: 'hintling-page', data }, location.origin)

    setInterval(() => {
        const isVisible = document.visibilityState === 'visible'
        let data = { isVisible }
        try {
            data = isVisible ? { ...look(), isVisible, isFocused: document.hasFocus() } : data
        } catch (err) {
            // the editor is still loading or was just closed
        }
        const text = JSON.stringify(data)
        const now = Date.now()
        // on every change, and now and then to say that it is still here
        if (text !== last || (isVisible && now - sentAt > ALIVE)) {
            last = text
            sentAt = now
            send(data)
        }
    }, EVERY)
})()
