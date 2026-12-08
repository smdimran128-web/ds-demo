import { BinaryTreeDS } from './BinaryTreeDS.js';

export class TraversalsDS extends BinaryTreeDS {
  constructor(initialValues = [1, 2, 3, 4, 5, 6, 7], maxNodes = 15) {
    super(initialValues, maxNodes);
  }

  _collectOrder(mode) {
    const order = [];
    if (!this.root) return order;

    if (mode === 'inorder') {
      const dfs = (n) => {
        if (!n) return;
        dfs(n.left);
        order.push({ id: n.id, value: n.value });
        dfs(n.right);
      };
      dfs(this.root);
    } else if (mode === 'preorder') {
      const dfs = (n) => {
        if (!n) return;
        order.push({ id: n.id, value: n.value });
        dfs(n.left);
        dfs(n.right);
      };
      dfs(this.root);
    } else if (mode === 'postorder') {
      const dfs = (n) => {
        if (!n) return;
        dfs(n.left);
        dfs(n.right);
        order.push({ id: n.id, value: n.value });
      };
      dfs(this.root);
    } else {
      const q = [this.root];
      while (q.length > 0) {
        const n = q.shift();
        order.push({ id: n.id, value: n.value });
        if (n.left) q.push(n.left);
        if (n.right) q.push(n.right);
      }
    }
    return order;
  }

  runTraversal(mode) {
    if (!this.root) {
      return { ok: false, error: 'Tree is empty — add some nodes first.' };
    }
    const snap = this.snapshot();
    const order = this._collectOrder(mode);
    const labelMap = {
      inorder: 'Inorder (Left → Root → Right)',
      preorder: 'Preorder (Root → Left → Right)',
      postorder: 'Postorder (Left → Right → Root)',
      levelorder: 'Level-Order (BFS)'
    };

    const output = [];
    const steps = order.map((item, idx) => {
      output.push(item.value);
      return {
        type: 'visit_order',
        mode,
        nodeId: item.id,
        value: item.value,
        outputSoFar: [...output],
        visitedIds: order.slice(0, idx).map((o) => o.id),
        description: `${labelMap[mode]} — visit [${item.value}] → Output: [${output.join(', ')}]`,
        duration: 460
      };
    });

    steps.push({
      type: 'done',
      mode,
      outputSoFar: [...output],
      visitedIds: order.map((o) => o.id),
      description: `${labelMap[mode]} complete: [${output.join(' → ')}]`,
      duration: 380
    });

    return { ok: true, before: snap, after: snap, order, steps };
  }

  compareAllFour() {
    if (!this.root) {
      return { ok: false, error: 'Tree is empty — add some nodes first.' };
    }
    const snap = this.snapshot();
    const modes = ['inorder', 'preorder', 'postorder', 'levelorder'];
    const summary = {};
    const steps = [];

    for (const m of modes) {
      const order = this._collectOrder(m);
      summary[m] = order.map((o) => o.value);
      steps.push({
        type: 'compare_phase',
        mode: m,
        summary: { ...summary },
        description: `Starting ${m.toUpperCase()} traversal...`,
        duration: 300
      });
      const out = [];
      order.forEach((item, idx) => {
        out.push(item.value);
        steps.push({
          type: 'visit_order',
          mode: m,
          nodeId: item.id,
          value: item.value,
          outputSoFar: [...out],
          visitedIds: order.slice(0, idx).map((o) => o.id),
          summary: { ...summary },
          description: `[${m.toUpperCase()}] Visit [${item.value}] → [${out.join(', ')}]`,
          duration: 300
        });
      });
    }

    steps.push({
      type: 'done',
      summary,
      visitedIds: [],
      description: `All 4 traversals compared!`,
      duration: 400
    });

    return { ok: true, before: snap, after: snap, summary, steps };
  }
}
