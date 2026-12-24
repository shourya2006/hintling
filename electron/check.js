// developer check: PET_CHECK=/some/folder npm run app
// uses its own empty profile, saves pictures of the app's own windows, then quits
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')
const { openDashboard } = require('./dashboard')
const { cornerSpot, showMood } = require('./pet')
const { pointAt, hidePointer } = require('./pointer')
const { record, getHistory } = require('./history')

const wait = (ms) => new Promise((res) => setTimeout(res, ms))

const run = async (pet, reader) => {
    const folder = process.env.PET_CHECK
    fs.mkdirSync(folder, { recursive: true })
    const ans = {}

    const save = async (win, name) => {
        win.webContents.invalidate()
        await wait(120)
        const image = await win.webContents.capturePage()
        fs.writeFileSync(path.join(folder, `${name}.png`), image.toPNG())
    }
    // the check must not get in the way of whatever is on the screen
    app.on('browser-window-created', (event, win) => win.setOpacity(0))
    pet.setOpacity(0)

    const watch = (win, name) => {
        win.webContents.setBackgroundThrottling(false)
        win.webContents.on('console-message', (event) => console.log(`${name}:`, event.message))
    }
    const inPet = (code) => pet.webContents.executeJavaScript(code)
    const mouse = (type, x = 140, y = 390) => pet.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 })

    const checkPet = async () => {
        mouse('mouseMove')
        mouse('mouseDown')
        mouse('mouseUp')
        await wait(700)
        ans.clickAsks = await inPet(`document.querySelectorAll('#choices button').length`) === 2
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
            await inPet(`touch.onMove({ movementX: ${i % 16 < 8 ? 18 : -18}, movementY: 2, clientX: ${100 + i * 2}, clientY: 270 })`)
            await wait(22)
        }
        ans.strokingMakesItHappy = await inPet(`character.mood === 'happy'`)
        await save(pet, 'pet-stroke')
        // hovering repeats the last message with its buttons, and leaving hides it
        const bubble = () => inPet(`document.getElementById('bubble').classList.contains('open') ? document.querySelector('#bubble p').textContent + '|' + document.querySelectorAll('#choices button').length : 'closed'`)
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
        // the longest hint still fits, with both buttons
        showMood('asking', 'With a list of 4 and 2, what is in the total after the first turn? '.repeat(3).slice(0, 199), [['Simpler', 'close'], ['Another one', 'close']])
        await wait(400)
        ans.longHintFits = await inPet(`document.getElementById('bubble').getBoundingClientRect().top >= 0`)
        ans.buttonsInOneRow = await inPet(`(([a, b]) => a.getBoundingClientRect().top === b.getBoundingClientRect().top)(document.querySelectorAll('#choices button'))`)
        await save(pet, 'pet-hint')
        ans.inCorner = JSON.stringify(pet.getPosition()) === JSON.stringify(Object.values(cornerSpot()))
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
        await js('practice.giveHint()')
        await js('practice.showSolution()')
        await save(dash, 'practice-solution')

        const start = Date.now()
        ans.endless = await tryCode('def has_pair(nums, target):\n    while True:\n        pass')
        ans.stoppedAfter = Date.now() - start
        ans.afterRestart = await tryCode(slow)
        // after every test passes: the offer, then the first step, which must not send anything unasked
        const said = () => inPet(`document.querySelector('#bubble p').textContent + '|' + [...document.querySelectorAll('#choices button')].map((ele) => ele.textContent).join(',')`)
        ans.offer = await said()
        await save(pet, 'pet-faster')
        await inPet(`document.querySelector('#choices button').click()`)
        await wait(900)
        ans.firstStep = await said()
        await inPet(`window.pet.choose('enough')`)
        await js(`location.hash; document.querySelector('[data-view="map"]').click()`)
        openDashboard('learn/hashing')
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
        record({ ...two, type: 'hint', text: 'Say i and j are both 0. Which two numbers does your code look at?' })
        record({ ...two, type: 'hint', text: 'If the outer loop picks index zero, what value does the inner loop start checking from?', from: 'ai' })
        await wait(5)
        record({ ...two, type: 'solved' })
        record({ place: 'Practice', problem: 'Fewest coins', type: 'answer' })
        record({ place: 'LeetCode', problem: 'Valid Parentheses', type: 'solved' })
        record({ place: 'LeetCode', problem: 'Coin Change', type: 'hint', text: 'Suppose the last coin you use is 3. What smaller amount is left to make?' })

        await js(`document.querySelector('[data-view="history"]').click()`)
        await wait(400)
        await js(`document.documentElement.dataset.theme = 'light'`)
        await save(dash, 'history-light')
        await js(`document.documentElement.dataset.theme = 'dark'`)
        await save(dash, 'history-dark')
        await js(`[...document.querySelectorAll('.entry button')].find((ele) => ele.textContent.trim() === 'I solved it').click()`)
        await wait(300)
        ans.markedSolved = getHistory().find((ele) => ele.name === 'Coin Change').outcome
        ans.keepsNoCode = !fs.readFileSync(path.join(folder, 'history.json'), 'utf-8').includes('range(')
    }

    // the cursor and the underline must not touch any line of code
    const checkPointer = async (dash, js) => {
        const win = BrowserWindow.getAllWindows().find((ele) => ele.webContents.getURL().includes('/pointer/'))
        await save(win, 'pointer')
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

    // two written hints, one about the slow line, then the AI, but only after a yes
    const checkAi = async (js) => {
        const bubble = () => inPet(`document.querySelector('#bubble p').textContent`)
        for (let i = 0; i < 4; i++) {
            await js('practice.giveHint()')
            await wait(150)
        }
        ans.asksFirst = (await bubble()).includes('Is that okay?')
        await save(pet, 'pet-consent')
        await inPet(`document.querySelectorAll('#choices button')[0].click()`)
        await wait(1200)
        ans.aiHint = await bubble()
        ans.aiLine = await js(`document.querySelector('.cm-line.marked')?.textContent.trim()`)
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
    await checkClosing()
    console.log(JSON.stringify(ans, null, 1))
    app.quit()
}

module.exports = { run }
