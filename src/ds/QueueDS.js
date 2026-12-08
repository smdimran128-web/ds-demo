export class QueueDS {
  constructor(initialItems = [15, 30, 45], capacity = 7, mode = 'simple') {
    this.capacity = capacity;
    this.mode = mode; // 'simple' | 'circular'
    this.slots = new Array(capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.count = 0;

    initialItems.slice(0, capacity).forEach((val, idx) => {
      if (idx === 0) this.front = 0;
      this.rear = idx;
      this.slots[idx] = val;
      this.count += 1;
    });
  }

  setMode(mode) {
    this.mode = mode === 'circular' ? 'circular' : 'simple';
  }

  snapshot() {
    return {
      slots: [...this.slots],
      front: this.front,
      rear: this.rear,
      count: this.count,
      mode: this.mode,
      capacity: this.capacity
    };
  }

  isEmpty() {
    return this.count === 0;
  }

  isFull() {
    if (this.mode === 'circular') {
      return this.count >= this.capacity;
    }
    return this.rear >= this.capacity - 1;
  }

  peekValue() {
    if (this.isEmpty()) return null;
    return this.slots[this.front];
  }

  enqueue(rawValue) {
    const str = String(rawValue ?? '').trim();
    if (str === '' || !/^-?\d+(\.\d+)?$/.test(str)) {
      return { ok: false, error: 'Please enter a valid number to enqueue.' };
    }
    const num = Number(str);

    if (this.isFull()) {
      const reason =
        this.mode === 'simple' && this.front > 0
          ? `Simple Queue Overflow! REAR reached index ${this.capacity - 1} (switch to Circular Queue to reuse freed front slots).`
          : `Queue Overflow! Capacity (${this.capacity}) is full.`;
      return {
        ok: false,
        error: reason,
        steps: [{ type: 'overflow', description: reason, duration: 650 }]
      };
    }

    const before = this.snapshot();
    const prevRear = this.rear;
    if (this.isEmpty()) {
      this.front = 0;
      this.rear = 0;
    } else if (this.mode === 'circular') {
      this.rear = (this.rear + 1) % this.capacity;
    } else {
      this.rear += 1;
    }
    this.slots[this.rear] = num;
    this.count += 1;
    const after = this.snapshot();

    const wrapped = this.mode === 'circular' && prevRear !== -1 && this.rear < prevRear;
    const steps = [
      {
        type: 'advance_rear',
        fromRear: prevRear,
        toRear: this.rear,
        front: this.front,
        wrapped,
        description: wrapped
          ? `Circular wrap-around: REAR moves from ${prevRear} to (${prevRear} + 1) % ${this.capacity} = ${this.rear}.`
          : `Move REAR pointer to index ${this.rear}.`,
        duration: 420
      },
      {
        type: 'enqueue_insert',
        index: this.rear,
        value: num,
        snapshot: after,
        description: `Insert [${num}] at slot ${this.rear} (size: ${this.count}/${this.capacity}).`,
        duration: 500
      },
      {
        type: 'done',
        snapshot: after,
        description: `Enqueue complete. FRONT = ${this.front}, REAR = ${this.rear}.`,
        duration: 280
      }
    ];

    return { ok: true, before, after, steps };
  }

  dequeue() {
    if (this.isEmpty()) {
      return {
        ok: false,
        error: 'Queue Underflow! Queue is empty — nothing to dequeue.',
        steps: [{ type: 'underflow', description: 'Queue Underflow: FRONT is -1, cannot dequeue.', duration: 600 }]
      };
    }

    const before = this.snapshot();
    const removedIdx = this.front;
    const removedVal = this.slots[removedIdx];
    this.slots[removedIdx] = null;
    this.count -= 1;

    if (this.count === 0) {
      this.front = -1;
      this.rear = -1;
    } else if (this.mode === 'circular') {
      this.front = (this.front + 1) % this.capacity;
    } else {
      this.front += 1;
    }
    const after = this.snapshot();

    const wrapped = this.mode === 'circular' && this.front !== -1 && this.front < removedIdx;
    const steps = [
      {
        type: 'highlight_front',
        index: removedIdx,
        value: removedVal,
        description: `Locate FRONT element [${removedVal}] at slot ${removedIdx}.`,
        duration: 380
      },
      {
        type: 'dequeue_remove',
        index: removedIdx,
        value: removedVal,
        nextFront: this.front,
        wrapped,
        snapshot: after,
        description:
          this.front === -1
            ? `Remove [${removedVal}]. Queue is now empty (FRONT = -1, REAR = -1).`
            : wrapped
              ? `Remove [${removedVal}] and wrap FRONT around to slot ${this.front}.`
              : `Remove [${removedVal}] and advance FRONT to slot ${this.front}.`,
        duration: 520
      },
      {
        type: 'done',
        snapshot: after,
        description: `Dequeue complete. Returned ${removedVal}.`,
        duration: 280
      }
    ];

    return { ok: true, before, after, value: removedVal, steps };
  }

  peek() {
    if (this.isEmpty()) {
      return {
        ok: false,
        error: 'Queue Underflow! Queue is empty — nothing to peek.',
        steps: [{ type: 'underflow', description: 'Queue is empty. Nothing to peek at FRONT.', duration: 550 }]
      };
    }

    const snap = this.snapshot();
    const val = this.slots[this.front];
    return {
      ok: true,
      before: snap,
      after: snap,
      steps: [
        {
          type: 'highlight_front',
          index: this.front,
          value: val,
          description: `Read FRONT pointer at slot ${this.front}.`,
          duration: 380
        },
        {
          type: 'peek_confirm',
          index: this.front,
          value: val,
          description: `Peek returns [${val}] without removing it.`,
          duration: 460
        }
      ]
    };
  }

  /**
   * "Try It" demo: switches to Circular mode and demonstrates wrap-around.
   */
  runWrapAroundDemo() {
    this.mode = 'circular';
    this.slots = new Array(this.capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.count = 0;

    const initial = [10, 20, 30, 40, 50];
    initial.forEach((v, i) => {
      if (i === 0) this.front = 0;
      this.rear = i;
      this.slots[i] = v;
      this.count += 1;
    });

    const before = this.snapshot();
    const steps = [];

    const pushOp = (val) => {
      const r = this.enqueue(val);
      if (r.ok) steps.push(...r.steps.slice(0, -1));
    };
    const popOp = () => {
      const r = this.dequeue();
      if (r.ok) steps.push(...r.steps.slice(0, -1));
    };

    popOp(); // frees slot 0
    popOp(); // frees slot 1
    pushOp(60); // rear -> 5
    pushOp(70); // rear -> 6
    pushOp(80); // rear wraps -> 0!
    pushOp(90); // rear wraps -> 1!

    steps.push({
      type: 'done',
      snapshot: this.snapshot(),
      description: `Circular Queue Demo complete! REAR wrapped around to slot ${this.rear}.`,
      duration: 400
    });

    return { ok: true, before, after: this.snapshot(), steps };
  }
}
