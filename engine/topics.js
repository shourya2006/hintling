// The topic map. "needs" must be known first; "helps" only makes a topic easier.
// This order is our own, put together after comparing several public roadmaps.
const video = (id, title, by) => ({ url: `https://www.youtube.com/watch?v=${id}`, title, by })
const list = (id, title, by) => ({ url: `https://www.youtube.com/playlist?list=${id}`, title, by })

const topics = [
    { id: 'complexity', name: 'Time and space', needs: [], helps: [], video: video('xGYsEqe9Vl0', '1.3 How Write and Analyze Algorithm', 'Abdul Bari') },
    { id: 'arrays', name: 'Arrays', needs: [], helps: [] },
    { id: 'strings', name: 'Strings', needs: ['arrays'], helps: [] },
    { id: 'sorting', name: 'Sorting', needs: ['arrays', 'complexity'], helps: [] },
    { id: 'hashing', name: 'Hash map and set', needs: ['arrays'], helps: ['strings'], video: video('KLlXCFG5TnA', 'Two Sum - HashMap', 'NeetCode') },
    { id: 'prefix', name: 'Prefix sum', needs: ['arrays'], helps: ['complexity'], video: video('2pndAmo_sMA', 'Range Sum Query Immutable', 'NeetCodeIO') },
    { id: 'pointers', name: 'Two pointers', needs: ['arrays'], helps: ['sorting'], video: video('UuiTKBwPgAo', 'Container with Most Water', 'NeetCode') },
    { id: 'window', name: 'Sliding window', needs: ['pointers'], helps: ['hashing'], video: list('PLgUwDviBIf0q7vrFA_HEWcqRqMpCXzYAL', 'Two Pointer and Sliding Window', 'take U forward') },
    { id: 'search', name: 'Binary search', needs: ['arrays', 'complexity'], helps: ['sorting'], video: video('s4DPM8ct1pI', 'Binary Search', 'NeetCode') },
    { id: 'answer', name: 'Search on the answer', needs: ['search'], helps: [], video: video('U2SozAs9RzA', 'Koko Eating Bananas', 'NeetCode') },
    { id: 'recursion', name: 'Recursion', needs: ['arrays'], helps: ['complexity'], video: list('PLgUwDviBIf0rGlzIn_7rsaR2FQ5e6ZOL9', 'Recursion and Backtracking', 'take U forward') },
    { id: 'linked', name: 'Linked list', needs: ['arrays'], helps: ['pointers'], video: video('G0_I-ZF0S38', 'Reverse Linked List', 'NeetCode') },
    { id: 'stack', name: 'Stack and queue', needs: ['arrays'], helps: ['linked'], video: video('WTzjTskDFMg', 'Valid Parentheses', 'NeetCode') },
    { id: 'monotonic', name: 'Monotonic stack', needs: ['stack'], helps: [], video: video('cTBiBSnjO3c', 'Daily Temperatures', 'NeetCode') },
    { id: 'trees', name: 'Binary trees', needs: ['recursion'], helps: ['linked', 'stack'], video: video('OnSn2XEQ4MY', 'Invert Binary Tree', 'NeetCode') },
    { id: 'bst', name: 'Binary search tree', needs: ['trees', 'search'], helps: [], video: list('PLgUwDviBIf0q8Hkd7bK2Bpryj2xVJk8Vk', 'Trees and BST', 'take U forward') },
    { id: 'heap', name: 'Heap', needs: ['arrays', 'complexity'], helps: ['trees', 'sorting'], video: video('HqPJF2L5h9U', '2.6.3 Heap, Heapify, Priority Queues', 'Abdul Bari') },
    { id: 'backtracking', name: 'Backtracking', needs: ['recursion'], helps: ['trees'], video: video('REOH22Xwdkk', 'Subsets', 'NeetCode') },
    { id: 'greedy', name: 'Greedy and intervals', needs: ['sorting'], helps: ['heap'], video: video('Yan0cv2cLy8', 'Jump Game', 'NeetCode') },
    { id: 'graphs', name: 'Graphs: BFS and DFS', needs: ['recursion', 'stack'], helps: ['trees'], video: list('PLDV1Zeh2NRsDGO4--qE8yH72HFL1Km93P', 'Graph Theory', 'WilliamFiset') },
    { id: 'topo', name: 'Topological sort', needs: ['graphs'], helps: [], video: video('cIBFEhD77b4', "Kahn's Algorithm", 'WilliamFiset') },
    { id: 'union', name: 'Union-find', needs: ['arrays'], helps: ['graphs'], video: video('ibjEGG7ylHk', 'Union Find', 'WilliamFiset') },
    { id: 'paths', name: 'Shortest paths', needs: ['graphs', 'heap'], helps: [], video: video('pSqmAO-m7Lk', 'Dijkstra', 'WilliamFiset') },
    { id: 'tries', name: 'Tries', needs: ['trees'], helps: ['hashing', 'strings'], video: video('oobqoCJlHA0', 'Implement Trie', 'NeetCode') },
    { id: 'bits', name: 'Bit manipulation', needs: ['arrays'], helps: [] },
    { id: 'dp1', name: '1-D DP', needs: ['recursion'], helps: ['backtracking', 'hashing'], video: video('Y0lT9Fck7qI', 'Climbing Stairs', 'NeetCode') },
    { id: 'dp2', name: '2-D DP', needs: ['dp1'], helps: [], video: list('PLgUwDviBIf0qUlt5H_kiKYaNSqJ81PMMY', 'DP Playlist', 'take U forward') }
]

module.exports = { topics }
