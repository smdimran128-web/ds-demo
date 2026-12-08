export class CircularLinkedListDS {
  constructor(initialValues = [10, 20, 30, 40], maxSize = 10) {
    this.maxSize = maxSize;
    this._nextId = 1;
    this.nodes = initialValues.slice(0, maxSize).map((v) => ({ id: this._nextId++, value: v }));
  }

  snapshot() {
    return this.nodes.map((n) => ({ ...n }));
  }

  _validateNumber(raw) {
    const str = String(raw ?? '').trim();
    if (str === '' || !/^-?\d+(\.\d+)?$/.test(str)) {
      return { ok: false, error: 'Please enter a valid number.' };
    }
    return { ok: true, value: Number(str) };
  }

  insertEnd(rawValue) {
    return this._insert(rawValue, false);
  }

  insertBeginning(rawValue) {
    return this._insert(rawValue, true);
  }

  _insert(rawValue, atHead) {
    const v = this._validateNumber(rawValue);
    if (!v.ok) return v;

    if (this.nodes.length >= this.maxSize) {
      return {
        ok: false,
        error: `Ring capacity (${this.maxSize} nodes) reached.`,
        steps: [{ type: 'error', description: `Cannot insert: max ${this.maxSize} nodes reached.`, duration: 500 }]
      };
    }

    const before = this.snapshot();
    const newNode = { id: this._nextId++, value: v.value };
    if (atHead) {
      this.nodes.unshift(newNode);
    } else {
      this.nodes.push(newNode);
    }
    const after = this.snapshot();

    const steps = [
      {
        type: 'insert_ring',
        node: { ...newNode },
        atHead,
        snapshot: after,
        description: atHead
          ? `Insert [${v.value}] as new HEAD and point tail's next pointer to [${v.value}].`
          : `Insert [${v.value}] at tail and link [${v.value}].next back to HEAD [${after[0].value}].`,
        duration: 540
      },
      {
        type: 'done',
        snapshot: after,
        description: `Ring updated (${after.length} nodes). Tail [${after[after.length - 1].value}] → HEAD [${after[0].value}].`,
        duration: 300
      }
    ];

    return { ok: true, before, after, steps };
  }

  deleteByValue(rawValue) {
    const v = this._validateNumber(rawValue);
    if (!v.ok) return v;

    if (this.nodes.length === 0) {
      return { ok: false, error: 'Circular list is empty.' };
    }

    const before = this.snapshot();
    const targetIdx = this.nodes.findIndex((n) => n.value === v.value);
    const steps = [];
    const scanEnd = targetIdx === -1 ? before.length - 1 : targetIdx;

    for (let i = 0; i <= scanEnd; i++) {
      steps.push({
        type: 'visit',
        index: i,
        description:
          before[i].value === v.value
            ? `Found [${v.value}] at ring index ${i}!`
            : `Check [${before[i].value}] ≠ ${v.value} → follow ring link.`,
        duration: 320
      });
    }

    if (targetIdx === -1) {
      steps.push({
        type: 'not_found',
        description: `Returned to HEAD — value ${v.value} not found in the ring.`,
        duration: 520
      });
      return { ok: false, before, error: `Value ${v.value} not found.`, steps };
    }

    const removed = this.nodes.splice(targetIdx, 1)[0];
    const after = this.snapshot();
    steps.push({
      type: 'delete_ring',
      node: removed,
      snapshot: after,
      description:
        after.length === 0
          ? `Deleted [${removed.value}]. Ring is now empty.`
          : `Remove [${removed.value}] and reconnect ring so tail [${after[after.length - 1].value}] points to HEAD [${after[0].value}].`,
      duration: 520
    });

    steps.push({
      type: 'done',
      snapshot: after,
      description: `Deleted [${removed.value}].`,
      duration: 280
    });

    return { ok: true, before, after, steps };
  }

  traverse() {
    const snap = this.snapshot();
    if (snap.length === 0) {
      return { ok: false, error: 'Circular list is empty — nothing to traverse.' };
    }

    const steps = snap.map((n, i) => ({
      type: 'visit',
      index: i,
      description: `Visit [${n.value}] → follow next to ${i + 1 < snap.length ? `[${snap[i + 1].value}]` : `HEAD [${snap[0].value}]`}.`,
      duration: 420
    }));

    steps.push({
      type: 'return_head',
      index: 0,
      description: `Pointer returned to HEAD [${snap[0].value}] — stop loop! Traversal complete.`,
      duration: 520
    });

    return { ok: true, before: snap, after: snap, steps };
  }
}
