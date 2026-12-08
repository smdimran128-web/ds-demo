import * as THREE from 'three';
import { HanoiDS } from '../ds/HanoiDS.js';
import {
  createLabel,
  setMeshState,
  easeInOutCubic,
  easeOutCubic,
  disposeObject
} from '../core/ThreeHelpers.js';
import { showToast } from '../ui/Toast.js';

const PEG_X = { A: -3.6, B: 0, C: 3.6 };
const DISC_COLORS = [0x38bdf8, 0x6366f1, 0xa855f7, 0xec4899, 0xf97316, 0x14b8a6, 0x22c55e];
const BASE_Y = -2.1;
const DISC_H = 0.42;

export class HanoiPage {
  constructor() {
    this.ds = new HanoiDS(3);
    this.stageGroup = null;
    this.discMeshes = new Map(); // discId -> Mesh
    this.pegHitboxes = [];
    this.hudEl = null;
    this.manualMode = false;
    this.selectedPeg = null;
    this.currentCallText = 'Ready';
    this.displayedMoves = 0;
    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._downPos = { x: 0, y: 0 };
  }

  get meta() {
    return {
      id: 'hanoi',
      title: 'Tower of Hanoi',
      camera: { position: [0, 4.4, 10.6], target: [0, 0.2, 0] },
      info: {
        title: 'Tower of Hanoi (Recursion)',
        intro:
          'Move all discs from Peg A to Peg C using Peg B as auxiliary. Only one disc moves at a time, and a larger disc may never rest atop a smaller disc.',
        realWorld:
          'Classic demonstration of divide-and-conquer recursion, call stacks, and backup rotation schemes.',
        properties: [
          'Minimum number of moves for n discs is 2^n − 1',
          'Recursive decomposition: move n−1 to aux, move largest to dst, move n−1 to dst',
          'Supports 1 to 7 discs with Auto-Solve or interactive Manual Mode',
          'Rule check prevents placing a larger disc onto a smaller disc'
        ],
        complexity: [
          { op: 'Minimum Moves', time: 'O(2^n)', space: 'O(n)' },
          { op: 'Call Stack Depth', time: 'O(n)', space: 'O(n)' }
        ],
        snippets: {
          Recursive: `function hanoi(n, src, aux, dst) {\n  if (n === 0) return;\n  hanoi(n - 1, src, dst, aux);\n  moveDisc(src, dst);\n  hanoi(n - 1, aux, src, dst);\n}`
        }
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud }) {
    this.sceneManager = sceneManager;
    this.queue = queue;
    this.infoPanel = infoPanel;
    this.hudEl = topicHud;

    sceneManager.setGridY(BASE_Y - 0.35);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this.stageGroup = new THREE.Group();
    sceneManager.stageGroup.add(this.stageGroup);

    infoPanel.setTopicInfo(this.meta.info);
    this._buildStageFromSnapshot(this.ds.snapshot());
    this._updateHud();

    this._onPointerDown = (e) => {
      this._downPos = { x: e.clientX, y: e.clientY };
    };
    this._onPointerUp = (e) => this._handleCanvasClick(e);
    const dom = sceneManager.renderer.domElement;
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _discY(level) {
    return BASE_Y + 0.25 + level * (DISC_H + 0.04);
  }

  _buildStageFromSnapshot(snap) {
    while (this.stageGroup.children.length > 0) {
      disposeObject(this.stageGroup.children[0]);
    }
    this.discMeshes.clear();
    this.pegHitboxes = [];

    // Podium base
    const baseGeo = new THREE.BoxGeometry(11.4, 0.34, 3.2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.32,
      roughness: 0.4,
      metalness: 0.5
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(0, BASE_Y - 0.14, 0);
    this.stageGroup.add(base);

    const pegHeight = Math.max(3.0, snap.discCount * (DISC_H + 0.04) + 0.9);

    for (const pegName of ['A', 'B', 'C']) {
      const px = PEG_X[pegName];
      const rodGeo = new THREE.CylinderGeometry(0.12, 0.14, pegHeight, 20);
      const rodMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.25,
        metalness: 0.65,
        roughness: 0.25
      });
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.set(px, BASE_Y + pegHeight / 2, 0);
      rod.userData.pegName = pegName;
      this.stageGroup.add(rod);

      // Invisible generous click hitbox for manual mode
      const hitGeo = new THREE.CylinderGeometry(1.35, 1.35, pegHeight + 0.6, 12);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitbox = new THREE.Mesh(hitGeo, hitMat);
      hitbox.position.set(px, BASE_Y + pegHeight / 2, 0);
      hitbox.userData.pegName = pegName;
      this.stageGroup.add(hitbox);
      this.pegHitboxes.push(hitbox);

      const lbl = createLabel(`PEG ${pegName}`, 'node-label', [px, BASE_Y - 0.48, 1.35]);
      this.stageGroup.add(lbl);

      const stack = snap.pegs[pegName];
      stack.forEach((discNum, level) => {
        const radius = 0.48 + discNum * 0.155;
        const geo = new THREE.CylinderGeometry(radius, radius, DISC_H, 32);
        const col = DISC_COLORS[(discNum - 1) % DISC_COLORS.length];
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.35,
          roughness: 0.25,
          metalness: 0.4
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(px, this._discY(level), 0);
        mesh.userData.disc = discNum;
        mesh.userData.baseColor = col;
        mesh.add(createLabel(`${discNum}`, 'node-label', [0, 0, radius + 0.18]));
        this.stageGroup.add(mesh);
        this.discMeshes.set(discNum, mesh);
      });
    }
  }

  _restoreDiscAppearance(discNum) {
    const mesh = this.discMeshes.get(discNum);
    if (!mesh) return;
    const col = mesh.userData.baseColor;
    mesh.material.color.setHex(col);
    mesh.material.emissive.setHex(col);
    mesh.material.emissiveIntensity = 0.35;
  }

  _updateHud() {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    this.hudEl.innerHTML = `
      <div class="hud-title">Tower of Hanoi</div>
      <div class="hud-row"><span>Discs (n)</span><span class="hud-val">${this.ds.discCount}</span></div>
      <div class="hud-row"><span>Moves</span><span class="hud-val">${this.displayedMoves} / ${this.ds.optimalMoves} (2^n−1)</span></div>
      <div class="hud-row"><span>Mode</span><span class="hud-val">${this.manualMode ? (this.selectedPeg ? `Manual (From ${this.selectedPeg})` : 'Manual (Pick Peg)') : 'Auto-Solve'}</span></div>
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);font-family:var(--font-mono);color:var(--accent-yellow);font-size:0.74rem;">${this.currentCallText}</div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <label style="font-size:0.8rem;color:var(--text-secondary);display:flex;align-items:center;gap:6px;">
        Discs
        <select id="hanoi-disc-select" class="ctrl-select">
          ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
      </label>
      <button id="hanoi-solve-btn" class="btn primary">Auto-Solve</button>
      <button id="hanoi-manual-btn" class="btn">Manual Mode</button>
      <button id="hanoi-demo-btn" class="btn demo">Try It: Solve 4 Discs</button>
    `;

    const discSelect = wrap.querySelector('#hanoi-disc-select');
    const manualBtn = wrap.querySelector('#hanoi-manual-btn');

    discSelect.addEventListener('change', () => {
      this.manualMode = false;
      manualBtn.classList.remove('active-toggle');
      this.selectedPeg = null;
      this.queue.clear();
      this.ds.setDiscCount(Number(discSelect.value));
      this.displayedMoves = 0;
      this.currentCallText = 'Ready';
      this._buildStageFromSnapshot(this.ds.snapshot());
      this._updateHud();
      this.infoPanel.clearLog(`Configured ${this.ds.discCount} discs. Optimal moves = ${this.ds.optimalMoves}.`);
    });

    wrap.querySelector('#hanoi-solve-btn').addEventListener('click', () => {
      this.manualMode = false;
      manualBtn.classList.remove('active-toggle');
      this.selectedPeg = null;
      const res = this.ds.generateAutoSolve();
      this.displayedMoves = 0;
      this._runSteps(res.before, res.steps);
    });

    manualBtn.addEventListener('click', () => {
      this.manualMode = !this.manualMode;
      manualBtn.classList.toggle('active-toggle', this.manualMode);
      this.selectedPeg = null;
      if (this.manualMode) {
        this.queue.clear();
        this.ds.setDiscCount(Number(discSelect.value));
        this.displayedMoves = 0;
        this.currentCallText = 'Click a peg to select top disc, then click destination peg.';
        this._buildStageFromSnapshot(this.ds.snapshot());
        showToast('Manual Mode active: click source peg, then target peg.', 'info');
      }
      this._updateHud();
    });

    wrap.querySelector('#hanoi-demo-btn').addEventListener('click', () => {
      discSelect.value = '4';
      this.manualMode = false;
      manualBtn.classList.remove('active-toggle');
      this.selectedPeg = null;
      this.ds.setDiscCount(4);
      const res = this.ds.generateAutoSolve();
      this.displayedMoves = 0;
      this._runSteps(res.before, res.steps);
    });

    return wrap;
  }

  _handleCanvasClick(e) {
    if (!this.manualMode || this.queue.status === 'playing') return;
    const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
    if (dist > 6) return; // Ignore orbit drag

    const rect = this.sceneManager.renderer.domElement.getBoundingClientRect();
    this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this._raycaster.setFromCamera(this._pointer, this.sceneManager.camera);
    const hits = this._raycaster.intersectObjects(this.pegHitboxes, false);
    if (hits.length === 0) return;

    const peg = hits[0].object.userData.pegName;
    if (!this.selectedPeg) {
      if (this.ds.pegs[peg].length === 0) {
        showToast(`Peg ${peg} is empty — select a peg with a disc.`, 'error');
        return;
      }
      this.selectedPeg = peg;
      const topDisc = this.ds.pegs[peg][this.ds.pegs[peg].length - 1];
      setMeshState(this.discMeshes.get(topDisc), 'current');
      this.currentCallText = `Selected Disc ${topDisc} on Peg ${peg}. Click target peg.`;
      this._updateHud();
      return;
    }

    if (this.selectedPeg === peg) {
      const topDisc = this.ds.pegs[peg][this.ds.pegs[peg].length - 1];
      this._restoreDiscAppearance(topDisc);
      this.selectedPeg = null;
      this.currentCallText = 'Selection cleared.';
      this._updateHud();
      return;
    }

    const fromPeg = this.selectedPeg;
    this.selectedPeg = null;
    const res = this.ds.moveManual(fromPeg, peg);
    if (!res.ok) {
      showToast(res.error, 'error');
      const topDisc = this.ds.pegs[fromPeg][this.ds.pegs[fromPeg].length - 1];
      setMeshState(this.discMeshes.get(topDisc), 'error');
      setTimeout(() => this._restoreDiscAppearance(topDisc), 500);
      this.infoPanel.appendLog(res.error, 'error');
      this._updateHud();
      return;
    }

    this._runSteps(res.before, res.steps);
  }

  _runSteps(initialSnap, steps) {
    this._buildStageFromSnapshot(initialSnap);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        this.infoPanel.highlightStep(idx, step.type === 'invalid_move' ? 'error' : 'active');
        if (step.callText) {
          this.currentCallText = step.callText;
        }
        if (typeof step.moveCount === 'number') {
          this.displayedMoves = step.moveCount;
        }
        this._updateHud();
      },
      stepRunner: (step) => this._executeStep(step),
      onStepComplete: (step, idx) => {
        this.infoPanel.highlightStep(idx, step.type === 'invalid_move' ? 'error' : 'done');
        this._updateHud();
      }
    });
  }

  _executeStep(step) {
    if (step.type === 'call') {
      return null;
    }

    if (step.type === 'move_disc') {
      const mesh = this.discMeshes.get(step.disc);
      if (!mesh) return null;
      setMeshState(mesh, 'current');
      const startPos = mesh.position.clone();
      const targetX = PEG_X[step.to];
      const targetY = this._discY(step.toLevel);
      const liftY = BASE_Y + Math.max(3.6, this.ds.discCount * (DISC_H + 0.04) + 1.3);

      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (t < 0.3) {
            const p = easeOutCubic(t / 0.3);
            mesh.position.set(startPos.x, startPos.y + (liftY - startPos.y) * p, 0);
          } else if (t < 0.7) {
            const p = easeInOutCubic((t - 0.3) / 0.4);
            mesh.position.set(startPos.x + (targetX - startPos.x) * p, liftY, 0);
          } else {
            const p = easeOutCubic((t - 0.7) / 0.3);
            mesh.position.set(targetX, liftY + (targetY - liftY) * p, 0);
          }
        },
        onDone: () => {
          mesh.position.set(targetX, targetY, 0);
          this._restoreDiscAppearance(step.disc);
        }
      };
    }

    if (step.type === 'solved') {
      this.discMeshes.forEach((m) => setMeshState(m, 'visited'));
      showToast(`Tower of Hanoi solved in ${step.moveCount} moves!`, 'success');
      return {
        duration: step.duration,
        onUpdate: () => {},
        onDone: () => {
          this.discMeshes.forEach((_, d) => this._restoreDiscAppearance(d));
        }
      };
    }

    return null;
  }

  reset() {
    this.selectedPeg = null;
    this.ds.setDiscCount(this.ds.discCount);
    this.displayedMoves = 0;
    this.currentCallText = 'Ready';
    this._buildStageFromSnapshot(this.ds.snapshot());
    this._updateHud();
    this.infoPanel.clearLog(`Reset ${this.ds.discCount} discs on Peg A.`);
  }

  unmount() {
    const dom = this.sceneManager?.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this._onPointerDown);
      dom.removeEventListener('pointerup', this._onPointerUp);
    }
    this.discMeshes.clear();
    this.pegHitboxes = [];
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
