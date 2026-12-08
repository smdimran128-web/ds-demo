export class SinglyLinkedListDS {
  constructor(initialValues = [12, 24, 36, 48], maxSize = 9) {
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

  insertAtBeginning(rawValue) {
    return this.insertAtPosition(rawValue, 0);
  }

  insertAtEnd(rawValue) {
    return this.insertAtPosition(rawValue, this.nodes.length);
  }

  insertAtPosition(rawValue, rawPos) {
    const v = this._validateNumber(rawValue);
    if (!v.ok) return v;

    if (this.nodes.length >= this.maxSize) {
      return {
        ok: false,
        error: `List limit (${this.maxSize} nodes) reached for clear 3D layout.`,
        steps: [{ type: 'error', description: `Cannot insert: max ${this.maxSize} nodes reached.`, duration: 550 }]
      };
    }

    const posStr = String(rawPos ?? '').trim();
    if (posStr === '' || !/^\d+$/.test(posStr)) {
      return { ok: false, error: 'Position must be a non-negative integer.' };
    }
    const pos = Number(posStr);
    if (pos < 0 || pos > this.nodes.length) {
      return { ok: false, error: `Position must be between 0 and ${this.nodes.length}.` };
    }

    const before = this.snapshot();
    const newNode = { id: this._nextId++, value: v.value };
    const steps = [];

    if (pos > 0) {
      for (let i = 0; i < pos; i++) {
        steps.push({
          type: 'visit',
          index: i,
          nodeId: before[i].id,
          description: `Traverse node [${before[i].value}] at index ${i} towards position ${pos}.`,
          duration: 300
        });
      }
    }

    this.nodes.splice(pos, 0, newNode);
    const after = this.snapshot();

    steps.push({
      type: 'insert_node',
      index: pos,
      node: { ...newNode },
      snapshot: after,
      description:
        pos === 0
          ? `Create node [${v.value}], point its next to old HEAD, and update HEAD.`
          : `Link node [${v.value}] at index ${pos} (next → ${pos + 1 < after.length ? after[pos + 1].value : 'NULL'}).`,
      duration: 520
    });

    steps.push({
      type: 'done',
      snapshot: after,
      description: `Inserted [${v.value}] at index ${pos}. List length is ${after.length}.`,
      duration: 280
    });

    return { ok: true, before, after, steps };
  }

  deleteByValue(rawValue) {
    const v = this._validateNumber(rawValue);
    if (!v.ok) return v;

    if (this.nodes.length === 0) {
      return {
        ok: false,
        error: 'List is empty — nothing to delete.',
        steps: [{ type: 'error', description: 'Cannot delete from an empty list.', duration: 500 }]
      };
    }

    const before = this.snapshot();
    const targetIdx = this.nodes.findIndex((n) => n.value === v.value);
    const steps = [];
    const scanEnd = targetIdx === -1 ? before.length - 1 : targetIdx;

    for (let i = 0; i <= scanEnd; i++) {
      steps.push({
        type: 'visit',
        index: i,
        nodeId: before[i].id,
        description:
          before[i].value === v.value
            ? `Found [${v.value}] at index ${i}!`
            : `Inspect node [${before[i].value}] at index ${i} ≠ ${v.value}.`,
        duration: 320
      });
    }

    if (targetIdx === -1) {
      steps.push({
        type: 'not_found',
        description: `Reached NULL — value ${v.value} was not found in the list.`,
        duration: 550
      });
      return { ok: false, before, error: `Value ${v.value} not found in the list.`, steps };
    }

    const removed = this.nodes.splice(targetIdx, 1)[0];
    const after = this.snapshot();
    steps.push({
      type: 'delete_node',
      index: targetIdx,
      node: removed,
      snapshot: after,
      description:
        targetIdx === 0
          ? `Bypass old HEAD [${removed.value}] and advance HEAD pointer.`
          : `Relink node [${before[targetIdx - 1].value}].next past [${removed.value}] and free it.`,
      duration: 520
    });

    steps.push({
      type: 'done',
      snapshot: after,
      description: `Deleted [${removed.value}]. List length is now ${after.length}.`,
      duration: 280
    });

    return { ok: true, before, after, steps };
  }

  search(rawValue) {
    const v = this._validateNumber(rawValue);
    if (!v.ok) return v;

    const snap = this.snapshot();
    if (snap.length === 0) {
      return { ok: false, error: 'List is empty.', steps: [{ type: 'error', description: 'List is empty.', duration: 450 }] };
    }

    const steps = [];
    let foundIdx = -1;
    for (let i = 0; i < snap.length; i++) {
      const match = snap[i].value === v.value;
      steps.push({
        type: match ? 'found' : 'visit',
        index: i,
        nodeId: snap[i].id,
        description: match
          ? `Match! Found [${v.value}] at index ${i}.`
          : `Compare [${snap[i].value}] ≠ ${v.value} → follow next pointer.`,
        duration: 380
      });
      if (match) {
        foundIdx = i;
        break;
      }
    }

    if (foundIdx === -1) {
      steps.push({
        type: 'not_found',
        description: `Reached NULL. Value ${v.value} is not in the list.`,
        duration: 550
      });
    }

    return { ok: true, before: snap, after: snap, foundIndex: foundIdx, steps };
  }

  traverse() {
    const snap = this.snapshot();
    if (snap.length === 0) {
      return { ok: false, error: 'List is empty — nothing to traverse.' };
    }

    const steps = snap.map((n, i) => ({
      type: 'visit',
      index: i,
      nodeId: n.id,
      description: `Visit node ${i}: [${n.value}] → next = ${i + 1 < snap.length ? snap[i + 1].value : 'NULL'}.`,
      duration: 400
    }));
    steps.push({
      type: 'done',
      snapshot: snap,
      description: `Traversal complete: ${snap.map((n) => n.value).join(' → ')} → NULL.`,
      duration: 320
    });

    return { ok: true, before: snap, after: snap, steps };
  }

  reverse() {
    const before = this.snapshot();
    if (before.length <= 1) {
      return { ok: false, error: 'Need at least 2 nodes to demonstrate reversal.' };
    }

    const steps = [];
    for (let i = 0; i < before.length; i++) {
      steps.push({
        type: 'reverse_step',
        index: i,
        nodeId: before[i].id,
        prevValue: i === 0 ? 'NULL' : before[i - 1].value,
        description: `Reverse pointer of [${before[i].value}].next to ${i === 0 ? 'NULL' : `[${before[i - 1].value}]`}.`,
        duration: 460
      });
    }

    this.nodes.reverse();
    const after = this.snapshot();
    steps.push({
      type: 'reverse_complete',
      snapshot: after,
      description: `Update HEAD to [${after[0].value}]. Reversed list: ${after.map((n) => n.value).join(' → ')} → NULL.`,
      duration: 520
    });

    return { ok: true, before, after, steps };
  }
}
