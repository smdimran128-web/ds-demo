import * as THREE from 'three';
import { BinaryTreeDS } from '../ds/BinaryTreeDS.js';
import { TreeRenderer } from '../core/TreeRenderer.js';
import { showToast } from '../ui/Toast.js';

export class BinaryTreePage {
  constructor() {
    this.ds = new BinaryTreeDS([10, 20, 30, 40, 50, 60], 15);
    this.stageGroup = null;
    this.renderer3d = null;
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'binary-tree',
      title: 'Binary Tree',
      camera: { position: [0, 1.5, 9.8], target: [0, 0, 0] },
      info: {
        title: 'Binary Tree',
        intro:
          'A hierarchical structure where each node has at most two children (left and right). Level-wise insertion fills levels top-to-bottom, left-to-right.',
        realWorld:
          'Expression trees, Huffman coding trees, decision trees, and binary heaps.',
        properties: [
          'Height: number of levels from root to deepest leaf',
          'Leaf nodes: nodes with zero children',
          'Full Binary Tree: every node has either 0 or 2 children',
          'Complete Binary Tree: all levels filled except possibly the last, packed left'
        ],
        complexity: [
          { op: 'Level Insert', time: 'O(n)', space: 'O(n)' },
          { op: 'Search / Height', time: 'O(n)', space: 'O(h)' }
        ],
        snippets: {
          LevelInsert: `insertLevelWise(root, val) {\n  const q = [root];\n  while (q.length) {\n    const n = q.shift();\n    if (!n.left) { n.left = new Node(val); return; }\n    if (!n.right) { n.right = new Node(val); return; }\n    q.push(n.left, n.right);\n  }\n}`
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
    this._updateHud(snap.props);

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _updateHud(props) {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    this.hudEl.innerHTML = `
      <div class="hud-title">Binary Tree Properties</div>
      <div class="hud-row"><span>Nodes</span><span class="hud-val">${props.count} / ${this.ds.maxNodes}</span></div>
      <div class="hud-row"><span>Height</span><span class="hud-val">${props.height}</span></div>
      <div class="hud-row"><span>Leaf Nodes</span><span class="hud-val">[${props.leaves.join(', ') || '∅'}]</span></div>
      <div class="hud-row"><span>Full Tree?</span><span class="hud-val" style="color:${props.full ? 'var(--accent-green)' : 'var(--accent-yellow)'}">${props.full ? 'Yes' : 'No'}</span></div>
      <div class="hud-row"><span>Complete Tree?</span><span class="hud-val" style="color:${props.complete ? 'var(--accent-green)' : 'var(--accent-yellow)'}">${props.complete ? 'Yes' : 'No'}</span></div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="bt-val" class="ctrl-input" type="text" placeholder="Value" value="70" />
      <button id="bt-ins-btn" class="btn primary">Insert Level-Wise</button>
      <button id="bt-del-btn" class="btn">Delete Deepest</button>
      <button id="bt-demo-btn" class="btn demo">Try It: Make Full</button>
    `;

    const input = wrap.querySelector('#bt-val');
    wrap.querySelector('#bt-ins-btn').addEventListener('click', () => {
      const res = this.ds.insertLevelWise(input.value);
      if (!res.ok) {
        showToast(res.error, 'error');
        if (res.steps) this._runSteps(this.ds.snapshot(), res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
      input.value = String(Math.floor(Math.random() * 89) + 10);
    });

    wrap.querySelector('#bt-del-btn').addEventListener('click', () => {
      const res = this.ds.deleteDeepest();
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#bt-demo-btn').addEventListener('click', () => {
      this.ds = new BinaryTreeDS([10, 20, 30, 40, 50, 60], 15);
      const res = this.ds.insertLevelWise('70');
      this._runSteps(res.before, res.steps);
    });

    return wrap;
  }

  _runSteps(initialSnap, steps, terminalStatus = 'done') {
    this.renderer3d.renderImmediate(initialSnap.root);
    this._updateHud(initialSnap.props);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        this.infoPanel.highlightStep(idx, step.type === 'error' ? 'error' : 'active');
      },
      stepRunner: (step) => {
        if (step.type === 'visit') {
          this.renderer3d.setNodeState(step.nodeId, 'current');
          return null;
        }
        if (step.type === 'insert_node') {
          const tween = this.renderer3d.animateTransition(step.snapshot.root, step.duration);
          this.renderer3d.setNodeState(step.nodeId, 'visited');
          return tween;
        }
        if (step.type === 'delete_node') {
          return this.renderer3d.animateTransition(step.snapshot.root, step.duration);
        }
        if (step.type === 'done') {
          this.renderer3d.resetAllStates();
          return null;
        }
        return null;
      },
      onStepComplete: (step, idx) => {
        this.infoPanel.highlightStep(idx, terminalStatus === 'error' ? 'error' : 'done');
        if (step.snapshot) this._updateHud(step.snapshot.props);
      }
    });
  }

  reset() {
    this.ds = new BinaryTreeDS([10, 20, 30, 40, 50, 60], 15);
    const snap = this.ds.snapshot();
    this.renderer3d.renderImmediate(snap.root);
    this._updateHud(snap.props);
    this.infoPanel.clearLog('Binary Tree reset to [10, 20, 30, 40, 50, 60].');
  }

  unmount() {
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
