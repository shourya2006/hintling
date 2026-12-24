// one short lesson for each topic: the idea, when to use it, a drawing, an example and two questions
const lessons = {
    complexity: {
        idea: 'Do not count seconds. Count how much more work there is when the list gets longer. One loop over the list is O(n). A loop inside a loop is O(n²).',
        when: 'Use it to compare two ideas before you write any code.',
        picture: { rows: [{ label: 'one loop', values: ['1', '2', '3', '4'], fill: [0, 1, 2, 3] }, { label: 'halving', values: ['1', '2', '3', '4'], fill: [0, 1] }] },
        code: 'def count_pairs(nums):\n    count = 0\n    for i in range(len(nums)):\n        for j in range(len(nums)):\n            count += 1\n    return count\n\n# 10 numbers -> 100 steps, 20 numbers -> 400 steps',
        questions: [
            { code: 'count = 0\nfor i in range(4):\n    for j in range(4):\n        count += 1\nprint(count)', options: ['8', '16', '4'], answer: '16', why: 'The inner loop runs 4 times for each of the 4 outer turns.' },
            { code: 'n = 16\ncount = 0\nwhile n > 1:\n    n = n // 2\n    count += 1\nprint(count)', options: ['4', '8', '15'], answer: '4', why: 'Halving goes 16, 8, 4, 2, 1. That is only 4 steps.' }
        ]
    },
    arrays: {
        idea: 'An array keeps values in a row, and each one has a number called an index. Counting starts at 0. You can jump straight to any index.',
        when: 'Use it when the order matters or you need the value at a place.',
        picture: { rows: [{ values: ['4', '9', '1', '6'], marks: { 0: '0', 1: '1', 2: '2', 3: '3' }, fill: [1] }] },
        code: 'nums = [4, 9, 1, 6]\n\nmaxi = nums[0]\nfor num in nums:\n    if num > maxi:\n        maxi = num\n\nprint(maxi)  # 9',
        questions: [
            { code: 'nums = [4, 9, 1, 6]\nprint(nums[1] + nums[-1])', options: ['10', '15', '13'], answer: '15', why: 'Index 1 is 9, and index -1 is the last value, 6.' },
            { code: 'nums = [5, 2, 8]\nans = 0\nfor i in range(len(nums)):\n    if nums[i] > 4:\n        ans += i\nprint(ans)', options: ['2', '13', '3'], answer: '2', why: 'It adds indexes, not values: 5 is at 0 and 8 is at 2.' }
        ]
    },
    strings: {
        idea: 'A string is a row of letters. You can read it like an array, but you cannot change a letter in place. You build a new string instead.',
        when: 'Use slices to take a piece, and a list with join to build text.',
        picture: { rows: [{ values: ['h', 'e', 'l', 'l', 'o'], fill: [1, 2], marks: { 1: 'start', 3: 'stop' } }] },
        code: "s = 'hello'\n\nprint(s[1:3])   # 'el', the stop index is left out\n\nlst = []\nfor ch in s:\n    if ch != 'l':\n        lst.append(ch)\nprint(''.join(lst))  # 'heo'",
        questions: [
            { code: "s = 'abcde'\nprint(s[1:3])", options: ['bc', 'abc', 'bcd'], answer: 'bc', why: 'It starts at index 1 and stops before index 3.' },
            { code: "s = 'abc'\nans = ''\nfor ch in s:\n    ans = ch + ans\nprint(ans)", options: ['abc', 'cba', 'c'], answer: 'cba', why: 'Each letter goes in front of the ones before it.' }
        ]
    },
    sorting: {
        idea: 'Sorting puts values in order. After that, equal values sit together and the smallest and largest are at the ends.',
        when: 'Use it when order makes the question easier. It costs O(n log n).',
        picture: { rows: [{ label: 'before', values: ['4', '9', '1', '6'] }, { label: 'after', values: ['1', '4', '6', '9'], fill: [0, 1, 2, 3] }] },
        code: "nums = [4, 9, 1, 6]\nnums.sort()\nprint(nums)  # [1, 4, 6, 9]\n\nwords = ['pear', 'fig', 'apple']\nwords.sort(key = len)\nprint(words)  # shortest first",
        questions: [
            { code: 'nums = [3, 1, 2]\nnums.sort(reverse = True)\nprint(nums[0], nums[-1])', options: ['1 3', '3 1', '3 2'], answer: '3 1', why: 'Reverse means largest first, so the smallest is last.' },
            { code: "words = ['pear', 'fig', 'apple']\nprint(sorted(words, key = len)[0])", options: ['apple', 'pear', 'fig'], answer: 'fig', why: 'The key is the length, and fig is the shortest.' }
        ]
    },
    hashing: {
        idea: 'A hash map stores a value under a key and finds it again in one step. A set is the same without values. It only remembers what it has seen.',
        when: 'Use it when you keep asking "have I seen this before?" or "how many?"',
        picture: { rows: [{ label: 'key', values: ['a', 'b', 'c'] }, { label: 'count', values: ['3', '1', '2'], fill: [0, 1, 2] }] },
        code: "s = 'banana'\ncount = {}\nfor ch in s:\n    count[ch] = count.get(ch, 0) + 1\n\nprint(count)  # {'b': 1, 'a': 3, 'n': 2}",
        questions: [
            { code: 'visited = set()\nfor num in [1, 2, 2, 3]:\n    visited.add(num)\nprint(len(visited))', options: ['4', '3', '2'], answer: '3', why: 'A set keeps each value once, so the second 2 changes nothing.' },
            { code: "count = {}\nfor ch in 'noon':\n    count[ch] = count.get(ch, 0) + 1\nprint(count['o'])", options: ['1', '2', '4'], answer: '2', why: 'It counts each letter, and o appears twice.' }
        ]
    },
    prefix: {
        idea: 'Keep a running total. The sum of any stretch is one total minus an earlier total, so you never add the same numbers twice.',
        when: 'Use it when you are asked for many sums of stretches.',
        picture: { rows: [{ label: 'nums', values: ['2', '3', '4'], fill: [1, 2] }, { label: 'totals', values: ['0', '2', '5', '9'], marks: { 1: 'minus this', 3: 'this' } }] },
        code: 'nums = [2, 3, 4]\npre = [0]\nfor num in nums:\n    pre.append(pre[-1] + num)\n\nprint(pre)              # [0, 2, 5, 9]\nprint(pre[3] - pre[1])  # 3 + 4 = 7',
        questions: [
            { code: 'pre = [0]\nfor num in [1, 2, 3]:\n    pre.append(pre[-1] + num)\nprint(pre[-1])', options: ['3', '5', '6'], answer: '6', why: 'The last total holds the sum of every number.' },
            { code: 'pre = [0, 4, 6, 11]\nprint(pre[3] - pre[2])', options: ['5', '11', '7'], answer: '5', why: 'Taking away everything before leaves only the third number.' }
        ]
    },
    pointers: {
        idea: 'Keep two places in the list and move them towards each other. In a sorted list, each step rules out one number for good.',
        when: 'Use it to find pairs in a sorted list, or to compare both ends.',
        picture: { rows: [{ values: ['1', '4', '6', '9'], marks: { 0: 'start', 3: 'end' }, fill: [0, 3] }] },
        code: 'nums = [1, 4, 6, 9]\nstart = 0\nend = len(nums) - 1\n\nwhile start < end:\n    curSum = nums[start] + nums[end]\n    if curSum == 10:\n        print(nums[start], nums[end])\n        break\n    if curSum < 10:\n        start += 1\n    else:\n        end -= 1',
        questions: [
            { code: "s = 'abca'\nstart = 0\nend = len(s) - 1\nwhile start < end and s[start] == s[end]:\n    start += 1\n    end -= 1\nprint(start, end)", options: ['0 3', '1 2', '2 1'], answer: '1 2', why: 'The two a letters match, then b and c do not, so it stops there.' },
            { code: 'nums = [1, 3, 5, 8]\nstart = 0\nend = 3\nif nums[start] + nums[end] > 8:\n    end -= 1\nelse:\n    start += 1\nprint(start, end)', options: ['1 3', '0 2', '1 2'], answer: '0 2', why: '1 + 8 is too big, so the larger end moves in.' }
        ]
    },
    window: {
        idea: 'A window is a stretch with a start and an end. Grow it at the end. When it breaks the rule, shrink it from the start. Each value enters and leaves once.',
        when: 'Use it for the longest or shortest stretch that follows a rule.',
        picture: { rows: [{ values: ['2', '1', '5', '1', '3'], fill: [1, 2, 3], marks: { 1: 'start', 3: 'end' } }] },
        code: 'nums = [2, 1, 5, 1, 3]\nk = 3\ncurSum = sum(nums[:k])\nmaxi = curSum\n\nfor end in range(k, len(nums)):\n    curSum += nums[end] - nums[end - k]\n    maxi = max(maxi, curSum)\n\nprint(maxi)  # 9, the best 3 in a row',
        questions: [
            { code: 'nums = [4, 2, 1, 6]\ncurSum = nums[0] + nums[1]\ncurSum += nums[2] - nums[0]\nprint(curSum)', options: ['3', '7', '6'], answer: '3', why: '1 comes in and 4 goes out, which leaves 2 + 1.' },
            { code: 'nums = [1, 2, 3, 1]\nstart = 0\ncurSum = 0\nfor end in range(len(nums)):\n    curSum += nums[end]\n    while curSum > 4:\n        curSum -= nums[start]\n        start += 1\nprint(start)', options: ['1', '2', '3'], answer: '2', why: 'Adding 3 makes 6, so 1 and then 2 have to leave.' }
        ]
    },
    search: {
        idea: 'Look at the middle of a sorted list. If it is too big, throw away the right half. If it is too small, throw away the left half.',
        when: 'Use it when the values are in order. It takes O(log n) steps.',
        picture: { rows: [{ values: ['1', '3', '5', '7', '9'], marks: { 0: 'start', 2: 'mid', 4: 'end' }, fill: [2] }] },
        code: 'nums = [1, 3, 5, 7, 9]\ntarget = 7\nstart = 0\nend = len(nums) - 1\n\nwhile start <= end:\n    mid = (start + end)//2\n    if nums[mid] == target:\n        print(mid)  # 3\n        break\n    if nums[mid] > target:\n        end = mid - 1\n    else:\n        start = mid + 1',
        questions: [
            { code: 'start = 0\nend = 8\nmid = (start + end)//2\nstart = mid + 1\nprint((start + end)//2)', options: ['4', '6', '7'], answer: '6', why: 'The middle was 4, so it now looks between 5 and 8.' },
            { code: 'nums = [2, 4, 6, 8, 10, 12, 14]\nstart, end, count = 0, 6, 0\nwhile start <= end:\n    mid = (start + end)//2\n    count += 1\n    if nums[mid] == 14:\n        break\n    start = mid + 1\nprint(count)', options: ['7', '3', '1'], answer: '3', why: 'It looks at 8, then 12, then 14. Only 3 looks for 7 numbers.' }
        ]
    },
    answer: {
        idea: 'Sometimes you can guess the answer and check it. If small guesses fail and all bigger ones work, use binary search on the guess itself.',
        when: 'Use it for "the smallest speed that is enough" or "the largest size that fits".',
        picture: { rows: [{ label: 'speed', values: ['1', '2', '3', '4', '5'] }, { label: 'works?', values: ['no', 'no', 'yes', 'yes', 'yes'], fill: [2, 3, 4] }] },
        code: 'piles = [3, 6, 7]\nhours = 6\n\ndef works(speed):\n    count = 0\n    for pile in piles:\n        count += (pile + speed - 1)//speed\n    return count <= hours\n\nstart, end = 1, max(piles)\nwhile start < end:\n    mid = (start + end)//2\n    if works(mid):\n        end = mid\n    else:\n        start = mid + 1\nprint(start)  # 3',
        questions: [
            { code: 'works = [False, False, True, True]\nstart, end = 0, 3\nwhile start < end:\n    mid = (start + end)//2\n    if works[mid]:\n        end = mid\n    else:\n        start = mid + 1\nprint(start)', options: ['2', '1', '3'], answer: '2', why: 'It finds the first place where the check works.' },
            { code: 'pile = 7\nspeed = 3\nprint((pile + speed - 1)//speed)', options: ['2', '3', '4'], answer: '3', why: 'Two full rounds of 3 leave 1, which needs one more round.' }
        ]
    },
    recursion: {
        idea: 'A function solves a big problem by calling itself on a smaller one. It needs a stopping case, or it never ends.',
        when: 'Use it when the problem holds a smaller copy of itself.',
        picture: { nodes: [['f(3)', 40, 30], ['f(2)', 130, 30], ['f(1)', 220, 30], ['f(0)', 310, 30, true]], edges: [[0, 1], [1, 2], [2, 3]] },
        code: 'def total(n):\n    if n == 0:        # stop here\n        return 0\n    return n + total(n - 1)\n\nprint(total(3))  # 3 + 2 + 1 + 0 = 6',
        questions: [
            { code: 'def rec(n):\n    if n <= 1:\n        return 1\n    return n * rec(n - 1)\nprint(rec(4))', options: ['10', '24', '4'], answer: '24', why: 'It becomes 4 × 3 × 2 × 1.' },
            { code: "def rec(n):\n    if n == 0:\n        return ''\n    return rec(n - 1) + str(n)\nprint(rec(3))", options: ['321', '123', '3'], answer: '123', why: 'The smaller call finishes first, so 1 is added before 2 and 3.' }
        ]
    },
    linked: {
        idea: 'Each node holds a value and points to the next node. You cannot jump to the middle, but adding or removing a node only changes the pointers.',
        when: 'Use it when you insert and remove a lot. Keep a prev and a curr.',
        picture: { nodes: [['1', 40, 30], ['2', 130, 30], ['3', 220, 30], ['None', 315, 30]], edges: [[0, 1], [1, 2], [2, 3]] },
        code: 'class Node:\n    def __init__(self, val):\n        self.val = val\n        self.next = None\n\ndef reverse(head):\n    prev = None\n    curr = head\n    while curr:\n        after = curr.next\n        curr.next = prev\n        prev = curr\n        curr = after\n    return prev',
        questions: [
            { code: 'class Node:\n    def __init__(self, val, next = None):\n        self.val = val\n        self.next = next\nhead = Node(1, Node(2, Node(3)))\nhead.next = head.next.next\nprint(head.next.val)', options: ['2', '3', '1'], answer: '3', why: 'The first node now skips 2 and points to 3.' },
            { code: 'class Node:\n    def __init__(self, val, next = None):\n        self.val = val\n        self.next = next\nslow = fast = Node(1, Node(2, Node(3, Node(4, Node(5)))))\nwhile fast and fast.next:\n    slow = slow.next\n    fast = fast.next.next\nprint(slow.val)', options: ['3', '5', '2'], answer: '3', why: 'Fast moves twice as far, so slow is in the middle when fast ends.' }
        ]
    },
    stack: {
        idea: 'A stack takes from the top, so the last one in is the first one out. A queue takes from the front, so the first one in is the first one out.',
        when: 'Use a stack to undo or match things. Use a queue to go in order.',
        picture: { rows: [{ label: 'stack', values: ['a', 'b', 'c'], fill: [2], marks: { 2: 'leaves first' } }, { label: 'queue', values: ['a', 'b', 'c'], fill: [0], marks: { 0: 'leaves first' } }] },
        code: "from collections import deque\n\nst = []\nst.append('a')\nst.append('b')\nprint(st.pop())       # b\n\nque = deque()\nque.append('a')\nque.append('b')\nprint(que.popleft())  # a",
        questions: [
            { code: 'st = []\nfor num in [1, 2, 3]:\n    st.append(num)\nst.pop()\nprint(st[-1])', options: ['1', '2', '3'], answer: '2', why: '3 was on top and left, so 2 is on top now.' },
            { code: "st = []\nfor ch in '(()':\n    if ch == '(':\n        st.append(ch)\n    else:\n        st.pop()\nprint(len(st))", options: ['0', '1', '3'], answer: '1', why: 'One bracket was never closed, so it is still waiting.' }
        ]
    },
    monotonic: {
        idea: 'Keep a stack whose values only go down. When a bigger value comes, it is the answer for every smaller one it removes.',
        when: 'Use it for "the next bigger" or "the next smaller" value.',
        picture: { rows: [{ label: 'nums', values: ['2', '1', '5'], fill: [2], marks: { 2: 'removes 1 and 2' } }] },
        code: 'nums = [2, 1, 5, 3]\nans = [-1]*len(nums)\nst = []\n\nfor i in range(len(nums)):\n    while st and nums[st[-1]] < nums[i]:\n        ans[st.pop()] = nums[i]\n    st.append(i)\n\nprint(ans)  # [5, 5, -1, -1]',
        questions: [
            { code: 'st = []\nfor num in [5, 3, 4]:\n    while st and st[-1] < num:\n        st.pop()\n    st.append(num)\nprint(st)', options: ['[5, 3, 4]', '[5, 4]', '[4]'], answer: '[5, 4]', why: '4 removes 3 because 3 is smaller, but 5 stays.' },
            { code: 'nums = [1, 2]\nans = [-1, -1]\nst = []\nfor i in range(2):\n    while st and nums[st[-1]] < nums[i]:\n        ans[st.pop()] = nums[i]\n    st.append(i)\nprint(ans)', options: ['[2, -1]', '[-1, 2]', '[2, 2]'], answer: '[2, -1]', why: '2 is the next bigger value for 1. Nothing comes after 2.' }
        ]
    },
    trees: {
        idea: 'A tree starts at a root, and each node has up to two children. Every child is the root of a smaller tree, so recursion fits well.',
        when: 'Do the work before the children, between them or after them.',
        picture: { nodes: [['1', 180, 24, true], ['2', 100, 82], ['3', 260, 82], ['4', 50, 140], ['5', 150, 140]], edges: [[0, 1], [0, 2], [1, 3], [1, 4]] },
        code: 'def depth(root):\n    if not root:\n        return 0\n    left = depth(root.left)\n    right = depth(root.right)\n    return 1 + max(left, right)',
        questions: [
            { code: 'tree = (1, (2, None, None), (3, None, None))\nlst = []\ndef dfs(root):\n    if not root:\n        return\n    dfs(root[1])\n    lst.append(root[0])\n    dfs(root[2])\ndfs(tree)\nprint(lst)', options: ['[1, 2, 3]', '[2, 1, 3]', '[2, 3, 1]'], answer: '[2, 1, 3]', why: 'It goes left first, then the node, then right.' },
            { code: 'tree = (1, (2, (4, None, None), None), (3, None, None))\ndef depth(root):\n    if not root:\n        return 0\n    return 1 + max(depth(root[1]), depth(root[2]))\nprint(depth(tree))', options: ['2', '3', '4'], answer: '3', why: 'The longest way down is 1, 2, 4.' }
        ]
    },
    bst: {
        idea: 'In a binary search tree, everything on the left is smaller and everything on the right is bigger. At each node you go only one way.',
        when: 'Use it to search in order. Reading left, node, right gives sorted values.',
        picture: { nodes: [['5', 180, 24, true], ['3', 100, 82, true], ['8', 260, 82], ['1', 50, 140], ['4', 150, 140, true]], edges: [[0, 1], [0, 2], [1, 3], [1, 4]] },
        code: 'def find(root, key):\n    if not root:\n        return False\n    if key < root.val:\n        return find(root.left, key)\n    if key > root.val:\n        return find(root.right, key)\n    return True',
        questions: [
            { code: 'tree = (5, (3, None, None), (8, None, None))\nlst = []\ndef dfs(root):\n    if not root:\n        return\n    dfs(root[1])\n    lst.append(root[0])\n    dfs(root[2])\ndfs(tree)\nprint(lst)', options: ['[5, 3, 8]', '[3, 5, 8]', '[8, 5, 3]'], answer: '[3, 5, 8]', why: 'Left, node, right always gives a search tree in order.' },
            { code: 'tree = (5, (3, (1, None, None), (4, None, None)), (8, None, None))\ncount = 0\nroot = tree\nwhile root:\n    count += 1\n    if root[0] == 4:\n        break\n    root = root[1] if 4 < root[0] else root[2]\nprint(count)', options: ['5', '3', '2'], answer: '3', why: 'It visits 5, then 3, then 4, and never looks at 8 or 1.' }
        ]
    },
    heap: {
        idea: 'A heap always gives you the smallest value quickly. It does not keep everything sorted, so it costs less than sorting.',
        when: 'Use it when you keep needing the smallest, the largest or the best k.',
        picture: { nodes: [['1', 180, 24, true], ['3', 100, 82], ['2', 260, 82], ['7', 50, 140], ['4', 150, 140]], edges: [[0, 1], [0, 2], [1, 3], [1, 4]] },
        code: 'import heapq\n\nheap = []\nfor num in [4, 1, 7]:\n    heapq.heappush(heap, num)\n\nprint(heapq.heappop(heap))  # 1\nprint(heapq.heappop(heap))  # 4',
        questions: [
            { code: 'import heapq\nheap = [5, 2, 9]\nheapq.heapify(heap)\nheapq.heappop(heap)\nprint(heap[0])', options: ['2', '5', '9'], answer: '5', why: '2 leaves first, so 5 is the smallest one left.' },
            { code: 'import heapq\nheap = []\nfor num in [3, 8, 5, 9]:\n    heapq.heappush(heap, num)\n    if len(heap) > 2:\n        heapq.heappop(heap)\nprint(heap[0])', options: ['3', '8', '9'], answer: '8', why: 'It keeps the two biggest, 8 and 9, and the smaller one is on top.' }
        ]
    },
    backtracking: {
        idea: 'Make a choice, go on, then undo it and try the next one. Undoing is what lets one list be used for every path.',
        when: 'Use it when you need every way: all subsets, orders or boards.',
        picture: { nodes: [['[ ]', 180, 24], ['[1]', 90, 82, true], ['[2]', 270, 82], ['[1,2]', 90, 140, true]], edges: [[0, 1], [0, 2], [1, 3]] },
        code: 'nums = [1, 2]\nways = []\n\ndef rec(i, ans):\n    if i == len(nums):\n        ways.append(ans[:])\n        return\n    ans.append(nums[i])  # choose\n    rec(i + 1, ans)\n    ans.pop()            # undo\n    rec(i + 1, ans)\n\nrec(0, [])\nprint(ways)  # [[1, 2], [1], [2], []]',
        questions: [
            { code: 'count = 0\ndef rec(i):\n    global count\n    if i == 3:\n        count += 1\n        return\n    rec(i + 1)\n    rec(i + 1)\nrec(0)\nprint(count)', options: ['6', '8', '3'], answer: '8', why: 'Two choices, three times, gives 2 × 2 × 2 ways.' },
            { code: 'ways = []\nans = []\nfor num in [1, 2]:\n    ans.append(num)\n    ways.append(ans[:])\n    ans.pop()\nprint(ways)', options: ['[[1], [2]]', '[[1], [1, 2]]', '[[], []]'], answer: '[[1], [2]]', why: 'The pop removes each choice before the next one is made.' }
        ]
    },
    greedy: {
        idea: 'Take the best choice right now and never go back. It is fast, but only right when you can say why the best choice now never hurts later.',
        when: 'Use it often with sorting, for meetings and other intervals.',
        picture: { rows: [{ label: 'ends', values: ['2', '4', '5', '9'], fill: [0, 1, 3], marks: { 0: 'take', 1: 'take', 3: 'take' } }] },
        code: 'meetings = [(1, 2), (3, 4), (1, 5), (6, 9)]\nmeetings.sort(key = lambda x: x[1])\n\ncount = 0\nlast = 0\nfor start, end in meetings:\n    if start >= last:\n        count += 1\n        last = end\nprint(count)  # 3',
        questions: [
            { code: 'coins = [4, 3, 1]\nleft = 6\ncount = 0\nfor coin in coins:\n    count += left // coin\n    left = left % coin\nprint(count)', options: ['2', '3', '6'], answer: '3', why: 'It takes 4, 1, 1. But 3 + 3 needs only 2, so greedy is wrong here.' },
            { code: 'last = 0\ncount = 0\nfor start, end in [(1, 3), (2, 4), (3, 5)]:\n    if start >= last:\n        count += 1\n        last = end\nprint(count)', options: ['1', '2', '3'], answer: '2', why: 'The second one starts before the first ends, so it is skipped.' }
        ]
    },
    graphs: {
        idea: 'A graph is dots joined by lines. DFS follows one path as far as it can. BFS looks at everything one step away, then two steps. Mark what you have visited.',
        when: 'Use BFS for the fewest steps. Use DFS to explore a whole group.',
        picture: { nodes: [['0', 50, 80, true], ['1', 150, 30], ['2', 150, 130], ['3', 260, 80]], edges: [[0, 1], [0, 2], [1, 3], [2, 3]] },
        code: 'from collections import deque\n\nadjList = [[1, 2], [3], [3], []]\ndist = [-1]*4\ndist[0] = 0\nque = deque([0])\n\nwhile que:\n    curr = que.popleft()\n    for val in adjList[curr]:\n        if dist[val] == -1:\n            dist[val] = dist[curr] + 1\n            que.append(val)\nprint(dist)  # [0, 1, 1, 2]',
        questions: [
            { code: 'adjList = [[1], [0], [3], [2], []]\nvisited = set()\ndef dfs(i):\n    visited.add(i)\n    for val in adjList[i]:\n        if val not in visited:\n            dfs(val)\ncount = 0\nfor i in range(5):\n    if i not in visited:\n        dfs(i)\n        count += 1\nprint(count)', options: ['2', '3', '5'], answer: '3', why: 'The groups are 0 with 1, 2 with 3, and 4 alone.' },
            { code: 'from collections import deque\nadjList = [[2, 1], [], [3], []]\nque = deque([0])\nlst = []\nwhile que:\n    curr = que.popleft()\n    lst.append(curr)\n    que.extend(adjList[curr])\nprint(lst)', options: ['[0, 2, 1, 3]', '[0, 2, 3, 1]', '[0, 1, 2, 3]'], answer: '[0, 2, 1, 3]', why: 'BFS finishes both neighbours of 0 before it goes to 3.' }
        ]
    },
    topo: {
        idea: 'Some things must come before others. Start with everything that needs nothing. When it is done, see what is free next.',
        when: 'Use it for courses, build steps or anything with "before".',
        picture: { nodes: [['maths', 50, 40, true], ['code', 50, 120, true], ['DSA', 190, 80], ['job', 310, 80]], edges: [[0, 2], [1, 2], [2, 3]] },
        code: 'from collections import deque\n\nadjList = [[2], [2], [3], []]\nindegree = [0, 0, 2, 1]\nque = deque([0, 1])\nlst = []\n\nwhile que:\n    curr = que.popleft()\n    lst.append(curr)\n    for val in adjList[curr]:\n        indegree[val] -= 1\n        if indegree[val] == 0:\n            que.append(val)\nprint(lst)  # [0, 1, 2, 3]',
        questions: [
            { code: 'edges = [(0, 2), (1, 2), (2, 3)]\nindegree = [0]*4\nfor u, v in edges:\n    indegree[v] += 1\nprint(indegree)', options: ['[1, 1, 1, 0]', '[0, 0, 2, 1]', '[0, 0, 1, 1]'], answer: '[0, 0, 2, 1]', why: 'It counts the arrows coming in. Two arrows point at 2.' },
            { code: 'edges = [(0, 1), (1, 0)]\nindegree = [0]*2\nfor u, v in edges:\n    indegree[v] += 1\nprint(indegree.count(0))', options: ['0', '1', '2'], answer: '0', why: 'Each waits for the other. That is a cycle, so nothing can start.' }
        ]
    },
    union: {
        idea: 'Every group has one leader. To join two groups, make one leader point to the other. Two things are together if they have the same leader.',
        when: 'Use it when groups keep joining and you ask "are these connected?"',
        picture: { nodes: [['0', 90, 30, true], ['1', 40, 110], ['2', 140, 110], ['3', 270, 30, true], ['4', 270, 110]], edges: [[1, 0], [2, 0], [4, 3]] },
        code: 'parent = [0, 1, 2, 3]\n\ndef find(x):\n    if parent[x] != x:\n        parent[x] = find(parent[x])\n    return parent[x]\n\ndef union(a, b):\n    parent[find(a)] = find(b)\n\nunion(0, 1)\nunion(1, 2)\nprint(find(0) == find(2))  # True',
        questions: [
            { code: 'parent = [0, 0, 1, 3]\ndef find(x):\n    if parent[x] != x:\n        return find(parent[x])\n    return x\nprint(find(2))', options: ['1', '0', '2'], answer: '0', why: '2 points to 1, and 1 points to 0, which is its own leader.' },
            { code: 'parent = list(range(4))\ndef find(x):\n    while parent[x] != x:\n        x = parent[x]\n    return x\nfor a, b in [(0, 1), (2, 3), (1, 0)]:\n    parent[find(a)] = find(b)\nprint(len(set(find(i) for i in range(4))))', options: ['1', '2', '3'], answer: '2', why: '0 and 1 join, 2 and 3 join, and the last pair is already together.' }
        ]
    },
    paths: {
        idea: 'When roads have different lengths, always go on from the closest place you have not finished. A heap finds it quickly. This is called Dijkstra.',
        when: 'Use it for the cheapest route when no cost is negative.',
        picture: { nodes: [['A', 50, 80, true], ['B', 170, 30], ['C', 170, 130, true], ['D', 300, 80]], edges: [[0, 1, '5'], [0, 2, '1'], [2, 1, '2'], [1, 3, '1']] },
        code: "import heapq\n\nadjList = {0: [(1, 5), (2, 1)], 1: [(3, 1)], 2: [(1, 2)], 3: []}\ndist = [float('inf')]*4\ndist[0] = 0\nheap = [(0, 0)]\n\nwhile heap:\n    cost, curr = heapq.heappop(heap)\n    if cost > dist[curr]:\n        continue\n    for val, road in adjList[curr]:\n        if cost + road < dist[val]:\n            dist[val] = cost + road\n            heapq.heappush(heap, (dist[val], val))\nprint(dist)  # [0, 3, 1, 4]",
        questions: [
            { code: 'direct = 10\nfirst = 3\nsecond = 4\nprint(min(direct, first + second))', options: ['10', '7', '3'], answer: '7', why: 'Two short roads can beat one long road.' },
            { code: 'import heapq\nheap = [(7, 1), (2, 3), (5, 2)]\nheapq.heapify(heap)\ncost, curr = heapq.heappop(heap)\nprint(curr)', options: ['1', '2', '3'], answer: '3', why: 'The heap gives the smallest cost, 2, and that belongs to place 3.' }
        ]
    },
    tries: {
        idea: 'A trie stores words letter by letter. Words that start the same way share the same path, so looking up a word takes only as many steps as it has letters.',
        when: 'Use it for autocomplete, or many words with the same beginning.',
        picture: { nodes: [['c', 50, 80, true], ['a', 140, 80, true], ['r', 230, 40], ['t', 230, 120]], edges: [[0, 1], [1, 2], [1, 3]] },
        code: "trie = {}\n\ndef add(word):\n    curr = trie\n    for ch in word:\n        if ch not in curr:\n            curr[ch] = {}\n        curr = curr[ch]\n    curr['end'] = True\n\nadd('car')\nadd('cat')\nprint(list(trie['c']['a']))  # ['r', 't']",
        questions: [
            { code: "trie = {}\nfor word in ['to', 'tea', 'in']:\n    curr = trie\n    for ch in word:\n        curr = curr.setdefault(ch, {})\nprint(len(trie))", options: ['3', '2', '7'], answer: '2', why: 'The first letters are only t and i.' },
            { code: "trie = {'c': {'a': {'r': {}}}}\ncurr = trie\nfor ch in 'ca':\n    curr = curr[ch]\nprint('r' in curr)", options: ['True', 'False'], answer: 'True', why: 'After c and a, the next letter can be r.' }
        ]
    },
    bits: {
        idea: 'Computers store numbers as 0s and 1s. You can change those bits directly: & keeps shared 1s, | joins them, ^ keeps the different ones, and << moves them left.',
        when: 'Use it to store many yes or no answers in one number.',
        picture: { rows: [{ label: '5', values: ['1', '0', '1'], fill: [0, 2] }, { label: '3', values: ['0', '1', '1'], fill: [1, 2] }, { label: '5 & 3', values: ['0', '0', '1'], fill: [2] }] },
        code: 'print(5 & 3)   # 1\nprint(5 | 3)   # 7\nprint(5 ^ 3)   # 6\nprint(1 << 3)  # 8\n\nans = 0\nfor num in [4, 7, 4]:\n    ans ^= num\nprint(ans)     # 7, because equal numbers cancel',
        questions: [
            { code: 'print(6 & 3)', options: ['2', '7', '9'], answer: '2', why: '6 is 110 and 3 is 011. Only the middle bit is shared.' },
            { code: 'ans = 0\nfor num in [2, 9, 2]:\n    ans ^= num\nprint(ans)', options: ['13', '9', '0'], answer: '9', why: 'The two 2s cancel each other, which leaves 9.' }
        ]
    },
    dp1: {
        idea: 'When recursion keeps solving the same small problem, save each answer. Then fill a table from the smallest case up, and each cell uses the ones before it.',
        when: 'Use it when an answer is built from smaller answers that repeat.',
        picture: { rows: [{ label: 'ways', values: ['1', '1', '2', '3', '5'], fill: [2, 3], marks: { 4: '2 + 3' } }] },
        code: '# ways to climb n stairs, 1 or 2 at a time\nn = 4\ndp = [0]*(n + 1)\ndp[0] = 1\ndp[1] = 1\n\nfor i in range(2, n + 1):\n    dp[i] = dp[i - 1] + dp[i - 2]\n\nprint(dp[n])  # 5',
        questions: [
            { code: 'dp = [1, 1]\nfor i in range(2, 6):\n    dp.append(dp[i - 1] + dp[i - 2])\nprint(dp[-1])', options: ['5', '8', '13'], answer: '8', why: 'The table is 1, 1, 2, 3, 5, 8.' },
            { code: 'nums = [2, 7, 9]\ntake, skip = 0, 0\nfor num in nums:\n    take, skip = skip + num, max(take, skip)\nprint(max(take, skip))', options: ['18', '11', '9'], answer: '11', why: 'It never takes two neighbours, and 2 + 9 is the best way.' }
        ]
    },
    dp2: {
        idea: 'Some answers need two things to describe them, such as a row and a column. Then the table is a grid, and each cell uses the cells next to it.',
        when: 'Use it for grids, two strings, or items with a limit.',
        picture: { rows: [{ values: ['1', '1', '1'] }, { values: ['1', '2', '3'], fill: [1] }, { values: ['1', '3', '6'], fill: [2] }] },
        code: '# ways through a 3 by 3 grid, only right or down\nn = 3\ndp = [[1]*n for _ in range(n)]\n\nfor i in range(1, n):\n    for j in range(1, n):\n        dp[i][j] = dp[i - 1][j] + dp[i][j - 1]\n\nprint(dp[-1][-1])  # 6',
        questions: [
            { code: 'dp = [[1]*3 for _ in range(2)]\nfor j in range(1, 3):\n    dp[1][j] = dp[0][j] + dp[1][j - 1]\nprint(dp[1])', options: ['[1, 2, 3]', '[1, 1, 1]', '[1, 2, 2]'], answer: '[1, 2, 3]', why: 'Each cell adds the one above and the one on its left.' },
            { code: "a, b = 'abc', 'ac'\ndp = [[0]*(len(b) + 1) for _ in range(len(a) + 1)]\nfor i in range(1, len(a) + 1):\n    for j in range(1, len(b) + 1):\n        if a[i - 1] == b[j - 1]:\n            dp[i][j] = 1 + dp[i - 1][j - 1]\n        else:\n            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])\nprint(dp[-1][-1])", options: ['1', '2', '3'], answer: '2', why: 'Both words share a and c in the same order.' }
        ]
    }
}

module.exports = { lessons }
