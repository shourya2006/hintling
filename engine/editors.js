const EDITORS = {
    'com.microsoft.VSCode': 'VS Code',
    'com.microsoft.VSCodeInsiders': 'VS Code',
    'com.todesktop.230313mzl4w4u92': 'Cursor',
    'com.exafunction.windsurf': 'Windsurf',
    'dev.zed.Zed': 'Zed',
    'com.sublimetext.4': 'Sublime Text',
    'com.apple.dt.Xcode': 'Xcode',
    'com.jetbrains.pycharm': 'PyCharm',
    'com.jetbrains.pycharm.ce': 'PyCharm',
    'com.jetbrains.intellij': 'IntelliJ IDEA',
    'com.jetbrains.intellij.ce': 'IntelliJ IDEA',
    'com.jetbrains.CLion': 'CLion',
    'com.jetbrains.WebStorm': 'WebStorm'
}

const BROWSERS = [
    'com.google.Chrome', 'com.brave.Browser', 'com.apple.Safari', 'org.mozilla.firefox',
    'com.microsoft.edgemac', 'company.thebrowser.Browser', 'company.thebrowser.dia'
]

const SITES = [
    ['LeetCode', ['leetcode']],
    ['GeeksforGeeks', ['geeksforgeeks']],
    ['HackerRank', ['hackerrank']],
    ['Codeforces', ['codeforces']],
    ['CodeChef', ['codechef']],
    ['AtCoder', ['atcoder']],
    ['NeetCode', ['neetcode']],
    ['takeUforward', ['takeuforward']],
    ['Newton School', ['newtonschool', 'newton school']],
    ['CSES', ['cses.fi']]
]

const findApp = (bundle) => {
    if (EDITORS[bundle]) return { kind: 'editor', name: EDITORS[bundle] }
    if (bundle.startsWith('com.jetbrains.')) return { kind: 'editor', name: 'your JetBrains editor' }
    if (BROWSERS.includes(bundle)) return { kind: 'browser', name: 'your browser' }
    return { kind: 'other', name: null }
}

const findSite = (title, topText) => {
    const text = `${title} ${topText}`.toLowerCase()
    const found = SITES.find(([, words]) => words.some((word) => text.includes(word)))
    return found ? found[0] : null
}

module.exports = { findApp, findSite }
