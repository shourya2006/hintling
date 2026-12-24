// Made-up screens that look like real editors, with the exact code we expect to read back.
const TWO_SUM = `def twoSum(nums, target):
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] + nums[j] == target:
                return [i, j]

    return []`

const COINS = `def coinChange(coins, amount):
    memo = {}
    def dfs(left):
        if left == 0:
            return 0
        if left < 0:
            return float('inf')
        if left in memo:
            return memo[left]

        ans = float('inf')
        for c in coins:
            ans = min(ans, 1 + dfs(left - c))

        memo[left] = ans
        return memo[left]

    ans = dfs(amount)
    return -1 if ans == float('inf') else ans`

const WINDOW = `#include <bits/stdc++.h>
using namespace std;

int longest(string s) {
    vector<int> last(128, -1);
    int best = 0, start = 0;
    for (int i = 0; i < s.size(); i++) {
        start = max(start, last[s[i]] + 1);
        best = max(best, i - start + 1);
        last[s[i]] = i;
    }
    return best;
}`

const JS_PAIR = `const hasPair = (nums, target) => {
  const seen = new Set()
  for (const num of nums) {
    if (seen.has(target - num)) {
      return true
    }
    seen.add(num)
  }
  return false
}`

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const editor = (code, { start = 1, size = 13, line = 20, fg, dim }) => code.split('\n').map((text, i) =>
    `<div style="display:flex;height:${line}px;line-height:${line}px;font:${size}px Menlo,monospace;line-height:${line}px">
    <span style="width:44px;text-align:right;color:${dim};flex:none">${start + i}</span>
    <span style="white-space:pre;padding-left:26px;color:${fg}">${escape(text)}</span></div>`).join('')

const browser = ({ url, heading, code, result = '', dark, size, line, start }) => {
    const c = dark ? { bg: '#1a1a1a', pane: '#262626', fg: '#e6e6e6', dim: '#858585' } : { bg: '#f0f0f0', pane: '#fff', fg: '#1f1f1f', dim: '#8a9a9f' }
    return `<body style="margin:0;background:${c.bg};color:${c.fg};font:14px -apple-system">
    <div style="height:40px;display:flex;align-items:center;padding:0 90px;background:${dark ? '#333' : '#ddd'}"><div style="background:${c.pane};border-radius:14px;padding:5px 16px;width:520px">${url}</div></div>
    <div style="display:flex;gap:8px;padding:8px;height:700px">
      <div style="width:470px;background:${c.pane};border-radius:8px;padding:18px;box-sizing:border-box">
        <div style="font-size:23px;font-weight:600;margin-bottom:14px">${heading}</div>
        <p style="line-height:1.6">You get a list of numbers and one more number. Work out the answer described in the examples and return it.</p>
        <p><b>Example 1:</b></p><p>Input: 2 7 11 15</p><p>Output: 9</p><p><b>Example 2:</b></p><p>Input: 3 2 4</p><p>Output: 6</p>
        <p><b>Constraints:</b></p><p>1 &lt;= n &lt;= 1000</p>
      </div>
      <div style="flex:1;background:${c.pane};border-radius:8px;padding:10px 0"><div style="padding:0 16px 10px">Python3 &nbsp; Auto</div>
        ${editor(code, { ...c, size, line, start })}
        <div style="margin:30px 20px;font-size:20px;color:#e5484d">${result}</div></div>
    </div></body>`
}

const vscode = ({ file, code, terminal = '', start }) => `<body style="margin:0;background:#1e1e1e;color:#ccc;font:13px -apple-system">
    <div style="height:36px;background:#323233;text-align:center;line-height:36px">${file} — practice</div>
    <div style="display:flex"><div style="width:230px;height:760px;background:#252526;padding:12px;box-sizing:border-box;line-height:1.9">EXPLORER<br>practice<br>&nbsp; arrays.py<br>&nbsp; ${file}<br>&nbsp; notes.md</div>
    <div style="flex:1"><div style="background:#2d2d2d;height:34px;line-height:34px;padding-left:16px">${file}</div><div style="color:#999;padding:4px 16px">practice &gt; ${file}</div>
    ${editor(code, { fg: '#d4d4d4', dim: '#858585', start, size: 12, line: 18 })}
    <div style="margin-top:40px;border-top:1px solid #444;padding:10px 16px;font:12px Menlo;white-space:pre;line-height:1.6">${terminal}</div></div></div></body>`

const chrome = 'com.google.Chrome'
const code = 'com.microsoft.VSCode'

// real LeetCode, cut down to the code side. Its line numbers are too faint to read
const REAL = `class Solution:
    def twoSum(self, nums, target):
        for i in range(len(nums)):
            for j in range(len(nums)):
                if nums[i] + nums[j] == target:
                    return [i, j]`

// a narrow window wraps the long line and cuts off the ends
const NARROW = `class Solution:
    def twoSum(self, nums, targ
        for i in range(len(nums
            for j in range(len(
                if nums[i] + nu
                target:
                    return [i,`

module.exports = [
    { name: 'real-wide', app: 'company.thebrowser.dia', title: 'Two Sum - LeetCode', least: 0.96, want: { place: 'LeetCode', problem: 'Two Sum', language: 'Python', result: null, contest: false, code: REAL } },
    { name: 'real-narrow', app: 'company.thebrowser.dia', title: 'Two Sum - LeetCode', least: 0.93, want: { place: 'LeetCode', problem: 'Two Sum', language: 'Python', result: null, contest: false, code: NARROW } },
    { name: 'leetcode-dark', app: chrome, title: 'Two Sum - LeetCode', html: browser({ url: 'leetcode.com/problems/two-sum/', heading: '1. Two Sum', code: TWO_SUM, result: 'Wrong Answer', dark: true }), want: { place: 'LeetCode', problem: 'Two Sum', language: 'Python', result: 'wrong answer', contest: false, code: TWO_SUM } },
    { name: 'leetcode-light', app: 'com.apple.Safari', title: 'Coin Change - LeetCode', html: browser({ url: 'leetcode.com/problems/coin-change/', heading: '322. Coin Change', code: COINS, result: 'Accepted 63 / 63 testcases passed' }), want: { place: 'LeetCode', problem: 'Coin Change', language: 'Python', result: 'accepted', contest: false, code: COINS } },
    { name: 'leetcode-contest', app: chrome, title: 'Two Sum - LeetCode', html: browser({ url: 'leetcode.com/contest/weekly-contest-1/problems/two-sum/', heading: 'Two Sum', code: TWO_SUM, dark: true }), want: { place: 'LeetCode', problem: 'Two Sum', language: 'Python', result: null, contest: true, code: TWO_SUM } },
    { name: 'vscode-python', app: code, title: 'coins.py — practice', html: vscode({ file: 'coins.py', code: COINS, terminal: 'Traceback (most recent call last):\n  RecursionError' }), want: { place: 'VS Code', problem: null, language: 'Python', result: 'runtime error', contest: false, code: COINS } },
    { name: 'vscode-cpp', app: code, title: 'window.cpp — practice', html: vscode({ file: 'window.cpp', code: WINDOW }), want: { place: 'VS Code', problem: null, language: 'C++', result: null, contest: false, code: WINDOW } },
    { name: 'vscode-js-scrolled', app: code, title: 'pair.js — practice', html: vscode({ file: 'pair.js', code: JS_PAIR, start: 96 }), want: { place: 'VS Code', problem: null, language: 'JavaScript', result: null, contest: false, code: JS_PAIR } }
]
