// one way to ask, three services that can answer. The key decides which one is used
const LIMIT = 24000
const PAUSE = 900
const HELP_AFTER = 6000

const wait = (ms) => new Promise((res) => setTimeout(res, ms))

// strict answers need every object to say that nothing extra is allowed
const closeObjects = (schema) => {
    if (schema.type === 'array') {
        return { ...schema, items: closeObjects(schema.items) }
    }
    if (schema.type !== 'object') {
        return schema
    }
    const properties = {}
    Object.keys(schema.properties).forEach((key) => {
        properties[key] = closeObjects(schema.properties[key])
    })
    return { ...schema, properties, additionalProperties: false }
}

const bearer = (key) => ({ authorization: `Bearer ${key}` })

const SERVICES = {
    groq: {
        name: 'Groq',
        url: 'https://api.groq.com/openai/v1/chat/completions',
        models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
        // each model has its own free limit, so checking does not use up the hints
        checker: 'openai/gpt-oss-20b',
        headers: bearer,
        makeBody: (model, { system, input, schema, effort = 'low', tokens = 2000 }) => ({
            model,
            messages: [{ role: 'system', content: system }, { role: 'user', content: input }],
            max_completion_tokens: tokens,
            reasoning_effort: effort,
            ...(schema ? { response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: closeObjects(schema) } } } : {})
        }),
        readText: ({ choices = [] }) => (choices[0] && choices[0].message && choices[0].message.content) || ''
    },
    grok: {
        name: 'Grok',
        url: 'https://api.x.ai/v1/responses',
        models: ['grok-4.3'],
        headers: bearer,
        makeBody: (model, { system, input, schema, tokens = 2000 }) => ({
            model,
            input: [{ role: 'system', content: system }, { role: 'user', content: input }],
            max_output_tokens: tokens,
            reasoning: { effort: 'none' },
            ...(schema ? { text: { format: { type: 'json_schema', name: 'answer', strict: true, schema: closeObjects(schema) } } } : {})
        }),
        readText: ({ output = [] }) => output
            .filter((ele) => ele.type === 'message')
            .flatMap((ele) => ele.content || [])
            .filter((ele) => ele.type === 'output_text')
            .map((ele) => ele.text)
            .join('')
    },
    gemini: {
        name: 'Google Gemini',
        url: 'https://generativelanguage.googleapis.com/v1beta/interactions',
        models: ['gemini-3.6-flash', 'gemini-3.8-flash'],
        headers: (key) => ({ 'x-goog-api-key': key }),
        makeBody: (model, { system, input, schema, tokens = 2000 }) => ({
            model,
            system_instruction: system,
            input,
            generation_config: { max_output_tokens: tokens, thinking_level: model === 'gemini-3.6-flash' ? 'minimal' : 'low' },
            ...(schema ? { response_format: { type: 'text', mime_type: 'application/json', schema } } : {})
        }),
        readText: ({ output_text: text, steps = [] }) => {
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
    }
}

const guessService = (key) => {
    if (key.startsWith('gsk_')) return 'groq'
    if (key.startsWith('xai-')) return 'grok'
    if (key.startsWith('AIza') || key.startsWith('AQ.')) return 'gemini'
    return null
}

// inside the app the key comes from a file, on a server from the environment
let own = null
const setKey = (data) => {
    own = data
}

const findService = () => {
    const key = own ? own.key : process.env.AI_KEY || process.env.GEMINI_API_KEY || ''
    if (key === '') {
        return null
    }
    const id = (own ? own.id : process.env.AI_SERVICE) || guessService(key) || 'gemini'
    return SERVICES[id] ? { ...SERVICES[id], id, key } : null
}

const callModel = async (service, model, request) => {
    let res = null
    try {
        res = await fetch(process.env.AI_URL || service.url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...service.headers(service.key) },
            body: JSON.stringify(service.makeBody(model, request)),
            signal: AbortSignal.timeout(LIMIT)
        })
    } catch (err) {
        return { error: err.name === 'TimeoutError' ? 'slow' : 'offline' }
    }

    if (res.status === 401 || res.status === 403) return { error: 'bad-key' }
    if (res.status === 402) return { error: 'no-credit' }
    if (res.status === 429) return { error: 'limit' }
    if (res.status === 503) return { error: 'busy' }
    // Groq says this when the model did not keep to the wanted form
    if (res.status === 400) return { error: 'bad-form' }
    if (!res.ok) return { error: `ai-${res.status}` }

    const data = await res.json().catch(() => null)
    const text = data ? service.readText(data) : ''
    if (text === '' || data.status === 'incomplete') {
        return { error: 'no-answer' }
    }
    return { text }
}

// each model has its own limit, so the second one helps when the first fails or is slow
const callAi = (request) => new Promise((res) => {
    const service = findService()
    if (!service) {
        return res({ error: 'no-key' })
    }
    const models = request.checking && service.checker ? [service.checker] : service.models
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
        if (done || next >= models.length) {
            return
        }
        const model = models[next]
        next += 1
        running += 1

        let ans = await callModel(service, model, request)
        if (['busy', 'bad-form'].includes(ans.error) && !done) {
            await wait(ans.error === 'busy' ? PAUSE : 0)
            ans = await callModel(service, model, request)
        }
        running -= 1

        if (!ans.error || ans.error === 'bad-key') {
            return finish(ans)
        }
        if (next < models.length) {
            return start()
        }
        if (running === 0) {
            finish(ans)
        }
    }

    timer = setTimeout(start, HELP_AFTER)
    start()
})

module.exports = { callAi, setKey, findService, guessService, SERVICES }
