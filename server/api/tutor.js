// the same handler, for Vercel
const { handle } = require('../handler')

module.exports = async (req, res) => {
    const who = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim()
    const { status, json } = await handle({ method: req.method, headers: req.headers, who, body: req.body })
    res.status(status).json(json)
}
