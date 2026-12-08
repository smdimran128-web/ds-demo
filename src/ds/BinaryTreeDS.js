export class BinaryTreeDS {
  constructor(initialValues = [10, 20, 30, 40, 50, 60], maxNodes = 15) {
    this.maxNodes = maxNodes;
    this._nextId = 1;
    this.root = null;
    for (const v of initialValues) {
      this._insertImmediate(v);
    }
  }

  _insertImmediate(value) {
    const node = { id: this._nextId++, value, left: null, right: null };
    if (!this.root) {
      this.root = node;
      return node;
    }
    const q = [this.root];
    while (q.length > 0) {
      const curr = q.shift();
      if (!curr.left) {
        curr.left = node;
        return node;
      }
      if (!curr.right) {
        curr.right = node;
        return node;
      }
      q.push(curr.left, curr.right);
    }
    return node;
  }

  _clone(node = this.root) {
    if (!node) return null;
    return {
      id: node.id,
      value: node.value,
      left: this._clone(node.left),
      right: this._clone(node.right)
    };
  }

  countNodes(node = this.root) {
    if (!node) return 0;
    return 1 + this.countNodes(node.left) + this.countNodes(node.right);
  }

  getHeight(node = this.root) {
    if (!node) return 0;
    return 1 + Math.max(this.getHeight(node.left), this.getHeight(node.right));
  }

  getLeaves(node = this.root, out = []) {
    if (!node) return out;
    if (!node.left && !node.right) out.push(node.value);
    this.getLeaves(node.left, out);
    this.getLeaves(node.right, out);
    return out;
  }

  isFull(node = this.root) {
    if (!node) return true;
    if (!node.left && !node.right) return true;
    if (node.left && node.right) return this.isFull(node.left) && this.isFull(node.right);
    return false;
  }

  isComplete() {
    if (!this.root) return true;
    const q = [this.root];
    let seenNull = false;
    while (q.length > 0) {
      const curr = q.shift();
      if (!curr) {
        seenNull = true;
      } else {
        if (seenNull) return false;
        q.push(curr.left, curr.right);
      }
    }
    return true;
  }

  getProperties() {
    return {
      count: this.countNodes(),
      height: this.getHeight(),
      leaves: this.getLeaves(),
      full: this.isFull(),
      complete: this.isComplete()
    };
  }

  snapshot() {
    return {
      root: this._clone(this.root),
      props: this.getProperties()
    };
  }

  insertLevelWise(rawValue) {
    const str = String(rawValue ?? '').trim();
    if (str === '' || !/^-?\d+(\.\d+)?$/.test(str)) {
      return { ok: false, error: 'Please enter a valid number.' };
    }
    const val = Number(str);

    if (this.countNodes() >= this.maxNodes) {
      return {
        ok: false,
        error: `Tree limit (${this.maxNodes} nodes) reached for clean 3D view.`,
        steps: [{ type: 'error', description: `Max ${this.maxNodes} nodes reached.`, duration: 500 }]
      };
    }

    const before = this.snapshot();
    const steps = [];

    if (!this.root) {
      const newNode = { id: this._nextId++, value: val, left: null, right: null };
      this.root = newNode;
      const after = this.snapshot();
      steps.push({
        type: 'insert_node',
        nodeId: newNode.id,
        snapshot: after,
        description: `Tree is empty — insert [${val}] as the ROOT.`,
        duration: 500
      });
      return { ok: true, before, after, steps };
    }

    const q = [this.root];
    let targetParent = null;
    let side = null;

    while (q.length > 0) {
      const curr = q.shift();
      steps.push({
        type: 'visit',
        nodeId: curr.id,
        description: `BFS inspect node [${curr.value}] for an open child slot.`,
        duration: 300
      });
      if (!curr.left) {
        targetParent = curr;
        side = 'left';
        break;
      }
      if (!curr.right) {
        targetParent = curr;
        side = 'right';
        break;
      }
      q.push(curr.left, curr.right);
    }

    const newNode = { id: this._nextId++, value: val, left: null, right: null };
    targetParent[side] = newNode;
    const after = this.snapshot();

    steps.push({
      type: 'insert_node',
      nodeId: newNode.id,
      snapshot: after,
      description: `Insert [${val}] as ${side} child of [${targetParent.value}].`,
      duration: 520
    });
    steps.push({
      type: 'done',
      snapshot: after,
      description: `Level-wise insert complete. Height = ${after.props.height}, Leaves = [${after.props.leaves.join(', ')}].`,
      duration: 300
    });

    return { ok: true, before, after, steps };
  }

  deleteDeepest() {
    if (!this.root) {
      return { ok: false, error: 'Binary tree is empty.' };
    }
    const before = this.snapshot();
    if (!this.root.left && !this.root.right) {
      const removed = this.root;
      this.root = null;
      const after = this.snapshot();
      return {
        ok: true,
        before,
        after,
        steps: [
          {
            type: 'delete_node',
            nodeId: removed.id,
            snapshot: after,
            description: `Removed root [${removed.value}]. Tree is now empty.`,
            duration: 480
          }
        ]
      };
    }

    const q = [{ node: this.root, parent: null, side: null }];
    let last = null;
    while (q.length > 0) {
      last = q.shift();
      if (last.node.left) q.push({ node: last.node.left, parent: last.node, side: 'left' });
      if (last.node.right) q.push({ node: last.node.right, parent: last.node, side: 'right' });
    }

    last.parent[last.side] = null;
    const after = this.snapshot();
    return {
      ok: true,
      before,
      after,
      steps: [
        {
          type: 'visit',
          nodeId: last.node.id,
          description: `Locate deepest rightmost node [${last.node.value}].`,
          duration: 380
        },
        {
          type: 'delete_node',
          nodeId: last.node.id,
          snapshot: after,
          description: `Remove [${last.node.value}] from [${last.parent.value}].${last.side}.`,
          duration: 500
        }
      ]
    };
  }
}
