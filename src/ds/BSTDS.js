export class BSTDS {
  constructor(initialValues = [50, 30, 70, 20, 40, 60, 80], maxNodes = 15) {
    this.maxNodes = maxNodes;
    this._nextId = 1;
    this.root = null;
    for (const v of initialValues) {
      this._insertImmediate(v);
    }
  }

  _insertImmediate(value) {
    const newNode = { id: this._nextId++, value, left: null, right: null };
    if (!this.root) {
      this.root = newNode;
      return;
    }
    let curr = this.root;
    while (curr) {
      if (value === curr.value) return;
      if (value < curr.value) {
        if (!curr.left) { curr.left = newNode; return; }
        curr = curr.left;
      } else {
        if (!curr.right) { curr.right = newNode; return; }
        curr = curr.right;
      }
    }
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

  _count(node = this.root) {
    if (!node) return 0;
    return 1 + this._count(node.left) + this._count(node.right);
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
      return { ok: false, error: `BST node limit (${this.maxNodes}) reached.` };
    }

    const before = this.snapshot();
    const steps = [];

    if (!this.root) {
      const node = { id: this._nextId++, value: val, left: null, right: null };
      this.root = node;
      const after = this.snapshot();
      steps.push({
        type: 'insert_node',
        nodeId: node.id,
        snapshot: after,
        description: `Tree is empty — insert [${val}] as ROOT.`,
        duration: 500
      });
      return { ok: true, before, after, steps };
    }

    let curr = this.root;
    while (curr) {
      if (val === curr.value) {
        steps.push({
          type: 'duplicate',
          nodeId: curr.id,
          description: `Duplicate rejected! [${val}] already exists in the BST.`,
          duration: 600
        });
        return {
          ok: false,
          before,
          error: `Duplicate value ${val} is not allowed in a BST.`,
          steps
        };
      }
      if (val < curr.value) {
        steps.push({
          type: 'compare',
          nodeId: curr.id,
          description: `${val} < ${curr.value} → go LEFT.`,
          duration: 380
        });
        if (!curr.left) {
          const node = { id: this._nextId++, value: val, left: null, right: null };
          curr.left = node;
          const after = this.snapshot();
          steps.push({
            type: 'insert_node',
            nodeId: node.id,
            snapshot: after,
            description: `Insert [${val}] as left child of [${curr.value}].`,
            duration: 520
          });
          steps.push({ type: 'done', snapshot: after, description: `Inserted ${val} cleanly.`, duration: 280 });
          return { ok: true, before, after, steps };
        }
        curr = curr.left;
      } else {
        steps.push({
          type: 'compare',
          nodeId: curr.id,
          description: `${val} > ${curr.value} → go RIGHT.`,
          duration: 380
        });
        if (!curr.right) {
          const node = { id: this._nextId++, value: val, left: null, right: null };
          curr.right = node;
          const after = this.snapshot();
          steps.push({
            type: 'insert_node',
            nodeId: node.id,
            snapshot: after,
            description: `Insert [${val}] as right child of [${curr.value}].`,
            duration: 520
          });
          steps.push({ type: 'done', snapshot: after, description: `Inserted ${val} cleanly.`, duration: 280 });
          return { ok: true, before, after, steps };
        }
        curr = curr.right;
      }
    }
  }

  search(rawValue) {
    const v = this._validateNum(rawValue);
    if (!v.ok) return v;
    const val = v.value;
    const snap = this.snapshot();
    if (!this.root) return { ok: false, error: 'BST is empty.' };

    const steps = [];
    let curr = this.root;
    while (curr) {
      if (val === curr.value) {
        steps.push({
          type: 'found',
          nodeId: curr.id,
          description: `Found [${val}]! Search complete.`,
          duration: 550
        });
        return { ok: true, before: snap, after: snap, found: true, steps };
      }
      if (val < curr.value) {
        steps.push({
          type: 'compare',
          nodeId: curr.id,
          description: `${val} < ${curr.value} → search LEFT subtree.`,
          duration: 420
        });
        curr = curr.left;
      } else {
        steps.push({
          type: 'compare',
          nodeId: curr.id,
          description: `${val} > ${curr.value} → search RIGHT subtree.`,
          duration: 420
        });
        curr = curr.right;
      }
    }

    steps.push({
      type: 'not_found',
      description: `Reached NULL — value ${val} is not in the BST.`,
      duration: 520
    });
    return { ok: true, before: snap, after: snap, found: false, steps };
  }

  delete(rawValue) {
    const v = this._validateNum(rawValue);
    if (!v.ok) return v;
    const val = v.value;
    if (!this.root) return { ok: false, error: 'BST is empty.' };

    const before = this.snapshot();
    const steps = [];

    let curr = this.root;
    let parent = null;
    let side = null;

    while (curr && curr.value !== val) {
      steps.push({
        type: 'compare',
        nodeId: curr.id,
        description: val < curr.value ? `${val} < ${curr.value} → go LEFT.` : `${val} > ${curr.value} → go RIGHT.`,
        duration: 360
      });
      parent = curr;
      if (val < curr.value) {
        side = 'left';
        curr = curr.left;
      } else {
        side = 'right';
        curr = curr.right;
      }
    }

    if (!curr) {
      steps.push({
        type: 'not_found',
        description: `Value ${val} not found — nothing deleted.`,
        duration: 520
      });
      return { ok: false, before, error: `Value ${val} not found in BST.`, steps };
    }

    steps.push({
      type: 'found',
      nodeId: curr.id,
      description: `Located target [${val}] for deletion.`,
      duration: 380
    });

    if (!curr.left && !curr.right) {
      if (!parent) this.root = null;
      else parent[side] = null;
      const after = this.snapshot();
      steps.push({
        type: 'rebuild',
        snapshot: after,
        description: `[${val}] is a leaf node — remove directly.`,
        duration: 480
      });
    } else if (!curr.left || !curr.right) {
      const child = curr.left || curr.right;
      if (!parent) this.root = child;
      else parent[side] = child;
      const after = this.snapshot();
      steps.push({
        type: 'rebuild',
        snapshot: after,
        description: `[${val}] has 1 child — replace with child [${child.value}].`,
        duration: 480
      });
    } else {
      // Two children: find inorder successor
      let succParent = curr;
      let succ = curr.right;
      while (succ.left) {
        steps.push({
          type: 'compare',
          nodeId: succ.id,
          description: `Finding inorder successor: step left from [${succ.value}].`,
          duration: 340
        });
        succParent = succ;
        succ = succ.left;
      }
      steps.push({
        type: 'found',
        nodeId: succ.id,
        description: `Inorder successor is [${succ.value}]. Copy [${succ.value}] into [${curr.value}] and remove successor.`,
        duration: 460
      });
      curr.value = succ.value;
      if (succParent === curr) succParent.right = succ.right;
      else succParent.left = succ.right;
      const after = this.snapshot();
      steps.push({
        type: 'rebuild',
        snapshot: after,
        description: `Deletion of ${val} complete; BST invariant preserved.`,
        duration: 460
      });
    }

    return { ok: true, before, after: this.snapshot(), steps };
  }
}
