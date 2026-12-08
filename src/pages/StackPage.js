import * as THREE from 'three';
import { StackDS } from '../ds/StackDS.js';
import {
  createGlowingBox,
  createLabel,
  createArrow3D,
  setMeshState,
  easeOutCubic,
  disposeObject
} from '../core/ThreeHelpers.js';
import { showToast } from '../ui/Toast.js';

const BLOCK_HEIGHT = 0.72;
const BLOCK_GAP = 0.14;
const STEP_Y = BLOCK_HEIGHT + BLOCK_GAP;
const BASE_Y = -2.4;

export class StackPage {
  constructor() {
    this.ds = new StackDS([10, 25, 42], 8);
    this.blocks = [];
    this.floatingBlock = null;
    this.topPointerGroup = null;
    this.topLabel = null;
    this.stageGroup = null;
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'stack',
      title: 'Stack (LIFO)',
      camera: { position: [5.4, 2.2, 8.8], target: [0, 0.4, 0] },
      info: {
        title: 'Stack (Last-In, First-Out)',
        intro:
          'A Stack is a linear data structure where elements are inserted and removed from the same end, called the TOP.',
        realWorld:
          'Function call stacks, browser back/forward history, Undo/Redo buffers, and syntax/parentheses parsing.',
        properties: [
          'LIFO order: the most recently pushed item is popped first',
          'TOP pointer tracks the topmost element (-1 when empty)',
          'Push past max capacity triggers Stack Overflow',
          'Pop or Peek on an empty stack triggers Stack Underflow'
        ],
        complexity: [
          { op: 'Push', time: 'O(1)', space: 'O(1)' },
          { op: 'Pop', time: 'O(1)', space: 'O(1)' },
          { op: 'Peek', time: 'O(1)', space: 'O(1)' },
          { op: 'Search', time: 'O(n)', space: 'O(1)' }
        ],
        snippets: {
          Push: `push(val) {\n  if (this.items.length >= this.maxSize) {\n    throw new Error('Stack Overflow');\n  }\n  this.items.push(val);\n}`,
          Pop: `pop() {\n  if (this.items.length === 0) {\n    throw new Error('Stack Underflow');\n  }\n  return this.items.pop();\n}`,
          Peek: `peek() {\n  if (this.items.length === 0) return null;\n  return this.items[this.items.length - 1];\n}`,
          Parens: `function isBalanced(expr) {\n  const st = [], map = { ')':'(', ']':'[', '}':'{' };\n  for (const ch of expr) {\n    if ('([{'.includes(ch)) st.push(ch);\n    else if (st.pop() !== map[ch]) return false;\n  }\n  return st.length === 0;\n}`
        }
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud }) {
    this.sceneManager = sceneManager;
    this.queue = queue;
    this.infoPanel = infoPanel;
    this.hudEl = topicHud;

    sceneManager.setGridY(-3.0);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this.stageGroup = new THREE.Group();
    sceneManager.stageGroup.add(this.stageGroup);

    infoPanel.setTopicInfo(this.meta.info);
    this._buildPedestal();
    this._buildTopPointer();
    this._syncVisuals(this.ds.items);
    this._updateHud();

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _buildPedestal() {
    // Base platform & transparent capacity frame
    const baseGeo = new THREE.BoxGeometry(2.8, 0.24, 2.2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.6
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(0, BASE_Y - 0.5, 0);
    this.stageGroup.add(base);

    const frameHeight = this.ds.maxSize * STEP_Y + 0.3;
    const frameGeo = new THREE.BoxGeometry(2.2, frameHeight, 1.6);
    const edges = new THREE.EdgesGeometry(frameGeo);
    const frame = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.2 })
    );
    frame.position.set(0, BASE_Y - 0.36 + frameHeight / 2, 0);
    this.stageGroup.add(frame);

    const capLabel = createLabel(`MAX CAPACITY: ${this.ds.maxSize}`, 'node-label subtle', [0, BASE_Y - 0.3 + frameHeight + 0.35, 0]);
    this.stageGroup.add(capLabel);
  }

  _buildTopPointer() {
    this.topPointerGroup = new THREE.Group();
    const arrow = createArrow3D(new THREE.Vector3(1.15, 0, 0), new THREE.Vector3(0.05, 0, 0), 0xfbbf24, 0.28, 0.16);
    this.topPointerGroup.add(arrow);
    this.topLabel = createLabel('TOP = 2', 'node-label pointer-badge', [1.75, 0, 0]);
    this.topPointerGroup.add(this.topLabel);
    this.stageGroup.add(this.topPointerGroup);
  }

  _slotY(index) {
    return BASE_Y + index * STEP_Y;
  }

  _positionTopPointer(topIndex) {
    if (!this.topPointerGroup) return;
    const y = topIndex >= 0 ? this._slotY(topIndex) : BASE_Y - 0.5;
    this.topPointerGroup.position.set(1.05, y, 0);
    if (this.topLabel && this.topLabel.element) {
      this.topLabel.element.textContent = topIndex >= 0 ? `TOP = ${topIndex}` : 'TOP = -1 (EMPTY)';
    }
  }

  _createBlock(val, index, state = 'idle') {
    const mesh = createGlowingBox(1.85, BLOCK_HEIGHT, 1.25, state);
    mesh.position.set(0, this._slotY(index), 0);
    const label = createLabel(`[${index}]  ${val}`, 'node-label', [0, 0, 0.72]);
    mesh.add(label);
    this.stageGroup.add(mesh);
    return mesh;
  }

  _syncVisuals(items) {
    for (const b of this.blocks) disposeObject(b);
    this.blocks = [];
    if (this.floatingBlock) {
      disposeObject(this.floatingBlock);
      this.floatingBlock = null;
    }

    items.forEach((val, idx) => {
      this.blocks.push(this._createBlock(val, idx, 'idle'));
    });
    this._positionTopPointer(items.length - 1);
  }

  _updateHud(extra = '') {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    const topVal = this.ds.peekValue();
    this.hudEl.innerHTML = `
      <div class="hud-title">Stack State</div>
      <div class="hud-row"><span>Size / Capacity</span><span class="hud-val">${this.ds.size} / ${this.ds.maxSize}</span></div>
      <div class="hud-row"><span>TOP Index</span><span class="hud-val">${this.ds.size - 1}</span></div>
      <div class="hud-row"><span>TOP Value</span><span class="hud-val">${topVal ?? '∅'}</span></div>
      ${extra ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);font-family:var(--font-mono);color:var(--accent-yellow);">${extra}</div>` : ''}
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="stack-val-input" class="ctrl-input" type="text" placeholder="Value (e.g. 77)" value="77" />
      <button id="stack-push-btn" class="btn primary">Push</button>
      <button id="stack-pop-btn" class="btn">Pop</button>
      <button id="stack-peek-btn" class="btn">Peek</button>
      <input id="stack-paren-input" class="ctrl-input wide" type="text" placeholder="Brackets e.g. {[()]}" value="{[()]}" title="Balanced Parentheses Expression" />
      <button id="stack-demo-btn" class="btn demo">Try It: Check Parens</button>
    `;

    const valInput = wrap.querySelector('#stack-val-input');
    const parenInput = wrap.querySelector('#stack-paren-input');

    wrap.querySelector('#stack-push-btn').addEventListener('click', () => {
      const res = this.ds.push(valInput.value);
      if (!res.ok && !res.steps) {
        showToast(res.error, 'error');
        return;
      }
      if (!res.ok && res.steps) {
        showToast(res.error, 'error');
        this._runSteps(this.ds.items, res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
      valInput.value = String(Math.floor(Math.random() * 90) + 10);
    });

    wrap.querySelector('#stack-pop-btn').addEventListener('click', () => {
      const res = this.ds.pop();
      if (!res.ok) {
        showToast(res.error, 'error');
        this._runSteps(this.ds.items, res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#stack-peek-btn').addEventListener('click', () => {
      const res = this.ds.peek();
      if (!res.ok) {
        showToast(res.error, 'error');
        this._runSteps(this.ds.items, res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#stack-demo-btn').addEventListener('click', () => {
      const expr = parenInput.value;
      const res = this.ds.checkBalancedParentheses(expr);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      this._runSteps([], res.steps);
    });

    return wrap;
  }

  _runSteps(initialVisualItems, steps, terminalLogStatus = 'done') {
    this._syncVisuals(initialVisualItems);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        const isErr = step.type === 'overflow' || step.type === 'underflow' || step.type === 'paren_error' || step.type === 'paren_mismatch';
        this.infoPanel.highlightStep(idx, isErr ? 'error' : 'active');
        if (step.expr) {
          const highlighted = step.expr
            .split('')
            .map((ch, ci) => (ci === step.charIndex ? `[${ch}]` : ch))
            .join(' ');
          this._updateHud(`Expr: ${highlighted}`);
        }
      },
      stepRunner: (step) => this._executeStep(step),
      onStepComplete: (step, idx) => {
        const isErr = step.type === 'overflow' || step.type === 'underflow' || step.type === 'paren_error' || step.type === 'paren_mismatch';
        this.infoPanel.highlightStep(idx, isErr ? 'error' : terminalLogStatus === 'error' ? 'error' : 'done');
      },
      onQueueComplete: () => {
        this._updateHud();
      }
    });
  }

  _executeStep(step) {
    // Reset idle states first unless done/error
    if (step.type === 'spawn_above') {
      this.blocks.forEach((b) => setMeshState(b, 'idle'));
      const startY = this._slotY(this.ds.maxSize + 0.5);
      this.floatingBlock = this._createBlock(step.value, step.index, 'current');
      this.floatingBlock.position.y = startY + 1.2;
      this.floatingBlock.scale.setScalar(0.6);
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!this.floatingBlock) return;
          const e = easeOutCubic(t);
          this.floatingBlock.scale.setScalar(0.6 + 0.4 * e);
          this.floatingBlock.position.y = startY + 1.2 - 0.8 * e;
        }
      };
    }

    if (step.type === 'drop_in') {
      const targetY = this._slotY(step.index);
      const startY = this.floatingBlock ? this.floatingBlock.position.y : targetY + 3;
      const startPtrY = this.topPointerGroup.position.y;
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!this.floatingBlock) return;
          const e = easeOutCubic(t);
          this.floatingBlock.position.y = startY + (targetY - startY) * e;
          this.topPointerGroup.position.y = startPtrY + (targetY - startPtrY) * e;
        },
        onDone: () => {
          if (this.floatingBlock) {
            setMeshState(this.floatingBlock, 'visited');
            this.blocks.push(this.floatingBlock);
            this.floatingBlock = null;
          }
          this._positionTopPointer(this.blocks.length - 1);
        }
      };
    }

    if (step.type === 'highlight_top') {
      this.blocks.forEach((b, i) => setMeshState(b, i === step.index ? 'current' : 'idle'));
      return null;
    }

    if (step.type === 'peek_confirm') {
      const top = this.blocks[step.index];
      if (top) setMeshState(top, 'visited');
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!top) return;
          const s = 1 + Math.sin(t * Math.PI) * 0.1;
          top.scale.set(s, s, s);
        }
      };
    }

    if (step.type === 'lift_out') {
      const poppedMesh = this.blocks.pop();
      if (!poppedMesh) return null;
      setMeshState(poppedMesh, 'current');
      const startY = poppedMesh.position.y;
      const targetY = this._slotY(this.ds.maxSize + 1);
      const newTopIdx = this.blocks.length - 1;
      const startPtrY = this.topPointerGroup.position.y;
      const targetPtrY = newTopIdx >= 0 ? this._slotY(newTopIdx) : BASE_Y - 0.5;

      return {
        duration: step.duration,
        onUpdate: (t) => {
          const e = easeOutCubic(t);
          poppedMesh.position.y = startY + (targetY - startY) * e;
          poppedMesh.scale.setScalar(1 - 0.65 * e);
          this.topPointerGroup.position.y = startPtrY + (targetPtrY - startPtrY) * e;
        },
        onDone: () => {
          disposeObject(poppedMesh);
          this._positionTopPointer(newTopIdx);
        }
      };
    }

    if (step.type === 'overflow' || step.type === 'underflow' || step.type === 'paren_error' || step.type === 'paren_mismatch') {
      if (this.blocks.length > 0) {
        this.blocks.forEach((b) => setMeshState(b, 'error'));
      }
      const startX = this.stageGroup.position.x;
      return {
        duration: step.duration,
        onUpdate: (t) => {
          this.stageGroup.position.x = startX + Math.sin(t * Math.PI * 6) * 0.14 * (1 - t);
        },
        onDone: () => {
          this.stageGroup.position.x = 0;
          if (step.type === 'overflow') {
            this.blocks.forEach((b) => setMeshState(b, 'idle'));
          }
        }
      };
    }

    if (step.type === 'done' || step.type === 'paren_balanced') {
      this.blocks.forEach((b) => setMeshState(b, 'idle'));
      if (step.type === 'paren_balanced') {
        showToast(`Balanced! "${step.expr}" is valid.`, 'success');
      }
      return null;
    }

    return null;
  }

  reset() {
    this.ds = new StackDS([10, 25, 42], 8);
    this._syncVisuals(this.ds.items);
    this.infoPanel.clearLog('Stack reset to sample dataset [10, 25, 42].');
    this._updateHud();
  }

  unmount() {
    this.blocks = [];
    this.floatingBlock = null;
    this.topPointerGroup = null;
    this.topLabel = null;
    this.stageGroup = null;
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
