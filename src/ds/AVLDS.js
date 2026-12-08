export class AVLDS {
  constructor(initialValues = [30, 20, 40, 10], maxNodes = 15) {
    this.maxNodes = maxNodes;
    this._nextId = 1;
    this.root = null;
    for (const v of initialValues) {
      this.root = this._insertNoSteps(this.root, v);
    }
  }

  _h(node) {
    return node ? node.height : 0;
  }

  _updateHeight(node) {
    if (!node) return;
    node.height = 1 + Math.max(this._h(node.left), this._h(node.right));
  }

  _bf(node) {
    return node ? this._h(node.left) - this._h(node.right) : 0;
  }

  _rotateRight(y) {
    const x = y.left;
    const T2 = x.right;
    x.right = y;
    y.left = T2;
    this._updateHeight(y);
    this._updateHeight(x);
    return x;
  }

  _rotateLeft(x) {
    const y = x.right;
    const T2 = y.left;
    y.left = x;
    x.right = T2;
    this._updateHeight(x);
    this._updateHeight(y);
    return y;
  }

  _insertNoSteps(node, val) {
    if (!node) return { id: this._nextId++, value: val, left: null, right: null, height: 1 };
    if (val < node.value) node.left = this._insertNoSteps(node.left, val);
    else if (val > node.value) node.right = this._insertNoSteps(node.right, val);
    else return node;

    this._updateHeight(node);
    const bf = this._bf(node);
    if (bf > 1 && val < node.left.value) return this._rotateRight(node);
    if (bf < -1 && val > node.right.value) return this._rotateLeft(node);
    if (bf > 1 && val > node.left.value) {
      node.left = this._rotateLeft(node.left);
      return this._rotateRight(node);
    }
    if (bf < -1 && val < node.right.value) {
      node.right = this._rotateRight(node.right);
      return this._rotateLeft(node);
    }
    return node;
  }

  _clone(node = this.root) {
    if (!node) return null;
    return {
      id: node.id,
      value: node.value,
      height: node.height,
      bf: this._bf(node),
      left: this._clone(node.left),
      right: this._clone(node.right)
    };
  }

  _count(node = this.root) {
    if (!node) return 0;
    return 1 + this._count(node.left) + this._count(node.right);
  }

  _contains(node, val) {
    if (!node) return false;
    if (node.value === val) return true;
    return val < node.value ? this._contains(node.left, val) : this._contains(node.right, val);
  }

  snapshot() {
    return { root: this._clone(this.root), count: this._count() };
  }

  _validateNum(raw) {
    const str = String(raw ?? '').trim();
    if (str === '' || !/^-?\d+(\.\d+)?$/.test(str)) {
      return { ok: false, error: 'Please enter a valid number.' };
    }
    return { ok: true, value: Number(str) };
  }

  insert(rawValue) {
    const v = this._validateNum(rawValue);
    if (!v.ok) return v;
    const val = v.value;

    if (this._count() >= this.maxNodes) {
      return { ok: false, error: `AVL tree limit (${this.maxNodes} nodes) reached.` };
    }

    const before = this.snapshot();
    if (this._contains(this.root, val)) {
      return {
        ok: false,
        before,
        error: `Duplicate value ${val} is not allowed in an AVL tree.`,
        steps: [{ type: 'error', description: `Duplicate rejected: ${val} already exists.`, duration: 550 }]
      };
    }

    const steps = [];
    const insertRec = (node) => {
      if (!node) {
        return { id: this._nextId++, value: val, left: null, right: null, height: 1 };
      }
      steps.push({
        type: 'compare',
        nodeId: node.id,
        description: val < node.value ? `${val} < ${node.value} → go LEFT.` : `${val} > ${node.value} → go RIGHT.`,
        duration: 330
      });
      if (val < node.value) node.left = insertRec(node.left);
      else node.right = insertRec(node.right);

      this._updateHeight(node);
      return node;
    };

    // First perform BST insertion so user sees the pre-rotation state and BF > 1!
    this.root = insertRec(this.root);
    steps.push({
      type: 'insert_raw',
      snapshot: this.snapshot(),
      description: `Inserted [${val}]. Recalculating balance factors up to root.`,
      duration: 480
    });

    // Now walk post-order to find & animate any rotations step-by-step
    const rebalance = (node) => {
      if (!node) return null;
      node.left = rebalance(node.left);
      node.right = rebalance(node.right);
      this._updateHeight(node);
      const bf = this._bf(node);

      if (bf > 1) {
        steps.push({
          type: 'unbalanced',
          nodeId: node.id,
          bf,
          snapshot: this.snapshot(),
          description: `Unbalanced node [${node.value}] (BF = +${bf} > 1) — red alert!`,
          duration: 620
        });
        if (this._bf(node.left) >= 0) {
          node = this._rotateRight(node);
          steps.push({
            type: 'rotate',
            rotation: 'LL',
            snapshot: this.snapshot(),
            description: `LL Case → Right Rotation around unbalanced node.`,
            duration: 650
          });
        } else {
          node.left = this._rotateLeft(node.left);
          steps.push({
            type: 'rotate',
            rotation: 'LR-1',
            snapshot: this.snapshot(),
            description: `LR Case (Step 1/2) → Left Rotation on left child.`,
            duration: 580
          });
          node = this._rotateRight(node);
          steps.push({
            type: 'rotate',
            rotation: 'LR-2',
            snapshot: this.snapshot(),
            description: `LR Case (Step 2/2) → Right Rotation on unbalanced node.`,
            duration: 620
          });
        }
      } else if (bf < -1) {
        steps.push({
          type: 'unbalanced',
          nodeId: node.id,
          bf,
          snapshot: this.snapshot(),
          description: `Unbalanced node [${node.value}] (BF = ${bf} < -1) — red alert!`,
          duration: 620
        });
        if (this._bf(node.right) <= 0) {
          node = this._rotateLeft(node);
          steps.push({
            type: 'rotate',
            rotation: 'RR',
            snapshot: this.snapshot(),
            description: `RR Case → Left Rotation around unbalanced node.`,
            duration: 650
          });
        } else {
          node.right = this._rotateRight(node.right);
          steps.push({
            type: 'rotate',
            rotation: 'RL-1',
            snapshot: this.snapshot(),
            description: `RL Case (Step 1/2) → Right Rotation on right child.`,
            duration: 580
          });
          node = this._rotateLeft(node);
          steps.push({
            type: 'rotate',
            rotation: 'RL-2',
            snapshot: this.snapshot(),
            description: `RL Case (Step 2/2) → Left Rotation on unbalanced node.`,
            duration: 620
          });
        }
      }
      return node;
    };

    // Rebalance bottom-up until tree is balanced (updating root references safely via parent wrapper)
    const runRebalance = () => {
      this.root = rebalance(this.root);
    };
    runRebalance();

    const after = this.snapshot();
    steps.push({
      type: 'done',
      snapshot: after,
      description: `AVL Tree balanced! All nodes satisfy |BF| ≤ 1.`,
      duration: 320
    });

    return { ok: true, before, after, steps };
  }

  delete(rawValue) {
    const v = this._validateNum(rawValue);
    if (!v.ok) return v;
    const val = v.value;
    if (!this.root) return { ok: false, error: 'AVL tree is empty.' };

    const before = this.snapshot();
    if (!this._contains(this.root, val)) {
      return {
        ok: false,
        before,
        error: `Value ${val} not found in AVL tree.`,
        steps: [{ type: 'error', description: `Value ${val} not found.`, duration: 500 }]
      };
    }

    const steps = [];
    const minNode = (n) => {
      let c = n;
      while (c.left) c = c.left;
      return c;
    };

    const delRec = (node, target) => {
      if (!node) return null;
      steps.push({
        type: 'compare',
        nodeId: node.id,
        description:
          target === node.value
            ? `Found [${target}] to delete.`
            : target < node.value
              ? `${target} < ${node.value} → go LEFT.`
              : `${target} > ${node.value} → go RIGHT.`,
        duration: 320
      });

      if (target < node.value) node.left = delRec(node.left, target);
      else if (target > node.value) node.right = delRec(node.right, target);
      else {
        if (!node.left || !node.right) {
          return node.left || node.right;
        }
        const succ = minNode(node.right);
        node.value = succ.value;
        node.right = delRec(node.right, succ.value);
      }
      this._updateHeight(node);
      return node;
    };

    this.root = delRec(this.root, val);
    steps.push({
      type: 'insert_raw',
      snapshot: this.snapshot(),
      description: `Removed [${val}]. Checking balance factors.`,
      duration: 450
    });

    const rebalanceAfterDel = (node) => {
      if (!node) return null;
      node.left = rebalanceAfterDel(node.left);
      node.right = rebalanceAfterDel(node.right);
      this._updateHeight(node);
      const bf = this._bf(node);

      if (bf > 1) {
        steps.push({
          type: 'unbalanced',
          nodeId: node.id,
          bf,
          snapshot: this.snapshot(),
          description: `Unbalanced node [${node.value}] (BF = +${bf}) after deletion!`,
          duration: 600
        });
        if (this._bf(node.left) >= 0) {
          node = this._rotateRight(node);
          steps.push({ type: 'rotate', rotation: 'LL', snapshot: this.snapshot(), description: `LL Rotation → Right Rotate.`, duration: 600 });
        } else {
          node.left = this._rotateLeft(node.left);
          steps.push({ type: 'rotate', rotation: 'LR-1', snapshot: this.snapshot(), description: `LR Rotation (1/2) → Left Rotate child.`, duration: 540 });
          node = this._rotateRight(node);
          steps.push({ type: 'rotate', rotation: 'LR-2', snapshot: this.snapshot(), description: `LR Rotation (2/2) → Right Rotate node.`, duration: 580 });
        }
      } else if (bf < -1) {
        steps.push({
          type: 'unbalanced',
          nodeId: node.id,
          bf,
          snapshot: this.snapshot(),
          description: `Unbalanced node [${node.value}] (BF = ${bf}) after deletion!`,
          duration: 600
        });
        if (this._bf(node.right) <= 0) {
          node = this._rotateLeft(node);
          steps.push({ type: 'rotate', rotation: 'RR', snapshot: this.snapshot(), description: `RR Rotation → Left Rotate.`, duration: 600 });
        } else {
          node.right = this._rotateRight(node.right);
          steps.push({ type: 'rotate', rotation: 'RL-1', snapshot: this.snapshot(), description: `RL Rotation (1/2) → Right Rotate child.`, duration: 540 });
          node = this._rotateLeft(node);
          steps.push({ type: 'rotate', rotation: 'RL-2', snapshot: this.snapshot(), description: `RL Rotation (2/2) → Left Rotate node.`, duration: 580 });
        }
      }
      return node;
    };

    this.root = rebalanceAfterDel(this.root);
    const after = this.snapshot();
    steps.push({ type: 'done', snapshot: after, description: `AVL delete & rebalance complete.`, duration: 300 });
    return { ok: true, before, after, steps };
  }
}
