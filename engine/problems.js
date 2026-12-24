// slowest solution first, fastest last
const problems = [
    {
        id: 'pair',
        title: 'Pair with a target',
        like: 'Two Sum',
        text: 'You get a list of numbers and a target. Return True if two different places in the list add up to the target, otherwise False.',
        example: 'nums = [4, 9, 1, 6], target = 10  ->  True, because 4 + 6 = 10',
        fn: 'has_pair',
        start: 'def has_pair(nums, target):\n    ',
        tests: [
            [[[4, 9, 1, 6], 10], true],
            [[[5, 1, 2], 10], false],
            [[[5, 5], 10], true],
            [[[-3, 8, 2], 5], true],
            [[[], 4], false],
            [[[7], 14], false]
        ],
        hints: [
            'Pick one number. Which other number would you need to reach the target?',
            'Say you saw a 4 earlier. How could you know that later, without looking through the list again?'
        ],
        solutions: [
            {
                needs: ['arrays'], time: 'O(n²)', idea: 'Try every pair.',
                code: `def has_pair(nums, target):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] + nums[j] == target:
                return True

    return False`
            },
            {
                needs: ['sorting', 'pointers'], time: 'O(n log n)', idea: 'Sort, then move in from both ends.',
                code: `def has_pair(nums, target):
    nums.sort()
    start = 0
    end = len(nums) - 1

    while start < end:
        curSum = nums[start] + nums[end]
        if curSum == target:
            return True
        if curSum < target:
            start += 1
        else:
            end -= 1

    return False`
            },
            {
                needs: ['hashing'], time: 'O(n)', idea: 'Remember the numbers you have already seen.',
                code: `def has_pair(nums, target):
    visited = set()

    for num in nums:
        if target - num in visited:
            return True
        visited.add(num)

    return False`
            }
        ]
    },
    {
        id: 'subarrays',
        title: 'Stretches that add up to K',
        like: 'Subarray Sum Equals K',
        text: 'You get a list of whole numbers, which can be negative, and a number k. Count how many unbroken stretches of the list add up to exactly k.',
        example: 'nums = [1, 2, 3], k = 3  ->  2, because [1, 2] and [3] both add up to 3',
        fn: 'count_stretches',
        start: 'def count_stretches(nums, k):\n    ',
        tests: [
            [[[1, 2, 3], 3], 2],
            [[[1, 1, 1], 2], 2],
            [[[1, -1, 0], 0], 3],
            [[[3, 4, -7, 1, 3, 3, 1, -4], 7], 4],
            [[[5], 2], 0],
            [[[], 0], 0]
        ],
        hints: [
            'Fix where a stretch starts. What changes when it grows by one number?',
            'If the total up to here is 10 and k is 3, which earlier total would help you?'
        ],
        solutions: [
            {
                needs: ['arrays'], time: 'O(n²)', idea: 'Start at every place and keep a running total.',
                code: `def count_stretches(nums, k):
    count = 0

    for i in range(len(nums)):
        curSum = 0
        for j in range(i, len(nums)):
            curSum += nums[j]
            if curSum == k:
                count += 1

    return count`
            },
            {
                needs: ['prefix', 'hashing'], time: 'O(n)', idea: 'Count the earlier totals that are exactly k smaller.',
                code: `def count_stretches(nums, k):
    seen = {0: 1}
    curSum = 0
    count = 0

    for num in nums:
        curSum += num
        count += seen.get(curSum - k, 0)
        seen[curSum] = seen.get(curSum, 0) + 1

    return count`
            }
        ]
    },
    {
        id: 'unique',
        title: 'Longest run with no repeats',
        like: 'Longest Substring Without Repeating Characters',
        text: 'You get some text. Return the length of the longest unbroken piece in which no character appears twice.',
        example: 's = "abcab"  ->  3, for example "abc"',
        fn: 'longest_run',
        start: 'def longest_run(s):\n    ',
        tests: [
            [['abcab'], 3],
            [['zzzz'], 1],
            [['pwwkew'], 3],
            [[''], 0],
            [['abba'], 2],
            [['a b!a'], 4]
        ],
        hints: [
            'Start at one letter and keep going. When do you have to stop?',
            'When a repeat appears, do you really have to start again from the next letter?'
        ],
        solutions: [
            {
                needs: ['strings'], time: 'O(n³)', idea: 'Start at every letter and go on until one repeats.',
                code: `def longest_run(s):
    maxi = 0

    for i in range(len(s)):
        j = i
        while j < len(s) and s[j] not in s[i:j]:
            j += 1
        maxi = max(maxi, j - i)

    return maxi`
            },
            {
                needs: ['strings', 'window', 'hashing'], time: 'O(n)', idea: 'Slide a window and shrink it when a letter repeats.',
                code: `def longest_run(s):
    visited = set()
    start = 0
    maxi = 0

    for end in range(len(s)):
        while s[end] in visited:
            visited.remove(s[start])
            start += 1
        visited.add(s[end])
        maxi = max(maxi, end - start + 1)

    return maxi`
            }
        ]
    },
    {
        id: 'kth',
        title: 'Kth largest number',
        like: 'Kth Largest Element in an Array',
        text: 'You get a list of numbers and a number k. Return the kth largest number. Equal numbers count separately.',
        example: 'nums = [7, 2, 9, 4], k = 2  ->  7',
        fn: 'kth_largest',
        start: 'def kth_largest(nums, k):\n    ',
        tests: [
            [[[7, 2, 9, 4], 2], 7],
            [[[5, 5, 3], 2], 5],
            [[[1], 1], 1],
            [[[-1, -5, -2], 3], -5],
            [[[3, 2, 1, 5, 6, 4], 4], 3]
        ],
        hints: [
            'How would you find just the largest one? And then the next?',
            'Do you need every number in order, or only the k biggest?'
        ],
        solutions: [
            {
                needs: ['arrays'], time: 'O(n × k)', idea: 'Find and remove the largest, k times.',
                code: `def kth_largest(nums, k):
    ans = None

    for _ in range(k):
        maxi = 0
        for i in range(len(nums)):
            if nums[i] > nums[maxi]:
                maxi = i
        ans = nums.pop(maxi)

    return ans`
            },
            {
                needs: ['sorting'], time: 'O(n log n)', idea: 'Sort from largest to smallest and pick the kth.',
                code: `def kth_largest(nums, k):
    nums.sort(reverse = True)
    return nums[k - 1]`
            },
            {
                needs: ['heap'], time: 'O(n log k)', idea: 'Keep only the k biggest in a small heap.',
                code: `import heapq

def kth_largest(nums, k):
    heap = []

    for num in nums:
        heapq.heappush(heap, num)
        if len(heap) > k:
            heapq.heappop(heap)

    return heap[0]`
            }
        ]
    },
    {
        id: 'coins',
        title: 'Fewest coins',
        like: 'Coin Change',
        text: 'You get a list of coin values and an amount. You can use each coin as often as you like. Return the fewest coins that make the amount, or -1 if it is not possible.',
        example: 'coins = [1, 3, 4], amount = 6  ->  2, because 3 + 3 = 6',
        fn: 'fewest_coins',
        start: 'def fewest_coins(coins, amount):\n    ',
        tests: [
            [[[1, 3, 4], 6], 2],
            [[[1, 2, 5], 11], 3],
            [[[5], 3], -1],
            [[[2], 0], 0],
            [[[2, 5], 11], 4]
        ],
        hints: [
            'Suppose the last coin you use is 3. What smaller amount is left to make?',
            'Does the same leftover amount come up more than once?'
        ],
        solutions: [
            {
                needs: ['recursion'], time: 'grows very fast', idea: 'Try every coin as the next coin.',
                code: `def fewest_coins(coins, amount):
    def rec(left):
        if left == 0:
            return 0
        if left < 0:
            return float('inf')

        mini = float('inf')
        for coin in coins:
            mini = min(mini, 1 + rec(left - coin))
        return mini

    ans = rec(amount)
    return -1 if ans == float('inf') else ans`
            },
            {
                needs: ['recursion', 'hashing'], time: 'O(coins × amount)', idea: 'The same recursion, but remember each answer.',
                code: `def fewest_coins(coins, amount):
    memo = {}
    def rec(left):
        if left == 0:
            return 0
        if left < 0:
            return float('inf')

        if left in memo:
            return memo[left]

        mini = float('inf')
        for coin in coins:
            mini = min(mini, 1 + rec(left - coin))
        memo[left] = mini
        return memo[left]

    ans = rec(amount)
    return -1 if ans == float('inf') else ans`
            },
            {
                needs: ['dp1'], time: 'O(coins × amount)', idea: 'Build the answers up from 0 in a table.',
                code: `def fewest_coins(coins, amount):
    dp = [float('inf')]*(amount + 1)
    dp[0] = 0

    for i in range(1, amount + 1):
        for coin in coins:
            if i - coin >= 0:
                dp[i] = min(dp[i], 1 + dp[i - coin])

    return -1 if dp[-1] == float('inf') else dp[-1]`
            }
        ]
    }
]

module.exports = { problems }
