export class SparseMatrixDS {
  constructor(rows = 4, cols = 4, initialTriplets = [
    { row: 0, col: 1, value: 5 },
    { row: 1, col: 3, value: 8 },
    { row: 2, col: 0, value: 3 },
    { row: 3, col: 2, value: 6 }
  ]) {
    this.rows = rows;
    this.cols = cols;
    this.grid = this._emptyGrid(rows, cols);
    for (const t of initialTriplets) {
      if (t.row >= 0 && t.row < rows && t.col >= 0 && t.col < cols && t.value !== 0) {
        this.grid[t.row][t.col] = t.value;
      }
    }
  }

  _emptyGrid(r, c) {
    return Array.from({ length: r }, () => new Array(c).fill(0));
  }

  snapshot() {
    return {
      rows: this.rows,
      cols: this.cols,
      grid: this.grid.map((row) => [...row]),
      triplets: this.getTriplets()
    };
  }

  getTriplets() {
    const res = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] !== 0) {
          res.push({ row: r, col: c, value: this.grid[r][c] });
        }
      }
    }
    return res;
  }

  _validateInt(raw, min, max, name) {
    const str = String(raw ?? '').trim();
    if (str === '' || !/^-?\d+$/.test(str)) {
      return { ok: false, error: `${name} must be an integer.` };
    }
    const n = Number(str);
    if (n < min || n > max) {
      return { ok: false, error: `${name} must be between ${min} and ${max}.` };
    }
    return { ok: true, value: n };
  }

  setCell(rawRow, rawCol, rawVal) {
    const r = this._validateInt(rawRow, 0, this.rows - 1, 'Row');
    if (!r.ok) return r;
    const c = this._validateInt(rawCol, 0, this.cols - 1, 'Col');
    if (!c.ok) return c;
    const v = this._validateInt(rawVal, -20, 20, 'Value');
    if (!v.ok) return v;

    const before = this.snapshot();
    this.grid[r.value][c.value] = v.value;
    const after = this.snapshot();

    return {
      ok: true,
      before,
      after,
      steps: [
        {
          type: 'select_cell',
          row: r.value,
          col: c.value,
          description: `Locate cell (${r.value}, ${c.value}) in the ${this.rows}×${this.cols} matrix.`,
          duration: 360
        },
        {
          type: 'update_cell',
          row: r.value,
          col: c.value,
          value: v.value,
          snapshot: after,
          description:
            v.value === 0
              ? `Set (${r.value}, ${c.value}) = 0 (removed from triplet list).`
              : `Store triplet (${r.value}, ${c.value}, ${v.value}) — ${after.triplets.length} non-zero entries.`,
          duration: 500
        }
      ]
    };
  }

  transpose() {
    const before = this.snapshot();
    const oldTriplets = before.triplets;
    const nextGrid = this._emptyGrid(this.cols, this.rows);
    for (const t of oldTriplets) {
      nextGrid[t.col][t.row] = t.value;
    }
    const oldRows = this.rows;
    this.rows = this.cols;
    this.cols = oldRows;
    this.grid = nextGrid;
    const after = this.snapshot();

    const steps = oldTriplets.map((t) => ({
      type: 'transpose_item',
      from: { row: t.row, col: t.col, value: t.value },
      to: { row: t.col, col: t.row, value: t.value },
      description: `Transpose triplet (${t.row}, ${t.col}, ${t.value}) → (${t.col}, ${t.row}, ${t.value}).`,
      duration: 420
    }));

    steps.push({
      type: 'transpose_commit',
      snapshot: after,
      description: `Transpose complete! Triplet list sorted by new row (${after.triplets.length} non-zero entries).`,
      duration: 420
    });

    return { ok: true, before, after, steps };
  }

  addMatrix(otherTriplets = [
    { row: 0, col: 1, value: 4 },
    { row: 1, col: 2, value: 7 },
    { row: 2, col: 0, value: -3 },
    { row: 3, col: 3, value: 5 }
  ]) {
    const before = this.snapshot();
    const steps = [];

    for (const t of otherTriplets) {
      if (t.row < 0 || t.row >= this.rows || t.col < 0 || t.col >= this.cols) continue;
      const oldVal = this.grid[t.row][t.col];
      const newVal = oldVal + t.value;
      this.grid[t.row][t.col] = newVal;
      const snap = this.snapshot();
      steps.push({
        type: 'add_cell',
        row: t.row,
        col: t.col,
        added: t.value,
        oldVal,
        newVal,
        snapshot: snap,
        description:
          newVal === 0
            ? `Add B[${t.row},${t.col}]=${t.value} to A[${t.row},${t.col}]=${oldVal} → cancels to 0!`
            : `Add B[${t.row},${t.col}]=${t.value} to A[${t.row},${t.col}]=${oldVal} → ${newVal}.`,
        duration: 460
      });
    }

    const after = this.snapshot();
    steps.push({
      type: 'done',
      snapshot: after,
      description: `Sparse addition complete (${after.triplets.length} non-zero triplets).`,
      duration: 320
    });

    return { ok: true, before, after, steps };
  }
}
