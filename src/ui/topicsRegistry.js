export const TOPIC_GROUPS = [
  {
    group: 'Overview',
    items: [
      { id: 'home', title: 'Home', tag: '3D', short: 'Interactive 3D showcase & topic directory.' }
    ]
  },
  {
    group: 'Linear',
    items: [
      { id: 'stack', title: 'Stack (LIFO)', tag: 'O(1)', short: 'Vertical tower with Push, Pop, Peek & parentheses check.' },
      { id: 'queue', title: 'Queue (FIFO)', tag: 'O(1)', short: 'Conveyor & circular ring with FRONT and REAR pointers.' },
      { id: 'singly-ll', title: 'Singly Linked List', tag: 'Nodes', short: 'Boxes with data + next pointers, reverse & traverse.' },
      { id: 'circular-ll', title: 'Circular Linked List', tag: 'Ring', short: '3D ring of nodes where tail loops back to HEAD.' }
    ]
  },
  {
    group: 'Recursion',
    items: [
      { id: 'hanoi', title: 'Tower of Hanoi', tag: '2^n-1', short: '3 pegs, 1–7 discs, recursive auto-solve & manual play.' }
    ]
  },
  {
    group: 'Matrix',
    items: [
      { id: 'sparse-matrix', title: 'Sparse Matrix', tag: 'Triplet', short: '3D grid, triplet table, matrix addition & transpose.' }
    ]
  },
  {
    group: 'Trees',
    items: [
      { id: 'binary-tree', title: 'Binary Tree', tag: 'BFS', short: 'Level-wise insertion with height, leaf & completeness info.' },
      { id: 'bst', title: 'Binary Search Tree', tag: 'O(log n)', short: 'Ordered search paths, insert & delete with left < root < right.' },
      { id: 'avl', title: 'AVL Tree', tag: 'Balanced', short: 'Balance factors & animated LL, RR, LR, RL rotations.' },
      { id: 'traversals', title: 'Tree Traversals', tag: '4 Modes', short: 'Inorder, Preorder, Postorder, Level-order & Compare All.' }
    ]
  }
];

export function getAllTopicCards() {
  return TOPIC_GROUPS.filter((g) => g.group !== 'Overview').flatMap((g) =>
    g.items.map((item) => ({ ...item, group: g.group }))
  );
}
