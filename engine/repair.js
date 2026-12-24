// fixes the usual mistakes made when code is read from a picture

const KEYWORDS = ['if', 'elif', 'for', 'while', 'return', 'in', 'and', 'or', 'not', 'is', 'else', 'switch', 'catch', 'yield', 'lambda']

const count = (text, letter) => text.split(letter).length - 1
const depth = (line) => line.length - line.trimStart().length

const fixSpaces = (text) => text
    .replace(/ +([;,])/g, '$1')
    .replace(/\) :$/, '):')
    .replace(/([a-zA-Z_)\]])\. ([a-zA-Z_]\w*\()/g, '$1.$2')
    .replace(/([\w.]+) \(/g, (all, word) => {
        if (!/^[a-zA-Z_]/.test(word) || KEYWORDS.includes(word)) {
            return all
        }
        return `${word}(`
    })

const fixLetters = (text) => text
    .replace(/[øØ]/g, '0')
    .replace(/‹/g, '<')
    .replace(/›/g, '>')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\b[1I]st\b/g, 'lst')
    .replace(/\breturn [lI|](\w), (\w)[lI|]$/, 'return [$1, $2]')
    // def f(self) -> int: is often read as def f(self) > int:
    .replace(/^(\s*def .*\)) *(?:[=~•—–-]*>|[—–-]+) *([\w[\], ".]+:)$/, '$1 -> $2')
    .replace(/^(\s*)det (\w+\(.*:)$/, '$1def $2')

// some code fonts draw => as one arrow, which is read as a dot or not at all
const fixArrows = (text) => text
    .replace(/(\([\w, ]*\)|\(\{[\w, ]*\}\)|\b\w+) *[•·●→⇒] */g, '$1 => ')
    .replace(/(?<!\b(?:if|while|for|switch) ?)(\([\w, ]*\)) {2,}(?=[!\w({\['"`])/g, '$1 => ')
    .replace(/^(\s*(?:const|let|var) \w+ = (?:async )?\([^()]*\))$/, '$1 => {')

// the three quotes around a note are so small that they are read as dots, or not at all
const isQuotes = (line) => line.trim() === '' || /^\s*[."'`…][."'`…\s]*$/.test(line)
const isProse = (line) => /^\s*[A-Z][\w']*,?( [\w',/-]+){3,}[.!]?$/.test(line)

const fixNotes = (lines) => {
    const ans = [...lines]
    for (let i = 1; i < ans.length; i++) {
        if (!isProse(ans[i])) {
            continue
        }
        let end = i
        while (end + 1 < ans.length && isProse(ans[end + 1])) {
            end++
        }
        const space = ' '.repeat(depth(ans[i]))
        if (isQuotes(ans[i - 1]) && end + 1 < ans.length && isQuotes(ans[end + 1])) {
            ans[i - 1] = `${space}"""`
            ans[end + 1] = `${space}"""`
        } else if (!/["']{3}/.test(ans.slice(0, i).join('\n'))) {
            for (let j = i; j <= end; j++) {
                ans[j] = `${space}# ${ans[j].trim()}`
            }
        }
        i = end + 1
    }
    return ans
}

// a note is not code. Its lines stay, but empty, so the places do not change
const dropNotes = (code) => code.replace(/("""|''')[^]*?(\1|$)/g, (note) => note.replace(/[^\n]/g, ''))

// [ and ] are often read as l or I
const fixBrackets = (line) => {
    let text = line
    const tooManyClosed = () => count(text, ']') > count(text, '[')
    const tooManyOpen = () => count(text, '[') > count(text, ']')

    if (tooManyClosed()) text = text.replace(/(\w)[lI|](\w+)\]/, '$1[$2]')
    if (tooManyClosed()) text = text.replace(/\[I\] for/, '[[] for')
    if (tooManyOpen()) text = text.replace(/(\w)[lI|]\]/, '$1]]')
    if (tooManyOpen()) text = text.replace(/(\w)[lI|]$/, '$1]')
    return text
}

// a lone } is often missed, but the indentation shows where it has to be
const addBraces = (lines) => {
    const st = []

    return lines.map((line, i) => {
        const curr = line.replace(/(=>|\)) ?[f1I(]$/, '$1 {')
        const text = curr.trim()
        const top = st[st.length - 1]

        if (text === '') {
            if (st.length === 0) {
                return line
            }
            const next = lines.slice(i + 1).find((ele) => ele.trim() !== '')
            if (next !== undefined && depth(next) > top) {
                return line
            }
            if (next !== undefined && depth(next) === top && next.trim().startsWith('}')) {
                return line
            }
            st.pop()
            return ' '.repeat(top) + '}'
        }

        if (text.startsWith('}')) st.pop()
        if (text.endsWith('{')) st.push(depth(curr))
        return curr
    })
}

const repair = (lines) => {
    // only JavaScript has these arrows. Any other dot like this is never code
    const isScript = lines.some((line) => /\b(const|let|function)\b|=>/.test(line))
    const ans = lines.map((line) => (isScript ? fixArrows(line) : line).replace(/[•●]/g, '')).map((line) => fixBrackets(fixSpaces(fixLetters(line))))
    const isPython = ans.some((line) => /^\s*(def|elif)\b/.test(line))
    const hasBraces = ans.some((line) => /\{\s*$/.test(line))
    if (isPython) {
        return fixNotes(ans)
    }
    return hasBraces ? addBraces(ans) : ans
}

// two readings of the same line: keep the one whose brackets make more sense
const pickLine = (close, far) => {
    if (far === undefined || Math.abs(close.trim().length - far.trim().length) > 2) {
        return close
    }

    const score = (line) => {
        let total = 0
        const pairs = ['()', '[]', '{}']
        pairs.forEach(([a, b]) => {
            const x = count(line, a)
            const y = count(line, b)
            total += x + y - Math.abs(x - y) * 3
        })
        return total
    }
    return score(far) > score(close) ? far : close
}

module.exports = { repair, pickLine, depth, dropNotes }
