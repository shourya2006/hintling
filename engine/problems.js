// Every solution is made of steps, and joining their code gives the whole solution, so the two
// can never disagree. Slowest solution first, fastest last
const join = (first, steps) => [first, ...steps.map((ele) => ele.code)].join('\n')
const way = (needs, time, idea, first, steps) => ({ needs, time, idea, steps: steps.map((ele) => ({ line: -1, ...ele })), code: join(first, steps) })

const LOOK = {
    title: 'Look at every number',
    say: 'To find two numbers that add up, first hold on to one of them. A loop lets you take each one in turn: 4, then 9, then 1.',
    how: 'Write a for loop where i goes through every place in nums. range(len(nums)) gives you those places.',
    code: '    for i in range(len(nums)):',
    why: 'i is a place, so nums[i] is the number you are holding.'
}
const PARTNER = {
    title: 'Try every partner',
    say: 'While you hold the 4, it has to meet each number after it: 9, then 1, then 6. That is a second loop inside the first one.',
    how: 'Inside the first loop, write another one with j. Start it at i + 1, so a number is never paired with itself.',
    code: '        for j in range(i + 1, len(nums)):',
    why: 'Starting at i + 1 also means that every pair comes only once.'
}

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
        solutions: [
            way(['arrays'], 'O(n²)', 'Try every pair.', 'def has_pair(nums, target):', [
                LOOK,
                PARTNER,
                {
                    title: 'Check the pair',
                    say: 'Now you hold two numbers, such as 4 and 6. If they add up to the target you are done, and you can stop at once.',
                    how: 'Add nums[i] and nums[j], and compare that with target. If they are equal, return True.',
                    code: '            if nums[i] + nums[j] == target:\n                return True',
                    why: 'return ends the whole function, so nothing after it is checked.'
                },
                {
                    title: 'Say no at the end',
                    say: 'When both loops finish without finding anything, there is no pair. Only then is the answer False.',
                    how: 'After both loops, return False. Line it up with the first for, not inside it.',
                    code: '\n    return False',
                    why: 'Inside a loop it would give up after the very first pair.'
                }
            ]),
            way(['sorting', 'pointers'], 'O(n log n)', 'Sort, then move in from both ends.', 'def has_pair(nums, target):', [
                {
                    title: 'Put them in order',
                    say: 'In a sorted list you always know which side has the bigger numbers. Sort first, so [4, 9, 1, 6] becomes [1, 4, 6, 9].',
                    how: 'Call sort on nums. It changes the list itself, so you do not need a new name.',
                    code: '    nums.sort()',
                    why: 'Now the small numbers are on the left and the big ones on the right.'
                },
                {
                    title: 'Stand at both ends',
                    say: 'Put one finger on the smallest number and one on the biggest. Those two are your first pair: 1 and 9.',
                    how: 'Make start equal to 0. Make end equal to the last place, which is one less than the length.',
                    code: '    start = 0\n    end = len(nums) - 1',
                    why: 'Places count from 0, so a list of 4 numbers ends at place 3.'
                },
                {
                    title: 'Add the two ends',
                    say: 'Keep adding the two numbers under your fingers until the fingers meet. The first sum is 1 + 9 = 10.',
                    how: 'Write a while loop that runs as long as start is less than end. Inside it, keep the sum of both numbers in curSum.',
                    code: '\n    while start < end:\n        curSum = nums[start] + nums[end]',
                    why: 'When the fingers meet only one number is left, and that is no pair.'
                },
                {
                    title: 'Stop when it fits',
                    say: 'If the sum is exactly the target, you found a pair and the work is over.',
                    how: 'Compare curSum with target. If they are equal, return True.',
                    code: '        if curSum == target:\n            return True',
                    why: 'One pair is enough, so there is no reason to go on.'
                },
                {
                    title: 'Move the right finger',
                    say: 'If the sum is too small you need a bigger number, so move the left finger right. If it is too big, move the other finger left.',
                    how: 'If curSum is less than target, add 1 to start. Otherwise take 1 away from end.',
                    code: '        if curSum < target:\n            start += 1\n        else:\n            end -= 1',
                    why: 'Every move drops a number that cannot be in any pair, so nothing is missed.'
                },
                {
                    title: 'Say no at the end',
                    say: 'When the fingers meet, every useful pair was tried. The answer is then False.',
                    how: 'After the while loop, return False. Line it up with the word while.',
                    code: '\n    return False',
                    why: 'It only runs when the loop never returned True.'
                }
            ]),
            way(['hashing'], 'O(n)', 'Remember the numbers you have already seen.', 'def has_pair(nums, target):', [
                {
                    title: 'Make a memory',
                    say: 'Trying every pair is slow. If you remember each number you pass, one walk through the list is enough. Start with an empty set.',
                    how: 'Make visited equal to set(). It is empty, because you have not passed any number yet.',
                    code: '    visited = set()',
                    why: 'A set tells you at once if a number is in it, however many it holds.'
                },
                {
                    title: 'Walk through once',
                    say: 'Take the numbers one at a time: 4, then 9, then 1, then 6. You need the numbers themselves, not their places.',
                    how: 'Write a for loop that puts each number of nums into num.',
                    code: '\n    for num in nums:',
                    why: 'One loop looks at each number once, so a list twice as long takes twice the time.'
                },
                {
                    title: 'Look for the partner',
                    say: 'With target 10, the number 6 needs a 4. If you already passed that 4, you have your pair.',
                    how: 'The partner is target - num. If it is in visited, return True.',
                    code: '        if target - num in visited:\n            return True',
                    why: 'The partner was passed earlier, so these are two different places.'
                },
                {
                    title: 'Remember this number',
                    say: 'If the partner is not there yet, it may still come. Remember the number you hold, so a later one can find it.',
                    how: 'After the check, call visited.add(num).',
                    code: '        visited.add(num)',
                    why: 'Adding it before the check would let a 5 find itself when the target is 10.'
                },
                {
                    title: 'Say no at the end',
                    say: 'When the walk is over and nothing was found, there is no pair.',
                    how: 'After the loop, return False. Line it up with the word for.',
                    code: '\n    return False',
                    why: 'Inside the loop it would give up after the first number.'
                }
            ])
        ],
        // LeetCode wants the two places instead of True
        outside: [
            way(['arrays'], 'O(n²)', 'Try every pair.', 'def twoSum(nums, target):', [
                LOOK,
                PARTNER,
                {
                    title: 'Check the pair',
                    say: 'Now you hold two numbers, such as 4 and 6. If they add up to the target, give back their two places.',
                    how: 'Add nums[i] and nums[j], and compare that with target. If they are equal, return a list with i and j.',
                    code: '            if nums[i] + nums[j] == target:\n                return [i, j]',
                    why: 'i and j are the places. nums[i] and nums[j] would be the numbers.'
                }
            ]),
            way(['hashing'], 'O(n)', 'Remember where each number was.', 'def twoSum(nums, target):', [
                {
                    title: 'Make a memory',
                    say: 'Trying every pair is slow. If you remember each number and its place, one walk through the list is enough. Start with an empty dictionary.',
                    how: 'Make visited equal to {}. Later the number is the key, and its place is the value.',
                    code: '    visited = {}',
                    why: 'A dictionary finds a number at once, and also tells you where it was.'
                },
                {
                    title: 'Walk through once',
                    say: 'Take the numbers one at a time. You have to give back places, so let i go through the places.',
                    how: 'Write a for loop where i goes through range(len(nums)).',
                    code: '\n    for i in range(len(nums)):',
                    why: 'With i you have both: the place is i, and the number is nums[i].'
                },
                {
                    title: 'Work out the partner',
                    say: 'With target 10, the number 6 needs a 4. So the partner is always the target minus the number you hold.',
                    how: 'Inside the loop, make rest equal to target - nums[i].',
                    code: '        rest = target - nums[i]',
                    why: 'Now you search for one exact number instead of trying them all.'
                },
                {
                    title: 'Did you pass it?',
                    say: 'If that partner is already in your memory, you have both places: the one you saved, and the one you are at.',
                    how: 'If rest is in visited, return a list with visited[rest] and i.',
                    code: '        if rest in visited:\n            return [visited[rest], i]',
                    why: 'visited[rest] is the place that you saved for the partner.'
                },
                {
                    title: 'Remember this one',
                    say: 'If the partner is not there yet, it may still come. Save the number you hold and its place, so a later number can find it.',
                    how: 'After the check, set visited[nums[i]] to i.',
                    code: '        visited[nums[i]] = i',
                    why: 'Saving it before the check would let a 5 find itself when the target is 10.'
                }
            ])
        ],
        outsideTests: [
            [[[4, 8, 1, 6], 10], [0, 3]],
            [[[5, 5], 10], [0, 1]],
            [[[3, 2, 4], 6], [1, 2]]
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
        solutions: [
            way(['arrays'], 'O(n²)', 'Start at every place and keep a running total.', 'def count_stretches(nums, k):', [
                {
                    title: 'Start counting at zero',
                    say: 'The answer is how many stretches fit. You have not found any yet, so begin with 0.',
                    how: 'Make count equal to 0, before any loop.',
                    code: '    count = 0',
                    why: 'Inside a loop it would go back to 0 on every turn.'
                },
                {
                    title: 'Choose where to start',
                    say: 'Every stretch begins somewhere: at the 1, at the 2 or at the 3. Try each beginning, with a new total each time.',
                    how: 'Write a loop where i goes through every place. Inside it, make curSum equal to 0.',
                    code: '\n    for i in range(len(nums)):\n        curSum = 0',
                    why: 'A new beginning must not keep the total of the one before it.'
                },
                {
                    title: 'Grow the stretch',
                    say: 'From that beginning, take one more number at a time. From the 1 the totals are 1, then 3, then 6.',
                    how: 'Inside the first loop, let j go from i to the end. Add nums[j] to curSum on every turn.',
                    code: '        for j in range(i, len(nums)):\n            curSum += nums[j]',
                    why: 'You only add one number each time, instead of adding the whole stretch again.'
                },
                {
                    title: 'Count a hit',
                    say: 'Whenever the total is exactly k, you found one more stretch. Keep going, because a longer one can fit too.',
                    how: 'Still inside the second loop, compare curSum with k. If they are equal, add 1 to count.',
                    code: '            if curSum == k:\n                count += 1',
                    why: 'Negative numbers can bring the total back to k later, so do not stop here.'
                },
                {
                    title: 'Give the count back',
                    say: 'After every beginning was tried, count holds the answer.',
                    how: 'After both loops, return count. Line it up with the first for.',
                    code: '\n    return count',
                    why: 'Inside a loop it would leave before all the stretches were tried.'
                }
            ]),
            way(['prefix', 'hashing'], 'O(n)', 'Count the earlier totals that are exactly k smaller.', 'def count_stretches(nums, k):', [
                {
                    title: 'Remember the totals',
                    say: 'If the total is 10 now and k is 3, an earlier total of 7 means the part in between adds up to 3. So remember how often each total came.',
                    how: 'Make seen a dictionary that already has the total 0 once: {0: 1}. Also make curSum and count equal to 0.',
                    code: '    seen = {0: 1}\n    curSum = 0\n    count = 0',
                    why: 'The total 0 is there from the start, for stretches that begin at the first number.'
                },
                {
                    title: 'Keep a running total',
                    say: 'Walk through the list once, and add each number to the total. For [1, 2, 3] the totals are 1, 3 and 6.',
                    how: 'Loop with num over nums, and add num to curSum.',
                    code: '\n    for num in nums:\n        curSum += num',
                    why: 'The total up to here minus an earlier total is the part in between.'
                },
                {
                    title: 'Look for the match',
                    say: 'Every earlier total that is exactly k smaller ends one good stretch right here. Add how often it came.',
                    how: 'Look up curSum - k in seen, with 0 if it is not there. Add that to count.',
                    code: '        count += seen.get(curSum - k, 0)',
                    why: 'get gives 0 for a total that never came, so nothing breaks.'
                },
                {
                    title: 'Save this total',
                    say: 'A later number may need the total you have now. Write down that it came once more.',
                    how: 'Set seen[curSum] to what it was before plus 1. Use get with 0 again.',
                    code: '        seen[curSum] = seen.get(curSum, 0) + 1',
                    why: 'Saving it after the look-up means a stretch is never empty, even when k is 0.'
                },
                {
                    title: 'Give the count back',
                    say: 'After one walk through the list, count holds the answer.',
                    how: 'After the loop, return count. Line it up with the word for.',
                    code: '\n    return count',
                    why: 'Every stretch was counted at the place where it ends.'
                }
            ])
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
        solutions: [
            way(['strings'], 'O(n³)', 'Start at every letter and go on until one repeats.', 'def longest_run(s):', [
                {
                    title: 'Remember the best',
                    say: 'You will find many runs and only want the longest one. Keep its length, starting at 0.',
                    how: 'Make maxi equal to 0, before any loop.',
                    code: '    maxi = 0',
                    why: 'For empty text there is no run at all, and then 0 is already right.'
                },
                {
                    title: 'Choose where to start',
                    say: 'A run can begin at any letter. For each beginning, a second place j shows how far the run has come.',
                    how: 'Loop with i through every place in s. Inside it, make j equal to i.',
                    code: '\n    for i in range(len(s)):\n        j = i',
                    why: 'At the start the run is empty, so both places are the same.'
                },
                {
                    title: 'Grow until it repeats',
                    say: 'Move j on while its letter is new. In "abcab" you can take a, b and c, but the next a is already in the run.',
                    how: 'Write a while loop: j is still inside s, and s[j] is not in s[i:j]. Inside it, add 1 to j.',
                    code: '        while j < len(s) and s[j] not in s[i:j]:\n            j += 1',
                    why: 's[i:j] is exactly the run so far. Checking j first keeps you inside the text.'
                },
                {
                    title: 'Keep the longest',
                    say: 'The run from i has j - i letters. If that beats your best so far, keep it.',
                    how: 'Set maxi to the bigger one of maxi and j - i.',
                    code: '        maxi = max(maxi, j - i)',
                    why: 'j stopped one place after the run, so j - i is its exact length.'
                },
                {
                    title: 'Give the best back',
                    say: 'After every beginning was tried, maxi is the answer.',
                    how: 'After the loop, return maxi. Line it up with the word for.',
                    code: '\n    return maxi',
                    why: 'Inside the loop you would only know the run from the first letter.'
                }
            ]),
            way(['strings', 'window', 'hashing'], 'O(n)', 'Slide a window and shrink it when a letter repeats.', 'def longest_run(s):', [
                {
                    title: 'Set up a window',
                    say: 'Starting again at every letter repeats work. Keep one window of letters that are all different, and slide it along.',
                    how: 'You need three things: an empty set visited for the letters inside, start equal to 0, and maxi equal to 0.',
                    code: '    visited = set()\n    start = 0\n    maxi = 0',
                    why: 'The set tells you at once if a letter is already inside the window.'
                },
                {
                    title: 'Move the right side',
                    say: 'Let the window grow by one letter on every turn. Its right side goes through the whole text once.',
                    how: 'Write a loop where end goes through every place in s.',
                    code: '\n    for end in range(len(s)):',
                    why: 's[end] is the new letter that wants to come in.'
                },
                {
                    title: 'Make room first',
                    say: 'If the new letter is already inside, drop letters from the left until its old copy is gone. For "abca" only the first a goes.',
                    how: 'While s[end] is in visited, remove s[start] from visited and add 1 to start.',
                    code: '        while s[end] in visited:\n            visited.remove(s[start])\n            start += 1',
                    why: 'The rest of the window is still fine, so you never start again from zero.'
                },
                {
                    title: 'Let it in and measure',
                    say: 'Now the new letter is safe to add. Then see if this window is the longest so far.',
                    how: 'Add s[end] to visited. Then set maxi to the bigger one of maxi and end - start + 1.',
                    code: '        visited.add(s[end])\n        maxi = max(maxi, end - start + 1)',
                    why: 'From place 2 to place 4 there are 3 letters, so you need the + 1.'
                },
                {
                    title: 'Give the best back',
                    say: 'When the right side reaches the end, maxi is the answer.',
                    how: 'After the loop, return maxi. Line it up with the word for.',
                    code: '\n    return maxi',
                    why: 'Each letter came in once and left at most once, and that is why it is fast.'
                }
            ])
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
        solutions: [
            way(['arrays'], 'O(n × k)', 'Find and remove the largest, k times.', 'def kth_largest(nums, k):', [
                {
                    title: 'Do it k times',
                    say: 'Take the largest number out, and then the next one is the second largest. After k times you hold the answer.',
                    how: 'Make ans equal to None. Then write a loop that runs k times.',
                    code: '    ans = None\n\n    for _ in range(k):',
                    why: 'The name _ says that you only count the turns and do not need the number.'
                },
                {
                    title: 'Guess the first one',
                    say: 'To find the largest, begin with a guess: the number at place 0. Then let the others try to beat it.',
                    how: 'Inside the loop, make maxi equal to 0. It is the place of the largest so far.',
                    code: '        maxi = 0',
                    why: 'You keep the place and not the number, because you need it to take the number out.'
                },
                {
                    title: 'Compare them all',
                    say: 'Go through every place. When a number beats your guess, its place is the new guess. In [7, 2, 9, 4] the 9 beats the 7.',
                    how: 'Loop with i over all places. If nums[i] is bigger than nums[maxi], set maxi to i.',
                    code: '        for i in range(len(nums)):\n            if nums[i] > nums[maxi]:\n                maxi = i',
                    why: 'After the loop nothing is bigger than nums[maxi].'
                },
                {
                    title: 'Take it out',
                    say: 'Remove the largest and keep it in ans. On the next turn, the second largest is on top.',
                    how: 'Use nums.pop(maxi), and put what it gives you into ans.',
                    code: '        ans = nums.pop(maxi)',
                    why: 'pop removes the number at that place, and hands it to you.'
                },
                {
                    title: 'Give the last one back',
                    say: 'The last number you took out was the kth largest.',
                    how: 'After the outer loop, return ans. Line it up with the first for.',
                    code: '\n    return ans',
                    why: 'ans was replaced on every turn, so it holds the one from turn k.'
                }
            ]),
            way(['sorting'], 'O(n log n)', 'Sort from largest to smallest and pick the kth.', 'def kth_largest(nums, k):', [
                {
                    title: 'Biggest first',
                    say: 'If the biggest number comes first, the kth largest is simply the kth one in the row. [7, 2, 9, 4] becomes [9, 7, 4, 2].',
                    how: 'Call sort on nums, and tell it reverse = True.',
                    code: '    nums.sort(reverse = True)',
                    why: 'Without reverse the smallest would come first.'
                },
                {
                    title: 'Pick the kth',
                    say: 'Now take the one you need. Places start at 0, so the 2nd number is at place 1.',
                    how: 'Return the number at place k - 1.',
                    code: '    return nums[k - 1]',
                    why: 'Equal numbers stay in the list, so each of them counts, as it should.'
                }
            ]),
            way(['heap'], 'O(n log k)', 'Keep only the k biggest in a small heap.', 'import heapq\n\ndef kth_largest(nums, k):', [
                {
                    title: 'A small club',
                    say: 'You do not need all numbers in order, only the k biggest ones. Keep those in a heap, which always knows its smallest member.',
                    how: 'Make heap equal to an empty list.',
                    code: '    heap = []',
                    why: 'heapq works on a normal list and keeps the smallest number at place 0.'
                },
                {
                    title: 'Let each one in',
                    say: 'Every number may join the club for a moment.',
                    how: 'Loop with num over nums. Push num into the heap with heapq.heappush.',
                    code: '\n    for num in nums:\n        heapq.heappush(heap, num)',
                    why: 'After a push the smallest is still at the front.'
                },
                {
                    title: 'Send the smallest out',
                    say: 'With more than k members, one has to go. The smallest can never be the kth largest, so drop that one.',
                    how: 'If the heap has more than k numbers, call heapq.heappop on it.',
                    code: '        if len(heap) > k:\n            heapq.heappop(heap)',
                    why: 'heappop always takes the smallest one.'
                },
                {
                    title: 'Read the answer',
                    say: 'At the end the club has the k biggest numbers. The smallest of them is the kth largest.',
                    how: 'After the loop, return heap[0].',
                    code: '\n    return heap[0]',
                    why: 'For [9, 7, 4, 2] and k = 2 the club is 9 and 7, and the smaller one is 7.'
                }
            ])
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
        solutions: [
            way(['recursion'], 'grows very fast', 'Try every coin as the next coin.', 'def fewest_coins(coins, amount):', [
                {
                    title: 'Ask a smaller question',
                    say: 'If you pay 4 of the 6 first, you only have to pay 2 more. That is the same question with a smaller amount, so let a function call itself.',
                    how: 'Inside your function, start a helper called rec. It gets left, the amount you still have to pay.',
                    code: '    def rec(left):',
                    why: 'rec(left) means: the fewest coins that make exactly left.'
                },
                {
                    title: 'Know when to stop',
                    say: 'When nothing is left, you need 0 more coins. When you paid too much, this way does not work at all.',
                    how: "If left is 0, return 0. If left is less than 0, return float('inf'), which is bigger than every real answer.",
                    code: "        if left == 0:\n            return 0\n        if left < 0:\n            return float('inf')",
                    why: 'A way that costs endless coins is never picked as the best one.'
                },
                {
                    title: 'Try each coin next',
                    say: 'Any coin could be the next one. For 6 with coins 1, 3 and 4, look at what is left: 5, 3 or 2. Keep the best.',
                    how: "Make mini equal to float('inf'). For each coin, compare mini with 1 + rec(left - coin), and keep the smaller one.",
                    code: "\n        mini = float('inf')\n        for coin in coins:\n            mini = min(mini, 1 + rec(left - coin))\n        return mini",
                    why: 'The 1 is the coin you use now, and rec finds the best for the rest.'
                },
                {
                    title: 'Start it and answer',
                    say: 'Ask your helper for the whole amount. If the answer is endless, no coins fit, and then you return -1.',
                    how: "Put rec(amount) into ans, outside the helper. Return -1 if ans is float('inf'), otherwise ans.",
                    code: "\n    ans = rec(amount)\n    return -1 if ans == float('inf') else ans",
                    why: 'Without this call the helper is only written down and never runs.'
                }
            ]),
            way(['recursion', 'hashing'], 'O(coins × amount)', 'The same recursion, but remember each answer.', 'def fewest_coins(coins, amount):', [
                {
                    title: 'A place for answers',
                    say: 'Plain recursion asks for the same amount many times. For 6 it works out 2 again and again. Keep every answer in a dictionary.',
                    how: 'Make memo equal to {}. Then start a helper called rec that gets left, the amount you still have to pay.',
                    code: '    memo = {}\n    def rec(left):',
                    why: 'memo[2] will hold the fewest coins for 2, so it is worked out only once.'
                },
                {
                    title: 'Know when to stop',
                    say: 'When nothing is left, you need 0 more coins. When you paid too much, this way does not work at all.',
                    how: "If left is 0, return 0. If left is less than 0, return float('inf'), which is bigger than every real answer.",
                    code: "        if left == 0:\n            return 0\n        if left < 0:\n            return float('inf')",
                    why: 'A way that costs endless coins is never picked as the best one.'
                },
                {
                    title: 'Look before you work',
                    say: 'If you already know the answer for this amount, give it back at once.',
                    how: 'If left is in memo, return memo[left].',
                    code: '\n        if left in memo:\n            return memo[left]',
                    why: 'This one check turns the slow recursion into a fast one.'
                },
                {
                    title: 'Try each coin next',
                    say: 'Any coin could be the next one. For 6 with coins 1, 3 and 4, look at what is left: 5, 3 or 2. Keep the best.',
                    how: "Make mini equal to float('inf'). For each coin, compare mini with 1 + rec(left - coin), and keep the smaller one.",
                    code: "\n        mini = float('inf')\n        for coin in coins:\n            mini = min(mini, 1 + rec(left - coin))",
                    why: 'The 1 is the coin you use now, and rec finds the best for the rest.'
                },
                {
                    title: 'Save it first',
                    say: 'Before you give the answer back, write it down for the next time somebody asks.',
                    how: 'Set memo[left] to mini, and then return memo[left].',
                    code: '        memo[left] = mini\n        return memo[left]',
                    why: 'If you only return it, the next call has to do all the work again.'
                },
                {
                    title: 'Start it and answer',
                    say: 'Ask your helper for the whole amount. If the answer is endless, no coins fit, and then you return -1.',
                    how: "Put rec(amount) into ans, outside the helper. Return -1 if ans is float('inf'), otherwise ans.",
                    code: "\n    ans = rec(amount)\n    return -1 if ans == float('inf') else ans",
                    why: 'Without this call the helper is only written down and never runs.'
                }
            ]),
            way(['dp1'], 'O(coins × amount)', 'Build the answers up from 0 in a table.', 'def fewest_coins(coins, amount):', [
                {
                    title: 'Make the table',
                    say: 'Keep one box for every amount from 0 to 6. Each box will hold the fewest coins for that amount. At first you know none of them.',
                    how: "Make dp a list with amount + 1 boxes, all float('inf').",
                    code: "    dp = [float('inf')]*(amount + 1)",
                    why: 'You need the + 1 because amount 0 has a box too.'
                },
                {
                    title: 'Fill the easy box',
                    say: 'There is one amount you already know. To make 0, you need no coins.',
                    how: 'Set dp[0] to 0.',
                    code: '    dp[0] = 0',
                    why: 'Every other box is built on this one, so without it they all stay endless.'
                },
                {
                    title: 'Go up one by one',
                    say: 'Work out 1, then 2, then 3. When you reach 6, all the smaller answers are ready. For each amount, try every coin as the last one.',
                    how: 'Loop with i from 1 to amount. Inside it, loop with coin over coins.',
                    code: '\n    for i in range(1, amount + 1):\n        for coin in coins:',
                    why: 'range stops before its end, so amount + 1 lets i reach the amount.'
                },
                {
                    title: 'Use a smaller answer',
                    say: 'If the last coin is 3 and the amount is 6, you need one coin more than the best way to make 3.',
                    how: 'If i - coin is not below 0, set dp[i] to the smaller one of dp[i] and 1 + dp[i - coin].',
                    code: '            if i - coin >= 0:\n                dp[i] = min(dp[i], 1 + dp[i - coin])',
                    why: 'Below 0 the coin is too big. Python would then quietly read a box from the other end.'
                },
                {
                    title: 'Read the last box',
                    say: 'The last box is the answer for the whole amount. If it is still endless, no coins fit.',
                    how: "Return -1 if dp[-1] is float('inf'), otherwise dp[-1].",
                    code: "\n    return -1 if dp[-1] == float('inf') else dp[-1]",
                    why: 'dp[-1] is the last box, the one for the full amount.'
                }
            ])
        ]
    }
]

module.exports = { problems }
