const URL = () => process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com/v1beta/interactions'
// the quicker one first
const MODELS = [['gemini-3.6-flash', 'minimal'], ['gemini-3.8-flash', 'low']]
const LIMIT = 24000
const PAUSE = 900
const HELP_AFTER = 6000

const wait = (ms) => new Promise((res) => setTimeout(res, ms))

const readText = ({ output_text: text, steps = [] }) => {
    if (typeof text === 'string') {
        return text
    }
    return steps
        .filter((step) => step.type === 'model_output')
        .flatMap((step) => step.content || [])
        .filter((ele) => ele.type === 'text')
        .map((ele) => ele.text)
        .join('')
}

const callModel = async ([model, level], { system, input, schema }) => {
    const body = {
        model,
        system_instruction: system,
        input,
        generation_config: { max_output_tokens: 2000, thinking_level: level }
    }
    if (schema) {
        body.response_format = { type: 'text', mime_type: 'application/json', schema }
    }

    let res = null
    try {
        res = await fetch(URL(), {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(LIMIT)
        })
    } catch (err) {
        return { error: err.name === 'TimeoutError' ? 'slow' : 'offline' }
    }

    if (res.status === 401 || res.status === 403) return { error: 'bad-key' }
    if (res.status === 429) return { error: 'limit' }
    if (res.status === 503) return { error: 'busy' }
    if (!res.ok) return { error: `google-${res.status}` }

    const data = await res.json().catch(() => null)
    const text = data ? readText(data) : ''
    if (text === '' || data.status === 'incomplete') {
        return { error: 'no-answer' }
    }
    return { text }
}

// each model has its own free limit, so the second one helps when the first fails or is slow
const callGemini = (request) => new Promise((res) => {
    if (!process.env.GEMINI_API_KEY) {
        return res({ error: 'no-key' })
    }
    let next = 0
    let running = 0
    let done = false
    let timer = null

    const finish = (ans) => {
        if (!done) {
            done = true
            clearTimeout(timer)
            res(ans)
        }
    }

    const start = async () => {
        if (done || next >= MODELS.length) {
            return
        }
        const model = MODELS[next]
        next += 1
        running += 1

        let ans = await callModel(model, request)
        if (ans.error === 'busy' && !done) {
            await wait(PAUSE)
            ans = await callModel(model, request)
        }
        running -= 1

        if (!ans.error || ans.error === 'bad-key') {
            return finish(ans)
        }
        if (next < MODELS.length) {
            return start()
        }
        if (running === 0) {
            finish(ans)
        }
    }

    timer = setTimeout(start, HELP_AFTER)
    start()
})

module.exports = { callGemini }
