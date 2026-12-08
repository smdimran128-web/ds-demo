import * as THREE from 'three';
import { BSTDS } from '../ds/BSTDS.js';
import { TreeRenderer } from '../core/TreeRenderer.js';
import { showToast } from '../ui/Toast.js';

export class BSTPage {
  constructor() {
    this.ds = new BSTDS([50, 30, 70, 20, 40, 60, 80], 15);
    this.stageGroup = null;
    this.renderer3d = null;
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'bst',
      title: 'Binary Search Tree',
      camera: { position: [0, 1.5, 10.2], target: [0, 0, 0] },
      info: {
        title: 'Binary Search Tree (BST)',
        intro:
          'An ordered binary tree satisfying the invariant left < root < right at every node, enabling fast binary search down a single path.',
        realWorld:
          'Database indexing, symbol tables, range queries, and ordered maps/sets.',
        properties: [
          'Invariant: every left descendant < node < every right descendant',
          'No duplicate keys allowed',
          'Deletion handles 3 cases: leaf, 1 child, or 2 children (inorder successor)',
          'Degenerates to O(n) if inserted in sorted order (motivating AVL trees!)'
        ],
        complexity: [
          { op: 'Search (Avg)', time: 'O(log n)', space: 'O(h)' },
          { op: 'Insert (Avg)', time: 'O(log n)', space: 'O(h)' },
          { op: 'Delete (Avg)', time: 'O(log n)', space: 'O(h)' },
          { op: 'Worst (Skewed)', time: 'O(n)', space: 'O(n)' }
        ],
        snippets: {
          Insert: `insert(node, val) {\n  if (!node) return new Node(val);\n  if (val < node.val) node.left = insert(node.left, val);\n  else if (val > node.val) node.right = insert(node.right, val);\n  return node;\n}`,
          Search: `search(node, val) {\n  if (!node || node.val === val) return node;\n  return val < node.val\n    ? search(node.left, val)\n    : search(node.right, val);\n}`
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
    const snap = this.ds.snapshot();
    this.renderer3d.renderImmediate(snap.root);
    this._updateHud(snap.count);

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _updateHud(count, ruleNote = 'Invariant: left < root < right') {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    this.hudEl.innerHTML = `
      <div class="hud-title">Binary Search Tree</div>
      <div class="hud-row"><span>Nodes</span><span class="hud-val">${count} / ${this.ds.maxNodes}</span></div>
      <div class="hud-row"><span>Root</span><span class="hud-val">${this.ds.root?.value ?? '∅'}</span></div>
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);color:var(--accent-cyan);font-family:var(--font-mono);font-size:0.74rem;">${ruleNote}</div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="bst-val" class="ctrl-input" type="text" placeholder="Value" value="55" />
      <button id="bst-ins-btn" class="btn primary">Insert</button>
      <button id="bst-search-btn" class="btn">Search</button>
      <button id="bst-del-btn" class="btn">Delete</button>
      <button id="bst-demo-btn" class="btn demo">Try It: Search 60</button>
    `;

    const input = wrap.querySelector('#bst-val');
    const handle = (res) => {
      if (!res.ok && !res.steps) {
        showToast(res.error, 'error');
        return;
      }
      if (!res.ok) showToast(res.error, 'error');
      this._runSteps(res.before ?? this.ds.snapshot(), res.steps, res.ok ? 'done' : 'error');
    };

    wrap.querySelector('#bst-ins-btn').addEventListener('click', () => handle(this.ds.insert(input.value)));
    wrap.querySelector('#bst-search-btn').addEventListener('click', () => handle(this.ds.search(input.value)));
    wrap.querySelector('#bst-del-btn').addEventListener('click', () => handle(this.ds.delete(input.value)));
    wrap.querySelector('#bst-demo-btn').addEventListener('click', () => {
      input.value = '60';
      handle(this.ds.search('60'));
    });

    return wrap;
  }

  _runSteps(initialSnap, steps, terminalStatus = 'done') {
    this.renderer3d.renderImmediate(initialSnap.root);
    this._updateHud(initialSnap.count);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        const isErr = step.type === 'duplicate' || step.type === 'not_found' || step.type === 'error';
        this.infoPanel.highlightStep(idx, isErr ? 'error' : 'active');
        this._updateHud(this.ds.snapshot().count, step.description);
      },
      stepRunner: (step) => {
        if (step.type === 'compare') {
          this.renderer3d.setNodeState(step.nodeId, 'current');
          return null;
        }
        if (step.type === 'found') {
          this.renderer3d.setNodeState(step.nodeId, 'visited');
          return null;
        }
        if (step.type === 'duplicate' || step.type === 'not_found') {
          if (step.nodeId) this.renderer3d.setNodeState(step.nodeId, 'error');
          return null;
        }
        if (step.type === 'insert_node' || step.type === 'rebuild') {
          const tween = this.renderer3d.animateTransition(step.snapshot.root, step.duration);
          if (step.nodeId) this.renderer3d.setNodeState(step.nodeId, 'visited');
          return tween;
        }
        if (step.type === 'done') {
          this.renderer3d.resetAllStates();
          return null;
        }
        return null;
      },
      onStepComplete: (step, idx) => {
        const isErr = step.type === 'duplicate' || step.type === 'not_found' || step.type === 'error';
        this.infoPanel.highlightStep(idx, isErr || terminalStatus === 'error' ? 'error' : 'done');
      }
    });
  }

  reset() {
    this.ds = new BSTDS([50, 30, 70, 20, 40, 60, 80], 15);
    const snap = this.ds.snapshot();
    this.renderer3d.renderImmediate(snap.root);
    this._updateHud(snap.count);
    this.infoPanel.clearLog('BST reset to [50, 30, 70, 20, 40, 60, 80].');
  }

  unmount() {
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
