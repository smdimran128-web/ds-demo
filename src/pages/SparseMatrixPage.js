import * as THREE from 'three';
import { SparseMatrixDS } from '../ds/SparseMatrixDS.js';
import {
  createGlowingBox,
  createLabel,
  setMeshState,
  easeInOutCubic,
  disposeObject
} from '../core/ThreeHelpers.js';
import { showToast } from '../ui/Toast.js';

const CELL_SPACING = 1.65;

export class SparseMatrixPage {
  constructor() {
    this.ds = new SparseMatrixDS();
    this.stageGroup = null;
    this.cellMap = new Map(); // "r,c" -> { tile, block, row, col, value }
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'sparse-matrix',
      title: 'Sparse Matrix',
      camera: { position: [5.2, 6.2, 7.2], target: [0, 0.5, 0] },
      info: {
        title: 'Sparse Matrix (Triplet Representation)',
        intro:
          'A Sparse Matrix has mostly zero elements. Instead of storing all R×C entries, we store only non-zero entries as triplets (row, col, value).',
        realWorld:
          'Graph adjacency matrices, finite-element simulations, recommendation engines, and NLP TF-IDF vectors.',
        properties: [
          'Zero cells are faded tiles; non-zero cells rise as glowing 3D blocks',
          'Triplet table stores (row, col, value) sorted by row then column',
          'Transpose swaps (row, col) → (col, row) across the grid',
          'Sparse addition merges matching coordinates in O(k₁ + k₂) time'
        ],
        complexity: [
          { op: 'Space (Triplets)', time: '—', space: 'O(k)' },
          { op: 'Fast Transpose', time: 'O(cols + k)', space: 'O(cols + k)' },
          { op: 'Sparse Add', time: 'O(k₁ + k₂)', space: 'O(k₁ + k₂)' }
        ],
        snippets: {
          Triplets: `function toTriplets(grid) {\n  const out = [];\n  for (let r = 0; r < grid.length; r++)\n    for (let c = 0; c < grid[0].length; c++)\n      if (grid[r][c] !== 0) out.push([r, c, grid[r][c]]);\n  return out;\n}`,
          Transpose: `function transpose(triplets) {\n  return triplets\n    .map(([r, c, v]) => [c, r, v])\n    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);\n}`
        }
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud }) {
    this.sceneManager = sceneManager;
    this.queue = queue;
    this.infoPanel = infoPanel;
    this.hudEl = topicHud;

    sceneManager.setGridY(-1.2);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this.stageGroup = new THREE.Group();
    sceneManager.stageGroup.add(this.stageGroup);

    infoPanel.setTopicInfo(this.meta.info);
    this._renderGrid(this.ds.snapshot());
    this._updateHud(this.ds.snapshot());

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _cellPos(r, c, rows, cols) {
    const x = (c - (cols - 1) / 2) * CELL_SPACING;
    const z = (r - (rows - 1) / 2) * CELL_SPACING;
    return { x, z };
  }

  _renderGrid(snap) {
    while (this.stageGroup.children.length > 0) {
      disposeObject(this.stageGroup.children[0]);
    }
    this.cellMap.clear();

    for (let r = 0; r < snap.rows; r++) {
      for (let c = 0; c < snap.cols; c++) {
        const { x, z } = this._cellPos(r, c, snap.rows, snap.cols);
        const val = snap.grid[r][c];

        // Base faded zero tile
        const tileGeo = new THREE.BoxGeometry(1.36, 0.12, 1.36);
        const tileMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x1e293b,
          emissiveIntensity: 0.2,
          transparent: true,
          opacity: val === 0 ? 0.35 : 0.85
        });
        const tile = new THREE.Mesh(tileGeo, tileMat);
        tile.position.set(x, -0.5, z);
        if (val === 0) {
          tile.add(createLabel(`0`, 'node-label subtle', [0, 0.2, 0]));
        }
        this.stageGroup.add(tile);

        let block = null;
        if (val !== 0) {
          const h = Math.min(3.4, 0.55 + Math.abs(val) * 0.25);
          block = createGlowingBox(1.12, h, 1.12, 'idle');
          block.position.set(x, -0.44 + h / 2, z);
          block.add(createLabel(`(${r},${c}): ${val}`, 'node-label', [0, h / 2 + 0.32, 0]));
          this.stageGroup.add(block);
        }

        this.cellMap.set(`${r},${c}`, { tile, block, row: r, col: c, value: val });
      }
    }

    // Axis labels
    for (let r = 0; r < snap.rows; r++) {
      const { z } = this._cellPos(r, 0, snap.rows, snap.cols);
      this.stageGroup.add(createLabel(`R${r}`, 'node-label subtle', [-((snap.cols - 1) / 2) * CELL_SPACING - 1.2, -0.3, z]));
    }
    for (let c = 0; c < snap.cols; c++) {
      const { x } = this._cellPos(0, c, snap.rows, snap.cols);
      this.stageGroup.add(createLabel(`C${c}`, 'node-label subtle', [x, -0.3, -((snap.rows - 1) / 2) * CELL_SPACING - 1.2]));
    }
  }

  _updateHud(snap) {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    const total = snap.rows * snap.cols;
    const rowsHtml = snap.triplets
      .map((t) => `<tr><td>${t.row}</td><td>${t.col}</td><td style="color:var(--accent-cyan)">${t.value}</td></tr>`)
      .join('');

    this.hudEl.innerHTML = `
      <div class="hud-title">Triplet Representation (${snap.rows}×${snap.cols})</div>
      <div class="hud-row"><span>Non-Zero / Total</span><span class="hud-val">${snap.triplets.length} / ${total}</span></div>
      <table class="hud-table">
        <thead><tr><th>Row</th><th>Col</th><th>Val</th></tr></thead>
        <tbody>${rowsHtml || '<tr><td colspan="3">All Zeros</td></tr>'}</tbody>
      </table>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="sm-row" class="ctrl-input narrow" type="text" placeholder="Row" value="0" title="Row (0-3)" />
      <input id="sm-col" class="ctrl-input narrow" type="text" placeholder="Col" value="2" title="Col (0-3)" />
      <input id="sm-val" class="ctrl-input narrow" type="text" placeholder="Val" value="7" title="Value" />
      <button id="sm-set-btn" class="btn primary">Set Cell</button>
      <button id="sm-add-btn" class="btn">Add Matrix B</button>
      <button id="sm-trans-btn" class="btn">Transpose</button>
      <button id="sm-demo-btn" class="btn demo">Try It: Transpose</button>
    `;

    const rIn = wrap.querySelector('#sm-row');
    const cIn = wrap.querySelector('#sm-col');
    const vIn = wrap.querySelector('#sm-val');

    wrap.querySelector('#sm-set-btn').addEventListener('click', () => {
      const res = this.ds.setCell(rIn.value, cIn.value, vIn.value);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#sm-add-btn').addEventListener('click', () => {
      const res = this.ds.addMatrix();
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#sm-trans-btn').addEventListener('click', () => {
      const res = this.ds.transpose();
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#sm-demo-btn').addEventListener('click', () => {
      this.ds = new SparseMatrixDS();
      const res = this.ds.transpose();
      this._runSteps(res.before, res.steps);
    });

    return wrap;
  }

  _runSteps(initialSnap, steps) {
    this._renderGrid(initialSnap);
    this._updateHud(initialSnap);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        this.infoPanel.highlightStep(idx, 'active');
      },
      stepRunner: (step) => this._executeStep(step),
      onStepComplete: (step, idx) => {
        this.infoPanel.highlightStep(idx, 'done');
        if (step.snapshot) this._updateHud(step.snapshot);
      }
    });
  }

  _executeStep(step) {
    if (step.type === 'select_cell') {
      const cell = this.cellMap.get(`${step.row},${step.col}`);
      if (cell?.block) setMeshState(cell.block, 'current');
      else if (cell?.tile) setMeshState(cell.tile, 'current');
      return null;
    }

    if (step.type === 'update_cell' || step.type === 'add_cell') {
      this._renderGrid(step.snapshot);
      const cell = this.cellMap.get(`${step.row},${step.col}`);
      if (cell?.block) {
        setMeshState(cell.block, 'visited');
        const targetY = cell.block.position.y;
        return {
          duration: step.duration,
          onUpdate: (t) => {
            cell.block.position.y = targetY + (1 - easeInOutCubic(t)) * 0.9;
          }
        };
      }
      return null;
    }

    if (step.type === 'transpose_item') {
      const fromCell = this.cellMap.get(`${step.from.row},${step.from.col}`);
      if (!fromCell?.block) return null;
      const b = fromCell.block;
      setMeshState(b, 'current');
      const startPos = b.position.clone();
      const targetXZ = this._cellPos(step.to.row, step.to.col, this.ds.rows, this.ds.cols);
      const targetPos = new THREE.Vector3(targetXZ.x, startPos.y, targetXZ.z);
      return {
        duration: step.duration,
        onUpdate: (t) => {
          const e = easeInOutCubic(t);
          b.position.lerpVectors(startPos, targetPos, e);
          b.position.y = startPos.y + Math.sin(t * Math.PI) * 1.1;
        },
        onDone: () => {
          setMeshState(b, 'visited');
        }
      };
    }

    if (step.type === 'transpose_commit' || step.type === 'done') {
      this._renderGrid(step.snapshot);
      return null;
    }

    return null;
  }

  reset() {
    this.ds = new SparseMatrixDS();
    const snap = this.ds.snapshot();
    this._renderGrid(snap);
    this._updateHud(snap);
    this.infoPanel.clearLog('Sparse Matrix reset to 4×4 sample.');
  }

  unmount() {
    this.cellMap.clear();
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
