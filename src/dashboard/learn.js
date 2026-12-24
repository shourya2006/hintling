import { drawBox, makeButton, newSvg, small, CORAL, GREEN, QUIET, FRAME } from '../doodle/doodle.js'
import { drawPicture, drawTick } from './picture.js'

const make = (name, text = '', className = '') => {
    const ele = document.createElement(name)
    ele.textContent = text
    ele.className = className
    return ele
}

const makeRow = (...children) => {
    const row = make('div', '', 'row')
    row.append(...children)
    return row
}

export const createLearn = ({ onKnown, onOpen, onBack, onPractice }) => {
    const left = document.getElementById('lesson')
    const right = document.getElementById('quiz')

    // code inside a hand-drawn frame
    const makeCode = (code) => {
        const box = make('div', '', 'code-box')
        const svg = newSvg('sketch')
        box.append(make('pre', code), svg)
        new ResizeObserver(() => drawBox(svg, box.offsetWidth, box.offsetHeight, { seed: 6, radius: 16 })).observe(box)
        return box
    }

    const showEnd = (topic, count, isTest) => {
        const passed = count === topic.lesson.questions.length
        window.dash.say({
            mood: passed ? 'happy' : 'asking',
            text: passed ? `You know ${small(topic.name)} now!` : 'Not yet, and that is fine. Shall we go through it?'
        })

        if (!passed) {
            const again = isTest ? 'Teach me' : 'Go through it again'
            right.replaceChildren(
                make('h2', 'Not yet'),
                make('p', isTest ? 'Good that you checked. The lesson is short.' : 'Read the example once more, or watch the video, then try again.'),
                makeRow(makeButton(again, () => open(topic, false), { color: CORAL }), makeButton('Back to the map', onBack, { seed: 6 }))
            )
            return
        }

        onKnown(topic.id)
        const buttons = [makeButton('Back to the map', onBack, { seed: 6 })]
        if (topic.practice) {
            buttons.unshift(makeButton(`Practise: ${topic.practice.title}`, () => onPractice(topic.practice.id), { color: CORAL }))
        }
        right.replaceChildren(
            make('h2', `You know ${small(topic.name)}!`),
            make('p', 'I ticked it on your map. From now on, steps and solutions can use it.'),
            makeRow(...buttons)
        )
    }

    const askQuestions = (topic, isTest) => {
        const { questions } = topic.lesson
        let count = 0

        const ask = (i) => {
            if (i === questions.length) {
                return showEnd(topic, count, isTest)
            }
            const { code, options, answer, why } = questions[i]
            const reply = make('div', '', 'reply')
            reply.setAttribute('aria-live', 'polite')

            const choose = (picked, row) => {
                const ok = picked === answer
                count += ok ? 1 : 0
                row.querySelectorAll('button').forEach((ele) => {
                    ele.disabled = true
                    ele.classList.toggle('right', ele.dataset.value === answer)
                })
                const line = make('p', `${ok ? 'Yes!' : `It prints ${answer}.`} ${why}`)
                line.prepend(drawTick(ok))
                reply.replaceChildren(line, makeRow(makeButton(i + 1 === questions.length ? 'Finish' : 'Next', () => ask(i + 1), { color: CORAL })))
                reply.querySelector('button').focus()
            }

            const row = makeRow()
            options.forEach((val, j) => {
                const button = makeButton(val, () => choose(val, row), { color: FRAME, seed: j + 3 })
                button.dataset.value = val
                row.append(button)
            })
            const unsure = makeButton("I don't know yet", () => choose(null, row), { color: QUIET, seed: 9 })
            unsure.dataset.value = ''
            row.append(unsure)

            right.replaceChildren(make('p', `Question ${i + 1} of ${questions.length}`, 'quiet'), make('h2', 'What does this print?'), makeCode(code), row, reply)
        }
        ask(0)
    }

    const showLesson = (topic) => {
        const { idea, when, picture, code } = topic.lesson
        const children = [make('h1', topic.name)]

        const missing = topic.missing[0]
        if (missing) {
            const line = make('p', `This builds on ${small(missing.name)}, which you haven't ticked yet. `, 'first')
            line.append(makeRow(makeButton(`Start with ${small(missing.name)}`, () => onOpen(missing.id, false), { color: CORAL })))
            children.push(line)
        }
        children.push(make('p', idea), drawPicture(picture), make('p', when, 'quiet'))
        if (topic.video) {
            children.push(makeRow(makeButton('Watch a video', () => window.dash.openVideo(topic.id), { seed: 7 })))
        }
        left.replaceChildren(...children)
        right.replaceChildren(
            make('h2', 'A small example'),
            makeCode(code),
            makeRow(makeButton('I get it, ask me', () => askQuestions(topic, false), { color: GREEN }))
        )
        window.dash.say({ mood: 'watching', text: 'Take your time. Ask me when you are ready.' })
    }

    const showTest = (topic) => {
        left.replaceChildren(
            make('h1', `Do you know ${small(topic.name)}?`),
            make('p', 'Two quick questions. If you get both right, I will tick it for you.'),
            make('p', "Don't guess. Saying \"I don't know yet\" helps me help you.", 'quiet')
        )
        askQuestions(topic, true)
    }

    const open = (topic, isTest) => {
        left.scrollTop = 0
        right.scrollTop = 0
        if (isTest) {
            showTest(topic)
        } else {
            showLesson(topic)
        }
    }

    return { open }
}
