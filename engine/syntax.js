const { dropNotes } = require('./repair')

// words and signs from another language. These are certain, so no AI is needed.
// text says what is wrong and what to do, easy shows how it looks
const PYTHON = [
    [/^\s*for\s+[\w, ]+\s+of\b/, 'Python writes a loop with "in", not "of". Change that word on this line.', 'for i in range(5)'],
    [/^\s*for\s*\(.*;/, 'This is how a loop looks in another language. A Python loop has no brackets around it and no semicolons.', 'for i in range(5)'],
    [/^\s*for\s+\w+\s+in\s+(len\([^()]*\)|\d+)\s*:?\s*$/, 'A loop needs something to go through, but this is just one number. Put range around it.', 'for i in range(len(nums))'],
    [/^\s*else\s+if\b/, 'Python writes "else if" as one short word: elif.', 'elif x > 3'],
    [/^\s*(let|const|var|int|string|float|bool|auto)\s+\w+\s*=/, 'Python needs no word like "let" or "int" here. Start with the name.', 'count = 0'],
    [/^\s*function\b/, 'Python starts a function with "def", not "function".', 'def solve(nums)'],
    [/&&|\|\|/, 'Python uses the words "and" and "or" instead of && and ||.', 'if a > 0 and b > 0'],
    [/(^|[\s(])!\s?[a-zA-Z_]/, 'Python uses the word "not" instead of the sign "!".', 'if not found'],
    [/[!=]==/, 'Python compares with two signs, not three: == or !=.', 'if a == b'],
    [/\w\+\+|\+\+\w|\w--(\s|$|\))/, 'Python has no ++ or --. Add or take away 1 with += or -=.', 'count += 1'],
    [/\b(null|undefined|nullptr)\b/, 'Python calls "nothing" None.', 'ans = None'],
    [/(=|\breturn|\(|,|\band|\bor|\bnot)\s*(true|false)\b/, 'Python writes True and False with a capital letter.', 'found = True'],
    [/\w\.(length|size\(\))/, 'Python gets the size with len, and the name goes inside its brackets.', 'len(nums)'],
    [/\w\.(push|push_back|add_back)\(/, 'Python adds to the end of a list with "append".', 'ans.append(3)'],
    [/\bthis\./, 'Python says "self" instead of "this".', 'self.count'],
    [/^\s*print\s+[\w"']/, 'Python needs brackets around what you print.', 'print(ans)']
]

const JAVASCRIPT = [
    [/^\s*for\s+[\w, ]+\s+(in|of)\s/, 'JavaScript needs brackets around the loop, and "let" before the name.', 'for (let x of nums)'],
    [/\belif\b/, 'JavaScript writes "elif" as two words: else if.', 'else if (x > 3)'],
    [/^\s*def\s/, 'JavaScript starts a function with "function" or an arrow, not "def".', 'const solve = (nums) => ...'],
    [/\bNone\b/, 'JavaScript calls "nothing" null.', 'let ans = null'],
    [/\b(True|False)\b/, 'JavaScript writes true and false in small letters.', 'let found = true'],
    [/\blen\(/, 'JavaScript gets the size with .length after the name.', 'nums.length'],
    [/\w\.append\(/, 'JavaScript adds to the end of a list with "push".', 'ans.push(3)'],
    [/\)\s*(and|or)\s*\(|\w\s+(and|or)\s+\w/, 'JavaScript uses && and || instead of the words "and" and "or".', 'if (a > 0 && b > 0)']
]

const TYPED = [
    [/\belif\b/, 'This language writes "elif" as two words: else if.', 'else if (x > 3)'],
    [/^\s*for\s+\w+\s+in\s/, 'This loop is written the Python way. Here it needs brackets, a type and a colon.', 'for (int x : nums)'],
    [/\b(True|False)\b/, 'This language writes true and false in small letters.', 'bool found = true'],
    [/\blen\(/, 'There is no "len" in this language. Ask the list itself: with size() in C++, and with length in Java.', 'nums.size()'],
    [/^\s*(let|var)\s+\w+\s*=/, 'This language wants the type before the name, not "let".', 'int count = 0']
]

const findRules = (code) => {
    if (/^\s*(def \w+|class \w+[^{]*:\s*$)/m.test(code)) return PYTHON
    if (/\b(var|const|let)\s+\w+\s*=\s*(function|\(|async)|\bfunction\s*\w*\(|=>/.test(code)) return JAVASCRIPT
    if (/^\s*(public|private|class|vector<|int|bool|#include)\b.*[{;]\s*$/m.test(code)) return TYPED
    return []
}

// what is inside quotes or a comment is not code
const clean = (line, rules) => line.replace(/"[^"]*"|'[^']*'/g, '""').replace(rules === PYTHON ? /#.*$/ : /\/\/.*$/, '')

const ONE_SIGN = ['One = puts a value into a name. To ask if two things are equal, Python needs two of them.', 'if a == b:']

// one = in the question of an if or a while. Names inside brackets, such as max(x, key=len), are fine
const hasOneSign = (text) => {
    const found = text.replace(/\w\([^()]*\)/g, 'x').replace(/\[[^\]]*\]/g, '').match(/^\s*(?:if|elif|while)\b([^:]*)/)
    return found !== null && /[^=!<>]=(?!=)/.test(found[1])
}

const findSyntax = (code, isExact = false) => {
    const rules = findRules(code)
    const lines = (rules === PYTHON ? dropNotes(code) : code).split('\n').map((line) => clean(line, rules))
    const ans = []

    lines.forEach((text, line) => {
        if (isExact && rules === PYTHON && hasOneSign(text)) {
            ans.push({ text: ONE_SIGN[0], easy: ONE_SIGN[1], line })
            return
        }
        const found = rules.find(([test]) => test.test(text))
        if (found) {
            ans.push({ text: found[1], easy: found[2], line })
            return
        }
        // the line below is already further in, so this one is finished. A colon is small and
        // easy to miss in a picture, so only ask to check it
        const next = lines.slice(line + 1).find((ele) => ele.trim() !== '')
        const isBlock = rules === PYTHON && /^\s*(if|elif|else|for|while|def)\b/.test(text)
        const isOpen = /[([{,\\]\s*$/.test(text)
        const depth = (ele) => ele.length - ele.trimStart().length
        if (isBlock && !isOpen && next !== undefined && depth(next) > depth(text) && !/:/.test(text.replace(/\[[^\]]*\]|\([^)]*\)/g, ''))) {
            ans.push({ text: 'Check the end of this line. Python needs a colon there, before the lines inside it.', easy: 'if x > 3:', line })
        }
    })
    return ans
}

module.exports = { findSyntax }
