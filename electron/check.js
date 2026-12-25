// developer check: PET_CHECK=/some/folder npm run app
// uses its own empty profile, saves pictures of the app's own windows, then quits
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')
const { openDashboard } = require('./dashboard')
const { cornerSpot, showMood, showCard } = require('./pet')
const { pointAt, hidePointer } = require('./pointer')
const { record, getHistory } = require('./history')
const { readData, save: saveProfile } = require('./profile')
const { createWatcher } = require('./watcher')
const { createLook, ACTIONS } = require('./look')
const { copyExtension } = require('./connect')

const wait = (ms) => new Promise((res) => setTimeout(res, ms))

const run = async (pet, reader) => {
    const folder = process.env.PET_CHECK
    fs.mkdirSync(folder, { recursive: true })
    const ans = {}
    // stop at the first problem instead of waiting for nothing
    process.on('unhandledRejection', (err) => {
        console.log('stopped:', err.stack, JSON.stringify(ans, null, 1))
        app.exit(1)
    })

    const save = async (win, name) => {
        win.webContents.invalidate()
        await wait(120)
        const image = await win.webContents.capturePage()
        fs.writeFileSync(path.join(folder, `${name}.png`), image.toPNG())
    }
    // the check must not get in the way of whatever is on the screen
    // the person may be working at the same time, so these windows are not seen and never catch a click
    const hide = (win) => {
        win.setOpacity(0)
        win.setIgnoreMouseEvents(true)
        win.setFocusable(false)
    }
    app.on('browser-window-created', (event, win) => hide(win))
    hide(pet)

    const watch = (win, name) => {
        win.webContents.setBackgroundThrottling(false)
        win.webContents.on('console-message', (event) => console.log(`${name}:`, event.message))
    }
    const inPet = (code) => pet.webContents.executeJavaScript(code)
    // the middle of the pet, when it is as big as it gets
    const [MX, MY] = [pet.getSize()[0] - 140, pet.getSize()[1] - 130]
    const mouse = (type, x = MX, y = MY) => pet.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 })

    const checkPet = async () => {
        ans.inCorner = JSON.stringify(pet.getPosition()) === JSON.stringify(Object.values(cornerSpot()))
        // away from the real cursor, which would mix with the one used here
        pet.setPosition(-4000, 100)
        mouse('mouseMove')
        mouse('mouseDown')
        mouse('mouseUp')
        await wait(700)
        ans.clickAsks = await inPet(`document.querySelectorAll('#choices button').length`) === 2
        ans.canAsk = await inPet(`!document.getElementById('ask').hidden`)
        await save(pet, 'pet-choices')
        mouse('mouseDown')
        mouse('mouseUp')
        await wait(500)

        mouse('mouseDown')
        await wait(450)
        ans.squash = await inPet('Number(character.squash.toFixed(2))')
        await save(pet, 'pet-squash')
        mouse('mouseUp')
        await wait(600)

        mouse('mouseDown')
        mouse('mouseUp')
        await wait(60)
        mouse('mouseDown')
        mouse('mouseUp')
        await wait(250)
        ans.doubleClickSpins = await inPet('character.root.rotation.y > 0.5')
        await save(pet, 'pet-spin')

        for (let i = 0; i < 40; i++) {
            await inPet(`touch.onMove({ movementX: ${i % 16 < 8 ? 18 : -18}, movementY: 2, clientX: ${MX - 40 + i * 2}, clientY: ${MY - 120} })`)
            await wait(22)
        }
        ans.strokingMakesItHappy = await inPet(`character.mood === 'happy'`)
        await save(pet, 'pet-stroke')
        // hovering repeats the last message with its buttons, and leaving hides it
        const bubble = () => inPet(`document.getElementById('bubble').classList.contains('open') ? document.querySelector('#bubble .text').textContent + '|' + document.querySelectorAll('#choices button').length : 'closed'`)
        showMood('asking', 'Want a little nudge?', [['Yes, help me', 'close'], ['Not now', 'close']])
        await wait(200)
        await inPet(`document.querySelector('#bubble').classList.remove('open')`)
        mouse('mouseMove', 5, 5)
        await wait(600)
        const away = await bubble()
        mouse('mouseMove')
        await wait(600)
        ans.hover = [away, await bubble()]
        mouse('mouseMove', 5, 5)
        await wait(700)
        ans.hover.push(await bubble())
        // leaving too fast: no mouse event, only the cursor's place, sent again and again
        mouse('mouseMove')
        await wait(600)
        ans.hover.push(await bubble())
        for (let i = 0; i < 25; i++) {
            pet.webContents.send('pet:cursor', { dx: -900, dy: -400 })
            await wait(33)
        }
        ans.hover.push(await bubble())
        mouse('mouseMove')
        await wait(600)
        ans.hover.push(await bubble())
        await save(pet, 'pet-hover')
        mouse('mouseMove', 5, 5)
        // the biggest card still fits, also with the biggest pet
        const long = 'With a list of 4 and 2, the total is 4 after the first turn. '
        const step = { title: 'Step 3 of 5: Work out the partner', canAsk: true }
        const isInside = () => inPet(`document.getElementById('bubble').getBoundingClientRect().top >= 0`)
        showCard({ ...step, text: long.repeat(3), buttons: [['I did it', 'close'], ["I'm stuck", 'close']] })
        await wait(400)
        ans.cardsFit = [await isInside()]
        await save(pet, 'pet-step')
        showCard({ ...step, text: 'This part can look like this:', code: '\n        while j < len(s) and s[j] not in s[i:j]:\n            j += 1\n        maxi = max(maxi, j - i)\n        # one\n        # two', note: long.repeat(2), buttons: [['I did it', 'close'], ['Show the code', 'close'], ['Go on anyway', 'close']] })
        await wait(400)
        ans.cardsFit.push(await isInside())
        await save(pet, 'pet-code')
        // every part of the buttons and the box takes a click, also when the pet is close to them
        ans.clickable = await inPet(`[...document.querySelectorAll('#choices button, #ask input')].map((ele) => {
            const { left, top, right, bottom } = ele.getBoundingClientRect()
            let missed = 0
            for (let x = left + 1; x < right; x += 4) for (let y = top + 1; y < bottom; y += 4) missed += ele.contains(document.elementFromPoint(x, y)) ? 0 : 1
            return missed
        }).join(' ')`)
        // a question goes out once, and the box is empty again
        const { ipcMain } = require('electron')
        const asked = []
        const listen = (event, text) => asked.push(text)
        ipcMain.on('pet:ask', listen)
        await inPet(`(() => { const box = document.querySelector('#ask input'); box.value = ' why a set? '; box.form.requestSubmit() })()`)
        await wait(400)
        ipcMain.off('pet:ask', listen)
        ans.asked = [...asked, await inPet(`document.querySelector('#ask input').value`)]
        await wait(600)
        // dragging the handle makes it smaller, it stays in its corner, and it never gets bigger than now
        const look = () => inPet(`(({ right, bottom, width }) => [Math.round(width), innerWidth - Math.round(right), innerHeight - Math.round(bottom)].join(' '))(document.getElementById('pet').getBoundingClientRect())`)
        const pull = async (from, to) => {
            mouse('mouseMove', from[0], from[1])
            mouse('mouseDown', from[0], from[1])
            for (let i = 1; i <= 8; i++) {
                mouse('mouseMove', Math.round(from[0] + (to[0] - from[0]) * i / 8), Math.round(from[1] + (to[1] - from[1]) * i / 8))
                await wait(20)
            }
            mouse('mouseUp', to[0], to[1])
            await wait(250)
        }
        ans.sizes = [await look()]
        await pull([MX - 67, MY - 67], [MX + 31, MY + 31])
        ans.sizes.push(await look(), readData().size)
        showCard({ ...step, text: 'This loop puts each number into target, so the target you were given is lost.', buttons: [['I did it', 'close'], ["I'm stuck", 'close']] })
        await wait(400)
        await save(pet, 'pet-small')
        await pull([MX + 31, MY + 31], [MX - 130, MY - 190])
        ans.sizes.push(await look(), readData().size)
        ans.nothingDrawnBeside = await inPet(`document.getElementById('grip') === null`)
    }

    const checkDashboard = async () => {
        const dash = openDashboard('map', true)
        watch(dash, 'dashboard')
        const js = (code) => dash.webContents.executeJavaScript(code)
        await wait(1300)
        await save(dash, 'map-empty')
        await js(`(async () => { for (const id of ['strings', 'sorting', 'recursion']) { document.querySelector('[data-id="' + id + '"] .tick-area').dispatchEvent(new MouseEvent('click')); await new Promise((res) => setTimeout(res, 120)) } })()`)
        await save(dash, 'map-some')
        await checkLearn(dash, js)

        await js(`document.querySelector('[data-view="practice"]').click()`)
        await wait(200)
        const tryCode = async (code) => {
            await js(`practice.editor.setCode(${JSON.stringify(code)}); practice.run()`)
            return js(`document.getElementById('results').innerText`)
        }
        const slow = 'def has_pair(nums, target):\n    for i in range(len(nums)):\n        for j in range(i + 1, len(nums)):\n            if nums[i] + nums[j] == target:\n                return True\n\n    return False'

        ans.error = await tryCode(slow.replace('nums[j]', 'nmus[j]'))
        await wait(2000)
        await save(dash, 'practice-error')
        await checkPointer(dash, js)

        // the underline must go away as soon as the code changes
        const pointer = BrowserWindow.getAllWindows().find((ele) => ele.webContents.getURL().includes('/pointer/'))
        ans.pointerShown = pointer.isVisible()
        await js(`document.querySelector('.cm-content').focus()`)
        await dash.webContents.insertText('x')
        await wait(500)
        ans.pointerGoneAfterTyping = !pointer.isVisible()

        // the same pages in dark mode, and the choice has to be remembered
        await js(`document.getElementById('theme').click()`)
        await wait(150)
        const theme = await js('document.documentElement.dataset.theme')
        ans.themeSaved = (await js('window.dash.getState()')).theme === theme
        await js(`document.documentElement.dataset.theme = 'dark'`)
        await save(dash, 'dark-practice')
        await js(`document.querySelector('[data-view="map"]').click()`)
        await save(dash, 'dark-map')
        await js(`openLesson('window', false)`)
        await wait(200)
        await save(dash, 'dark-learn')
        await js(`document.querySelector('[data-view="practice"]').click()`)

        ans.wrong = await tryCode('def has_pair(nums, target):\n    return False')
        ans.right = await tryCode(slow)
        if (process.env.TUTOR_URL) {
            await checkAi(js)
        }
        await js('practice.open(0)')
        await checkSteps(js)
        await js('practice.showSolution()')
        await save(dash, 'practice-solution')

        const start = Date.now()
        ans.endless = await tryCode('def has_pair(nums, target):\n    while True:\n        pass')
        ans.stoppedAfter = Date.now() - start
        ans.afterRestart = await tryCode(slow)
        // after every test passes: the offer, then the first step, which must not send anything unasked
        const said = () => inPet(`['h2', '.text', 'pre'].map((name) => document.querySelector('#bubble ' + name).textContent).filter((text) => text !== '').join(' / ') + '|' + [...document.querySelectorAll('#choices button')].map((ele) => ele.textContent).join(',')`)
        ans.offer = await said()
        await save(pet, 'pet-faster')
        await inPet(`document.querySelector('#choices button').click()`)
        await wait(900)
        ans.firstStep = await said()
        await inPet(`window.pet.choose('enough')`)
        await js(`location.hash; document.querySelector('[data-view="map"]').click()`)
        dash.webContents.send('dash:view', 'learn/hashing')
        await wait(500)
        ans.opensLesson = await js(`!document.getElementById('learn-view').hidden && document.querySelector('#lesson').innerText.split('\\n')[0]`)
        await checkHistory(dash, js)
    }

    // someone who does not know a topic, and someone who is not sure
    const checkLearn = async (dash, js) => {
        const press = async (text) => {
            const found = await js(`(() => { const ele = [...document.querySelectorAll('main:not([hidden]) button')].find((val) => val.textContent.trim() === ${JSON.stringify(text)}); if (ele) ele.click(); return Boolean(ele) })()`)
            if (!found) {
                throw new Error(`no button "${text}"`)
            }
            await wait(120)
        }
        const known = async () => (await js('window.dash.getState()')).known

        await js(`document.querySelector('[data-id="hashing"]').dispatchEvent(new MouseEvent('click'))`)
        await save(dash, 'map-chosen')
        await press("I don't, teach me")
        await save(dash, 'learn-lesson')
        await press('I get it, ask me')
        await press('3')
        await save(dash, 'learn-question')
        await press('Next')
        await press('2')
        await press('Finish')
        await save(dash, 'learn-end')
        ans.lessonTicksIt = (await known()).includes('hashing')

        await js(`openLesson('window', true)`)
        await wait(200)
        await press("I don't know yet")
        await press('Next')
        await press('2')
        await press('Finish')
        ans.failedTestStaysUnticked = !(await known()).includes('window')
        await press('Teach me')
        await save(dash, 'learn-missing')
        ans.offersMissingTopic = await js(`document.querySelector('.first').innerText.includes('Start with two pointers')`)
        await js(`(async () => { await window.dash.setKnown('hashing', false) })()`)

        // every lesson has to fit without being cut off
        ans.tooWide = await js(`(async () => { const lst = []; const { topics } = await window.dash.getState(); for (const ele of topics) { await openLesson(ele.id, false); await new Promise((res) => setTimeout(res, 25)); const pre = document.querySelector('#quiz pre'); if (pre.scrollWidth > pre.clientWidth + 1) lst.push(ele.id) } return lst })()`)
        await js(`openLesson('trees', false)`)
        await wait(150)
        await save(dash, 'learn-tree')
        await press('← Map')
    }

    // what really happened in this check, plus a few made-up questions
    const checkHistory = async (dash, js) => {
        const [first] = getHistory()
        ans.historyFromPractice = `${first.name}: ${first.outcome}, ${first.hints.length} hints`
        const two = { place: 'LeetCode', problem: 'Two Sum' }
        record({ ...two, type: 'hint', text: 'Both loops start at the same place, so a number is paired with itself. Where could the inner loop start?' })
        record({ ...two, type: 'hint', text: 'For 2 you need a 7. Start the inner loop one place after the outer one, so you never meet the same number.', from: 'ai' })
        await wait(5)
        record({ ...two, type: 'solved' })
        record({ place: 'Practice', problem: 'Fewest coins', type: 'answer' })
        record({ place: 'LeetCode', problem: 'Valid Parentheses', type: 'solved' })
        record({ place: 'LeetCode', problem: 'Coin Change', type: 'hint', text: 'If the amount is 11 and your last coin is 5, the rest is the best way to make 6. How do you find the best last coin?' })

        await js(`document.querySelector('[data-view="history"]').click()`)
        await wait(400)
        await js(`document.documentElement.dataset.theme = 'light'`)
        await save(dash, 'history-light')
        await js(`document.documentElement.dataset.theme = 'dark'`)
        await save(dash, 'history-dark')
        await js(`[...document.querySelectorAll('.entry button')].find((ele) => ele.textContent.trim() === 'I solved it').click()`)
        await wait(300)
        ans.markedSolved = getHistory().find((ele) => ele.name === 'Coin Change').outcome
        ans.keepsNoCode = !fs.readFileSync(path.join(folder, 'history.json'), 'utf-8').includes('def has_pair')
    }

    // the cursor and the underline must not touch any line of code
    const checkPointer = async (dash, js) => {
        const win = BrowserWindow.getAllWindows().find((ele) => ele.webContents.getURL().includes('/pointer/'))
        await save(win, 'pointer')
        ans.pointerColor = await win.webContents.executeJavaScript(`getComputedStyle(document.querySelector('#cursor path')).fill + ' ' + document.querySelectorAll('#mark path').length`)
        const toScreen = (from, box) => ({ ...box, x: box.x + from.x, y: box.y + from.y })
        const size = `((ele) => { const { x, y, width, height } = ele.getBoundingClientRect(); return { x, y, w: width, h: height } })`

        const lines = await js(`[...document.querySelectorAll('.cm-line')].filter((ele) => ele.textContent.trim()).map((ele) => {
            const range = document.createRange(); range.selectNodeContents(ele)
            const { x, y, width, height } = range.getBoundingClientRect(); return { x, y, w: width, h: height } })`)
        const code = lines.map((box) => toScreen(dash.getContentBounds(), box))
        const drawn = await win.webContents.executeJavaScript(`['mark', 'cursor'].map((id) => ${size}(document.getElementById(id)))`)
        const [mark, cursor] = drawn.map((box) => toScreen(win.getContentBounds(), box))

        const touches = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y + 2 < b.y + b.h && b.y + 2 < a.y + a.h
        const line = code[3]
        ans.pointer = {
            belowText: Math.round((mark.y - line.y - line.h) * 10) / 10,
            markHeight: Math.round(mark.h * 10) / 10,
            gapToNextLine: Math.round((code[4].y - mark.y - mark.h) * 10) / 10,
            markTouchesCode: code.some((box) => touches(mark, box)),
            cursorTouchesCode: code.some((box) => touches(cursor, box))
        }
        return win
    }

    // the whole way through one problem: do a step, get stuck, see the code, and finish
    const checkSteps = async (js) => {
        const said = () => inPet(`document.querySelector('#bubble h2').textContent + '|' + document.querySelector('#bubble .text').textContent + '|' + document.querySelector('#bubble pre').textContent + '|' + [...document.querySelectorAll('#choices button')].map((ele) => ele.textContent).join(',')`)
        const press = async (i) => {
            await inPet(`document.querySelectorAll('#choices button')[${i}].click()`)
            await wait(350)
            return said()
        }
        const start = 'def has_pair(nums, target):\n    '
        await js(`practice.editor.setCode(${JSON.stringify(start)}); practice.sendSeen('guide')`)
        await wait(400)
        ans.steps = [await said()]
        ans.steps.push(await press(1), await press(1), await press(0))
        await js(`practice.editor.setCode(${JSON.stringify(`${start}for i in range(len(nums)):`)})`)
        ans.steps.push(await press(0))
        await save(BrowserWindow.getAllWindows().find((ele) => ele.webContents.getURL().includes('/dashboard/')), 'practice-steps')
    }

    // a question of theirs, but only after a yes
    const checkAi = async (js) => {
        const bubble = () => inPet(`document.querySelector('#bubble .text').textContent`)
        await js(`practice.sendSeen('ask', 'What does range do?')`)
        await wait(600)
        ans.asksFirst = (await bubble()).includes('Is that okay?')
        await save(pet, 'pet-consent')
        await inPet(`document.querySelectorAll('#choices button')[0].click()`)
        await wait(1200)
        ans.aiAnswer = await bubble()

        // a question without written steps: plan, a wrong try, a right one, and a question in between
        const cards = []
        const show = ({ title = '', text, code = '', line, buttons = [] }) => cards.push([title, text, code.trim(), line, buttons.map(([label]) => label).join(',')].join(' | '))
        const start = 'class Solution:\n    def biggest(self, nums):\n        best = 0\n'
        const seen = { place: 'LeetCode', site: 'LeetCode', kind: 'browser', app: 'x', problem: 'Biggest Number', language: 'Python', code: start, result: null, focus: 2 }
        await ACTIONS.guide(seen, show)
        const tried = { ...seen, code: `${start}        for num in nums:\n            wrong = num` }
        await ACTIONS.check(tried, show)
        await ACTIONS.ask(tried, show, 'Why a loop?')
        await ACTIONS.check({ ...seen, code: `${start}        for num in nums:\n            right = num` }, show)
        ans.aiCards = cards
    }

    // an app it does not know: nothing is read as homework before a yes
    const checkUnknownApp = async () => {
        const seen = { place: 'another app', site: null, kind: 'other', app: 'com.some.app', problem: null, language: 'JavaScript', code: 'const a = 1', result: null, focus: null, spots: [] }
        const cards = []
        const look = createLook({}, { look: async () => seen }, { showOn: () => (card) => cards.push(card.title) })
        await look('guide')
        await wait(150)
        ans.unknownApp = [await inPet(`document.querySelector('#bubble .text').textContent`), cards.length]
        await inPet(`document.querySelectorAll('#choices button')[1].click()`)
        ans.unknownApp.push(cards.length)
    }

    // made-up windows: another app, a coding site, macOS not answering, and the site again
    const checkWatching = async () => {
        const code = 'class Solution:\n    def twoSum(self, nums, target):\n        '
        const page = { app: 'com.google.Chrome', title: 'Two Sum - LeetCode' }
        const seen = { place: 'LeetCode', site: 'LeetCode', kind: 'browser', problem: 'Two Sum', language: 'Python', code, result: null, focus: 2, contest: false, spots: [] }
        let front = { app: 'com.apple.finder', title: 'Desktop' }
        let isStuck = false
        const eyes = { readPage: async () => fromPage, look: async () => fromPage }
        let fromPage = null
        const fake = {
            ask: async (command) => (isStuck ? { error: 'stuck' } : { allowed: true, changed: false, ...(command === 'title' ? front : {}) }),
            look: async () => (isStuck ? { error: 'stuck' } : { ...seen, title: front.title })
        }
        const states = []
        saveProfile({ watch: true })
        const watcher = createWatcher(fake, eyes, { showOn: () => () => {}, check: () => {} }, {
            every: 60, isTyping: () => false, onState: ({ isActive, why }) => states.push(`${isActive ? 'on' : 'off'}: ${why}`)
        })
        await wait(250)
        front = page
        await wait(400)
        ans.watchHello = await inPet(`document.querySelector('#bubble .text').textContent`)
        isStuck = true
        await wait(300)
        isStuck = false
        await wait(300)
        // a page whose name does not say LeetCode, until they asked for help on it once
        front = { ...page, title: 'Problem 1' }
        await wait(200)
        watcher.onSeen({ ...seen, title: 'Problem 1' })
        await wait(200)
        // with the extension it does not matter what the window is called
        front = { app: 'company.thebrowser.dia', title: 'Something' }
        await wait(200)
        fromPage = { ...seen, isExact: true, title: 'Two Sum - LeetCode' }
        await wait(200)
        fromPage = null
        await wait(200)
        watcher.stop()
        ans.watching = states
        ans.extensionFiles = fs.readdirSync(copyExtension(path.join(folder, 'extension'))).join(' ')
        ans.diary = fs.existsSync(path.join(folder, 'watch.log'))
    }

    // closed windows must never crash the app
    const checkClosing = async () => {
        BrowserWindow.getAllWindows().forEach((win) => win.destroy())
        hidePointer()
        showMood('happy', 'still here')
        await pointAt({ x: 300, y: 300, w: 100, h: 20 })
        await wait(200)
        ans.survivesClosing = true
    }

    watch(pet, 'pet')
    await wait(1500)
    await checkPet()
    ans.reader = (await reader.ask('allowed')).error || 'works'
    await checkDashboard()
    ans.memoryMB = Math.round(app.getAppMetrics().reduce((sum, ele) => sum + ele.memory.workingSetSize / 1024, 0))
    await checkUnknownApp()
    await checkWatching()
    await checkClosing()
    console.log(JSON.stringify(ans, null, 1))
    app.quit()
}

module.exports = { run }
