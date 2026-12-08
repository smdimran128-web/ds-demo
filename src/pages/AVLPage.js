import * as THREE from 'three';
import { AVLDS } from '../ds/AVLDS.js';
import { TreeRenderer } from '../core/TreeRenderer.js';
import { showToast } from '../ui/Toast.js';

export class AVLPage {
  constructor() {
    this.ds = new AVLDS([30, 20, 40, 10], 15);
    this.stageGroup = null;
    this.renderer3d = null;
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'avl',
      title: 'AVL Tree',
      camera: { position: [0, 1.6, 10.4], target: [0, 0, 0] },
      info: {
        title: 'AVL Tree (Self-Balancing BST)',
        intro:
          'An AVL Tree maintains Balance Factor BF = height(left) − height(right) ∈ {−1, 0, +1} at every node using LL, RR, LR, and RL rotations.',
        realWorld:
          'In-memory lookup indexes and latency-sensitive dictionaries requiring strict O(log n) worst-case bounds.',
        properties: [
          'Balance Factor (BF) badge displayed on every node',
          '|BF| > 1 triggers a red unbalanced flash followed by rotation',
          'Single rotations: LL (Right Rotate) and RR (Left Rotate)',
          'Double rotations: LR (Left then Right) and RL (Right then Left)'
        ],
        complexity: [
          { op: 'Search', time: 'O(log n)', space: 'O(log n)' },
          { op: 'Insert + Rebalance', time: 'O(log n)', space: 'O(log n)' },
          { op: 'Delete + Rebalance', time: 'O(log n)', space: 'O(log n)' }
        ],
        snippets: {
          RotateRight: `rotateRight(y) {\n  const x = y.left, T2 = x.right;\n  x.right = y;\n  y.left = T2;\n  updateHeight(y); updateHeight(x);\n  return x;\n}`,
          Rebalance: `const bf = height(n.left) - height(n.right);\nif (bf > 1 && val < n.left.val) return rotateRight(n); // LL\nif (bf < -1 && val > n.right.val) return rotateLeft(n); // RR\nif (bf > 1 && val > n.left.val) { n.left = rotateLeft(n.left); return rotateRight(n); } // LR\nif (bf < -1 && val < n.right.val) { n.right = rotateRight(n.right); return rotateLeft(n); } // RL`
        }
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud }) {
    this.sceneManager = sceneManager;
    this.queue = queue;
    this.infoPanel = infoPanel;
    this.hudEl = topicHud;

    sceneManager.setGridY(-3.2);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this.stageGroup = new THREE.Group();
    sceneManager.stageGroup.add(this.stageGroup);
    this.renderer3d = new TreeRenderer(this.stageGroup, { showBalanceFactor: true });

    infoPanel.setTopicInfo(this.meta.info);
    const snap = this.ds.snapshot();
    this.renderer3d.renderImmediate(snap.root);
    this._updateHud(snap.count, 'Insert 5 (LL) or 25 (LR) to trigger rotation!');

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _updateHud(count, note = 'All nodes balanced (|BF| ≤ 1)') {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    this.hudEl.innerHTML = `
      <div class="hud-title">AVL Tree</div>
      <div class="hud-row"><span>Nodes</span><span class="hud-val">${count} / ${this.ds.maxNodes}</span></div>
      <div class="hud-row"><span>Root</span><span class="hud-val">${this.ds.root?.value ?? '∅'} (BF ${this.ds.root ? this.ds._bf(this.ds.root) : 0})</span></div>
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);color:var(--accent-yellow);font-family:var(--font-mono);font-size:0.74rem;">${note}</div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="avl-val" class="ctrl-input" type="text" placeholder="Value" value="5" />
      <button id="avl-ins-btn" class="btn primary">Insert</button>
      <button id="avl-del-btn" class="btn">Delete</button>
      <button id="avl-ll-btn" class="btn demo">Try It: LL Rotate (5)</button>
      <button id="avl-lr-btn" class="btn demo">Try It: LR Rotate (15)</button>
    `;

    const input = wrap.querySelector('#avl-val');
    const handle = (res) => {
      if (!res.ok && !res.steps) {
        showToast(res.error, 'error');
        return;
      }
      if (!res.ok) showToast(res.error, 'error');
      this._runSteps(res.before ?? this.ds.snapshot(), res.steps, res.ok ? 'done' : 'error');
    };

    wrap.querySelector('#avl-ins-btn').addEventListener('click', () => handle(this.ds.insert(input.value)));
    wrap.querySelector('#avl-del-btn').addEventListener('click', () => handle(this.ds.delete(input.value)));

    wrap.querySelector('#avl-ll-btn').addEventListener('click', () => {
      this.ds = new AVLDS([30, 20, 40, 10], 15);
      handle(this.ds.insert('5'));
    });

    wrap.querySelector('#avl-lr-btn').addEventListener('click', () => {
      this.ds = new AVLDS([30, 20, 40, 10], 15);
      handle(this.ds.insert('15'));
    });

    return wrap;
  }

  _runSteps(initialSnap, steps, terminalStatus = 'done') {
    this.renderer3d.renderImmediate(initialSnap.root);
    this._updateHud(initialSnap.count);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        const isErr = step.type === 'unbalanced' || step.type === 'error';
        this.infoPanel.highlightStep(idx, isErr ? 'error' : 'active');
        this._updateHud(this.ds.snapshot().count, step.description);
      },
      stepRunner: (step) => {
        if (step.type === 'compare') {
          this.renderer3d.setNodeState(step.nodeId, 'current');
          return null;
        }
        if (step.type === 'insert_raw') {
          return this.renderer3d.animateTransition(step.snapshot.root, step.duration);
        }
        if (step.type === 'unbalanced') {
          this.renderer3d.renderImmediate(step.snapshot.root);
          this.renderer3d.setNodeState(step.nodeId, 'error');
          return {
            duration: step.duration,
            onUpdate: (t) => {
              const entry = this.renderer3d.nodeMeshes.get(step.nodeId);
              if (entry) {
                const s = 1 + Math.sin(t * Math.PI * 3) * 0.16;
                entry.mesh.scale.set(s, s, s);
              }
            }
          };
        }
        if (step.type === 'rotate') {
          const tween = this.renderer3d.animateTransition(step.snapshot.root, step.duration);
          this.renderer3d.nodeMeshes.forEach((_, id) => this.renderer3d.setNodeState(id, 'visited'));
          return tween;
        }
        if (step.type === 'done') {
          this.renderer3d.renderImmediate(step.snapshot.root);
          return null;
        }
        return null;
      },
      onStepComplete: (step, idx) => {
        const isErr = step.type === 'unbalanced' || step.type === 'error';
        this.infoPanel.highlightStep(idx, isErr || terminalStatus === 'error' ? 'error' : 'done');
      }
    });
  }

  reset() {
    this.ds = new AVLDS([30, 20, 40, 10], 15);
    const snap = this.ds.snapshot();
    this.renderer3d.renderImmediate(snap.root);
    this._updateHud(snap.count, 'AVL Tree reset to [30, 20, 40, 10].');
    this.infoPanel.clearLog('AVL Tree reset.');
  }

  unmount() {
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
