export class HanoiDS {
  constructor(discCount = 3) {
    this.setDiscCount(discCount);
  }

  setDiscCount(n) {
    const num = Math.max(1, Math.min(7, Number(n) || 3));
    this.discCount = num;
    this.pegs = {
      A: Array.from({ length: num }, (_, i) => num - i), // bottom=n .. top=1
      B: [],
      C: []
    };
    this.moveCount = 0;
    return this.snapshot();
  }

  get optimalMoves() {
    return Math.pow(2, this.discCount) - 1;
  }

  snapshot() {
    return {
      discCount: this.discCount,
      pegs: {
        A: [...this.pegs.A],
        B: [...this.pegs.B],
        C: [...this.pegs.C]
      },
      moveCount: this.moveCount,
      optimalMoves: this.optimalMoves
    };
  }

  canMove(fromPeg, toPeg) {
    if (!this.pegs[fromPeg] || !this.pegs[toPeg] || fromPeg === toPeg) {
      return { ok: false, reason: 'Select a different target peg.' };
    }
    const src = this.pegs[fromPeg];
    const dst = this.pegs[toPeg];
    if (src.length === 0) {
      return { ok: false, reason: `Peg ${fromPeg} has no discs to move.` };
    }
    const disc = src[src.length - 1];
    if (dst.length > 0 && dst[dst.length - 1] < disc) {
      return {
        ok: false,
        reason: `Invalid move! Cannot place larger disc (${disc}) onto smaller disc (${dst[dst.length - 1]}).`
      };
    }
    return { ok: true, disc };
  }

  moveManual(fromPeg, toPeg) {
    const check = this.canMove(fromPeg, toPeg);
    if (!check.ok) {
      return {
        ok: false,
        error: check.reason,
        steps: [
          {
            type: 'invalid_move',
            from: fromPeg,
            to: toPeg,
            description: check.reason,
            duration: 500
          }
        ]
      };
    }

    const before = this.snapshot();
    const disc = this.pegs[fromPeg].pop();
    const toLevel = this.pegs[toPeg].length;
    this.pegs[toPeg].push(disc);
    this.moveCount += 1;
    const after = this.snapshot();
    const solved = this.pegs.C.length === this.discCount;

    const steps = [
      {
        type: 'move_disc',
        disc,
        from: fromPeg,
        to: toPeg,
        toLevel,
        moveCount: this.moveCount,
        callText: `manual(${disc}: ${fromPeg} → ${toPeg})`,
        callDepth: 0,
        description: `Move disc ${disc} from Peg ${fromPeg} to Peg ${toPeg} (Move #${this.moveCount}).`,
        duration: 520
      }
    ];

    if (solved) {
      steps.push({
        type: 'solved',
        moveCount: this.moveCount,
        description: `Solved! All ${this.discCount} discs moved to Peg C in ${this.moveCount} moves (optimal: ${this.optimalMoves}).`,
        duration: 500
      });
    }

    return { ok: true, before, after, solved, steps };
  }

  generateAutoSolve() {
    this.setDiscCount(this.discCount);
    const before = this.snapshot();
    const steps = [];
    let moves = 0;

    const solve = (n, src, aux, dst, depth) => {
      if (n === 0) return;
      steps.push({
        type: 'call',
        callText: `hanoi(${n}, ${src}, ${aux}, ${dst})`,
        callDepth: depth,
        description: `Call hanoi(n=${n}, src=${src}, aux=${aux}, dst=${dst})`,
        duration: 180
      });

      solve(n - 1, src, dst, aux, depth + 1);

      const disc = this.pegs[src].pop();
      const toLevel = this.pegs[dst].length;
      this.pegs[dst].push(disc);
      moves += 1;

      steps.push({
        type: 'move_disc',
        disc,
        from: src,
        to: dst,
        toLevel,
        moveCount: moves,
        callText: `hanoi(${n}, ${src}, ${aux}, ${dst}) → move disc ${disc}`,
        callDepth: depth,
        description: `Move #${moves}: Disc ${disc} from Peg ${src} → Peg ${dst}.`,
        duration: this.discCount >= 6 ? 280 : 480
      });

      solve(n - 1, aux, src, dst, depth + 1);
    };

    solve(this.discCount, 'A', 'B', 'C', 0);
    this.moveCount = moves;

    steps.push({
      type: 'solved',
      moveCount: moves,
      callText: 'Done',
      callDepth: 0,
      description: `Recursive solution complete in ${moves} = 2^${this.discCount} - 1 moves!`,
      duration: 450
    });

    return { ok: true, before, after: this.snapshot(), steps };
  }
}
