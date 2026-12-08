import * as THREE from 'three';
import { TraversalsDS } from '../ds/TraversalsDS.js';
import { TreeRenderer } from '../core/TreeRenderer.js';
import { showToast } from '../ui/Toast.js';

export class TraversalsPage {
  constructor() {
    this.ds = new TraversalsDS([1, 2, 3, 4, 5, 6, 7], 15);
    this.stageGroup = null;
    this.renderer3d = null;
    this.hudEl = null;
    this.lastOutput = [];
    this.compareSummary = null;
    this.activeModeLabel = 'Ready';
  }

  get meta() {
    return {
      id: 'traversals',
      title: 'Tree Traversals',
      camera: { position: [0, 1.5, 9.8], target: [0, 0, 0] },
      info: {
        title: 'Tree Traversals (DFS & BFS)',
        intro:
          'Tree traversals visit every node in a systematic order: DFS (Inorder, Preorder, Postorder) and BFS (Level-Order). Edit the tree freely and compare all four!',
        realWorld:
          'AST evaluation, directory listing, serialization/cloning (Preorder), and shortest-path level scanning (BFS).',
        properties: [
          'Inorder (L → Root → R): yields sorted order on a BST',
          'Preorder (Root → L → R): ideal for copying/serializing a tree',
          'Postorder (L → R → Root): ideal for deleting a tree bottom-up',
          'Level-Order (BFS): visits level by level using a Queue'
        ],
        complexity: [
          { op: 'Inorder / Pre / Post', time: 'O(n)', space: 'O(h)' },
          { op: 'Level-Order (BFS)', time: 'O(n)', space: 'O(w)' }
        ],
        snippets: {
          Inorder: `function inorder(n, out = []) {\n  if (!n) return out;\n  inorder(n.left, out);\n  out.push(n.val);\n  inorder(n.right, out);\n  return out;\n}`,
          Preorder: `function preorder(n, out = []) {\n  if (!n) return out;\n  out.push(n.val);\n  preorder(n.left, out);\n  preorder(n.right, out);\n  return out;\n}`,
          Postorder: `function postorder(n, out = []) {\n  if (!n) return out;\n  postorder(n.left, out);\n  postorder(n.right, out);\n  out.push(n.val);\n  return out;\n}`,
          LevelOrder: `function levelOrder(root) {\n  const q = [root], out = [];\n  while (q.length) {\n    const n = q.shift(); out.push(n.val);\n    if (n.left) q.push(n.left);\n    if (n.right) q.push(n.right);\n  }\n  return out;\n}`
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
    this.renderer3d = new TreeRenderer(this.stageGroup);

    infoPanel.setTopicInfo(this.meta.info);
    this.renderer3d.renderImmediate(this.ds.snapshot().root);
    this._updateHud();

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _updateHud() {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');

    let compareHtml = '';
    if (this.compareSummary) {
      compareHtml = Object.entries(this.compareSummary)
        .map(
          ([k, arr]) =>
            `<div class="hud-row"><span>${k}</span><span class="hud-val" style="font-size:0.72rem;">[${arr.join(', ')}]</span></div>`
        )
        .join('');
    }

    this.hudEl.innerHTML = `
      <div class="hud-title">Traversal Output (${this.activeModeLabel})</div>
      <div style="font-family:var(--font-mono);color:var(--accent-green);font-size:0.8rem;margin-bottom:6px;word-break:break-word;">
        [${this.lastOutput.join(' → ') || 'Run a traversal'}]
      </div>
      ${compareHtml ? `<div style="border-top:1px solid var(--border-subtle);padding-top:6px;margin-top:6px;">${compareHtml}</div>` : ''}
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="trav-val" class="ctrl-input narrow" type="text" placeholder="Val" value="8" />
      <button id="trav-add-btn" class="btn">+ Node</button>
      <button id="trav-rem-btn" class="btn">− Node</button>
      <button id="trav-in-btn" class="btn primary">Inorder</button>
      <button id="trav-pre-btn" class="btn primary">Preorder</button>
      <button id="trav-post-btn" class="btn primary">Postorder</button>
      <button id="trav-lvl-btn" class="btn primary">Level-Order</button>
      <button id="trav-cmp-btn" class="btn demo">Compare All Four</button>
    `;

    const input = wrap.querySelector('#trav-val');

    wrap.querySelector('#trav-add-btn').addEventListener('click', () => {
      const res = this.ds.insertLevelWise(input.value);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this.compareSummary = null;
      this.lastOutput = [];
      this.activeModeLabel = 'Edited';
      this._runSteps(res.before, res.steps);
      input.value = String(Number(input.value) + 1 || 9);
    });

    wrap.querySelector('#trav-rem-btn').addEventListener('click', () => {
      const res = this.ds.deleteDeepest();
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this.compareSummary = null;
      this.lastOutput = [];
      this.activeModeLabel = 'Edited';
      this._runSteps(res.before, res.steps);
    });

    const runMode = (mode, label) => {
      const res = this.ds.runTraversal(mode);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this.compareSummary = null;
      this.lastOutput = [];
      this.activeModeLabel = label;
      this._runSteps(res.before, res.steps);
    };

    wrap.querySelector('#trav-in-btn').addEventListener('click', () => runMode('inorder', 'Inorder'));
    wrap.querySelector('#trav-pre-btn').addEventListener('click', () => runMode('preorder', 'Preorder'));
    wrap.querySelector('#trav-post-btn').addEventListener('click', () => runMode('postorder', 'Postorder'));
    wrap.querySelector('#trav-lvl-btn').addEventListener('click', () => runMode('levelorder', 'Level-Order'));

    wrap.querySelector('#trav-cmp-btn').addEventListener('click', () => {
      const res = this.ds.compareAllFour();
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this.compareSummary = {};
      this.lastOutput = [];
      this.activeModeLabel = 'Compare All 4';
      this._runSteps(res.before, res.steps);
    });

    return wrap;
  }

  _runSteps(initialSnap, steps) {
    this.renderer3d.renderImmediate(initialSnap.root);
    this._updateHud();
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        this.infoPanel.highlightStep(idx, 'active');
        if (step.mode) this.activeModeLabel = step.mode.toUpperCase();
        if (step.outputSoFar) this.lastOutput = step.outputSoFar;
        if (step.summary) this.compareSummary = step.summary;
        this._updateHud();
      },
      stepRunner: (step) => {
        if (step.type === 'visit') {
          this.renderer3d.setNodeState(step.nodeId, 'current');
          return null;
        }
        if (step.type === 'insert_node' || step.type === 'delete_node') {
          return this.renderer3d.animateTransition(step.snapshot.root, step.duration);
        }
        if (step.type === 'compare_phase') {
          this.renderer3d.resetAllStates();
          this.lastOutput = [];
          return null;
        }
        if (step.type === 'visit_order') {
          this.renderer3d.resetAllStates();
          for (const vid of step.visitedIds || []) {
            this.renderer3d.setNodeState(vid, 'visited');
          }
          this.renderer3d.setNodeState(step.nodeId, 'current');
          return {
            duration: step.duration,
            onUpdate: (t) => {
              const entry = this.renderer3d.nodeMeshes.get(step.nodeId);
              if (entry) {
                const s = 1 + Math.sin(t * Math.PI) * 0.2;
                entry.mesh.scale.set(s, s, s);
              }
            },
            onDone: () => {
              this.renderer3d.setNodeState(step.nodeId, 'visited');
            }
          };
        }
        if (step.type === 'done') {
          for (const vid of step.visitedIds || []) {
            this.renderer3d.setNodeState(vid, 'visited');
          }
          return null;
        }
        return null;
      },
      onStepComplete: (_, idx) => {
        this.infoPanel.highlightStep(idx, 'done');
      }
    });
  }

  reset() {
    this.ds = new TraversalsDS([1, 2, 3, 4, 5, 6, 7], 15);
    this.lastOutput = [];
    this.compareSummary = null;
    this.activeModeLabel = 'Ready';
    this.renderer3d.renderImmediate(this.ds.snapshot().root);
    this._updateHud();
    this.infoPanel.clearLog('Tree Traversals reset to [1, 2, 3, 4, 5, 6, 7].');
  }

  unmount() {
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
