export class StackDS {
  constructor(initialItems = [10, 25, 42], maxSize = 8) {
    this.maxSize = maxSize;
    this.items = [...initialItems];
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }

  isFull() {
    return this.items.length >= this.maxSize;
  }

  peekValue() {
    if (this.isEmpty()) return null;
    return this.items[this.items.length - 1];
  }

  push(rawValue) {
    const str = String(rawValue ?? '').trim();
    if (str === '' || !/^-?\d+(\.\d+)?$/.test(str)) {
      return {
        ok: false,
        error: 'Please enter a valid number to push onto the stack.'
      };
    }
    const num = Number(str);

    if (this.isFull()) {
      return {
        ok: false,
        error: `Stack Overflow! Maximum capacity of ${this.maxSize} blocks reached.`,
        steps: [
          {
            type: 'overflow',
            description: `Stack Overflow: cannot push ${num} because TOP is already at max index ${this.maxSize - 1}.`,
            duration: 650
          }
        ]
      };
    }

    const before = [...this.items];
    this.items.push(num);
    const newIndex = this.items.length - 1;

    return {
      ok: true,
      before,
      after: [...this.items],
      steps: [
        {
          type: 'spawn_above',
          value: num,
          index: newIndex,
          description: `Allocate new block [${num}] above the stack.`,
          duration: 380
        },
        {
          type: 'drop_in',
          value: num,
          index: newIndex,
          description: `Push [${num}] onto index ${newIndex} and move TOP pointer up.`,
          duration: 500
        },
        {
          type: 'done',
          index: newIndex,
          description: `Push complete. TOP is now ${newIndex} (value: ${num}).`,
          duration: 320
        }
      ]
    };
  }

  pop() {
    if (this.isEmpty()) {
      return {
        ok: false,
        error: 'Stack Underflow! The stack is empty — nothing to pop.',
        steps: [
          {
            type: 'underflow',
            description: 'Stack Underflow: TOP is -1, cannot pop from an empty stack.',
            duration: 650
          }
        ]
      };
    }

    const before = [...this.items];
    const popped = this.items.pop();
    const oldIndex = before.length - 1;

    return {
      ok: true,
      before,
      after: [...this.items],
      value: popped,
      steps: [
        {
          type: 'highlight_top',
          index: oldIndex,
          value: popped,
          description: `Access TOP element [${popped}] at index ${oldIndex}.`,
          duration: 380
        },
        {
          type: 'lift_out',
          index: oldIndex,
          value: popped,
          description: `Pop [${popped}] off the tower and decrement TOP to ${this.items.length - 1}.`,
          duration: 520
        },
        {
          type: 'done',
          index: this.items.length - 1,
          description: `Pop complete. Removed ${popped}; stack size is now ${this.items.length}.`,
          duration: 300
        }
      ]
    };
  }

  peek() {
    if (this.isEmpty()) {
      return {
        ok: false,
        error: 'Stack Underflow! Cannot peek an empty stack.',
        steps: [
          {
            type: 'underflow',
            description: 'Stack is empty (TOP = -1). Nothing to peek.',
            duration: 600
          }
        ]
      };
    }

    const topIdx = this.items.length - 1;
    const val = this.items[topIdx];

    return {
      ok: true,
      before: [...this.items],
      after: [...this.items],
      value: val,
      steps: [
        {
          type: 'highlight_top',
          index: topIdx,
          value: val,
          description: `Read TOP pointer (index ${topIdx}).`,
          duration: 420
        },
        {
          type: 'peek_confirm',
          index: topIdx,
          value: val,
          description: `Peek returns [${val}] without removing it from the stack.`,
          duration: 480
        }
      ]
    };
  }

  /**
   * Generates a complete animated balanced-parentheses check demo.
   */
  checkBalancedParentheses(expression = '{[()]}') {
    const clean = String(expression || '').replace(/\s+/g, '');
    if (!clean || !/^[()[\]{}]+$/.test(clean)) {
      return {
        ok: false,
        error: 'Enter brackets only using (), [], or {} (e.g. {[()]} or ([)]).'
      };
    }
    if (clean.length > this.maxSize) {
      return {
        ok: false,
        error: `Keep the demo expression up to ${this.maxSize} characters so it fits on the stack.`
      };
    }

    const pairs = { ')': '(', ']': '[', '}': '{' };
    const opening = new Set(['(', '[', '{']);
    const simStack = [];
    const steps = [];

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (opening.has(ch)) {
        simStack.push(ch);
        const idx = simStack.length - 1;
        steps.push({
          type: 'spawn_above',
          value: ch,
          index: idx,
          charIndex: i,
          expr: clean,
          description: `Char '${ch}' is an opening bracket -> prepare to push.`,
          duration: 320
        });
        steps.push({
          type: 'drop_in',
          value: ch,
          index: idx,
          charIndex: i,
          expr: clean,
          description: `Push '${ch}' onto the stack (TOP = ${idx}).`,
          duration: 420
        });
      } else {
        if (simStack.length === 0) {
          steps.push({
            type: 'paren_error',
            charIndex: i,
            expr: clean,
            description: `Unbalanced! Found closing '${ch}' at position ${i + 1}, but stack is empty.`,
            duration: 650
          });
          this.items = [];
          return { ok: true, balanced: false, before: [], steps };
        }
        const topIdx = simStack.length - 1;
        const topChar = simStack[topIdx];
        if (topChar !== pairs[ch]) {
          steps.push({
            type: 'paren_mismatch',
            index: topIdx,
            charIndex: i,
            expr: clean,
            description: `Mismatch! Closing '${ch}' does not match TOP '${topChar}'. Expression is NOT balanced.`,
            duration: 700
          });
          this.items = [...simStack];
          return { ok: true, balanced: false, before: [], steps };
        }
        simStack.pop();
        steps.push({
          type: 'highlight_top',
          index: topIdx,
          value: topChar,
          charIndex: i,
          expr: clean,
          description: `Closing '${ch}' matches TOP '${topChar}' -> pop '${topChar}'.`,
          duration: 360
        });
        steps.push({
          type: 'lift_out',
          index: topIdx,
          value: topChar,
          charIndex: i,
          expr: clean,
          description: `Popped '${topChar}' (stack size: ${simStack.length}).`,
          duration: 400
        });
      }
    }

    if (simStack.length > 0) {
      steps.push({
        type: 'paren_mismatch',
        index: simStack.length - 1,
        expr: clean,
        description: `Unbalanced! End of expression reached, but ${simStack.length} unclosed bracket(s) remain.`,
        duration: 650
      });
      this.items = [...simStack];
      return { ok: true, balanced: false, before: [], steps };
    }

    steps.push({
      type: 'paren_balanced',
      expr: clean,
      description: `Balanced! All brackets in "${clean}" matched and the stack is empty.`,
      duration: 500
    });
    this.items = [];
    return { ok: true, balanced: true, before: [], steps };
  }
}
