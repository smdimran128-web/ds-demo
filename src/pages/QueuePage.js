import * as THREE from 'three';
import { QueueDS } from '../ds/QueueDS.js';
import {
  createGlowingBox,
  createLabel,
  createArrow3D,
  setMeshState,
  easeOutCubic,
  disposeObject
} from '../core/ThreeHelpers.js';
import { showToast } from '../ui/Toast.js';

export class QueuePage {
  constructor() {
    this.ds = new QueueDS([15, 30, 45], 7, 'simple');
    this.stageGroup = null;
    this.slotMeshes = [];
    this.blockMeshes = [];
    this.frontPtr = null;
    this.rearPtr = null;
    this.frontLabel = null;
    this.rearLabel = null;
    this.hudEl = null;
    this.modeBtn = null;
  }

  get meta() {
    return {
      id: 'queue',
      title: 'Queue (FIFO)',
      camera: { position: [0, 5.2, 11.2], target: [0, 0, 0] },
      info: {
        title: 'Queue (First-In, First-Out)',
        intro:
          'A Queue inserts elements at the REAR (enqueue) and removes them from the FRONT (dequeue). Circular queues wrap indices modulo capacity to reuse freed front slots.',
        realWorld:
          'CPU task scheduling, print spoolers, breadth-first search (BFS), and network packet buffers.',
        properties: [
          'FIFO order: the earliest enqueued item leaves first',
          'Simple Queue can hit false overflow when REAR reaches capacity - 1',
          'Circular Queue wraps REAR via (rear + 1) % capacity',
          'FRONT and REAR are -1 when the queue is empty'
        ],
        complexity: [
          { op: 'Enqueue', time: 'O(1)', space: 'O(1)' },
          { op: 'Dequeue', time: 'O(1)', space: 'O(1)' },
          { op: 'Peek', time: 'O(1)', space: 'O(1)' },
          { op: 'Search', time: 'O(n)', space: 'O(1)' }
        ],
        snippets: {
          Enqueue: `enqueue(val) {\n  if (count === capacity) throw new Error('Overflow');\n  if (front === -1) front = 0;\n  rear = isCircular ? (rear + 1) % capacity : rear + 1;\n  slots[rear] = val;\n  count++;\n}`,
          Dequeue: `dequeue() {\n  if (count === 0) throw new Error('Underflow');\n  const val = slots[front];\n  slots[front] = null;\n  count--;\n  front = count === 0 ? -1 : (isCircular ? (front + 1) % capacity : front + 1);\n  return val;\n}`,
          Peek: `peek() {\n  return count === 0 ? null : slots[front];\n}`
        }
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud }) {
    this.sceneManager = sceneManager;
    this.queue = queue;
    this.infoPanel = infoPanel;
    this.hudEl = topicHud;

    sceneManager.setGridY(-2.0);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this.stageGroup = new THREE.Group();
    sceneManager.stageGroup.add(this.stageGroup);

    infoPanel.setTopicInfo(this.meta.info);
    this._syncVisuals(this.ds.snapshot());
    this._updateHud();

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _slotPosition(index, mode) {
    const cap = this.ds.capacity;
    if (mode === 'circular') {
      const radius = 3.4;
      const angle = (index / cap) * Math.PI * 2 - Math.PI / 2;
      return new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    }
    const spacing = 1.65;
    const x = (index - (cap - 1) / 2) * spacing;
    return new THREE.Vector3(x, 0, 0);
  }

  _syncVisuals(snap) {
    while (this.stageGroup.children.length > 0) {
      disposeObject(this.stageGroup.children[0]);
    }
    this.slotMeshes = new Array(snap.capacity).fill(null);
    this.blockMeshes = new Array(snap.capacity).fill(null);

    // Base slots
    for (let i = 0; i < snap.capacity; i++) {
      const pos = this._slotPosition(i, snap.mode);
      const padGeo = new THREE.BoxGeometry(1.3, 0.16, 1.3);
      const padMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.3,
        roughness: 0.4
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(pos.x, -0.58, pos.z);
      pad.add(createLabel(`${i}`, 'node-label subtle', [0, -0.35, 0]));
      this.stageGroup.add(pad);
      this.slotMeshes[i] = pad;

      if (snap.slots[i] !== null) {
        const block = createGlowingBox(1.18, 0.88, 1.18, 'idle');
        block.position.set(pos.x, 0, pos.z);
        block.add(createLabel(`${snap.slots[i]}`, 'node-label', [0, 0.72, 0]));
        this.stageGroup.add(block);
        this.blockMeshes[i] = block;
      }
    }

    // Conveyor rail or Circular ring guide
    if (snap.mode === 'circular') {
      const ringGeo = new THREE.TorusGeometry(3.4, 0.04, 12, 64);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.62;
      this.stageGroup.add(ring);
    } else {
      const railGeo = new THREE.BoxGeometry(snap.capacity * 1.65 + 0.4, 0.08, 1.6);
      const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, -0.7, 0);
      this.stageGroup.add(rail);
    }

    // FRONT & REAR pointers
    this.frontPtr = new THREE.Group();
    this.frontPtr.add(createArrow3D(new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0, 0.65, 0), 0x22c55e, 0.25, 0.15));
    this.frontLabel = createLabel('FRONT', 'node-label pointer-badge', [0, 1.95, 0]);
    this.frontPtr.add(this.frontLabel);
    this.stageGroup.add(this.frontPtr);

    this.rearPtr = new THREE.Group();
    this.rearPtr.add(createArrow3D(new THREE.Vector3(0, -1.65, 0), new THREE.Vector3(0, -0.72, 0), 0xfbbf24, 0.25, 0.15));
    this.rearLabel = createLabel('REAR', 'node-label pointer-badge', [0, -1.95, 0]);
    this.rearPtr.add(this.rearLabel);
    this.stageGroup.add(this.rearPtr);

    this._positionPointers(snap.front, snap.rear, snap.mode);
  }

  _positionPointers(front, rear, mode) {
    if (front >= 0) {
      this.frontPtr.visible = true;
      const fp = this._slotPosition(front, mode);
      this.frontPtr.position.set(fp.x, 0, fp.z);
      if (this.frontLabel?.element) this.frontLabel.element.textContent = `FRONT = ${front}`;
    } else {
      this.frontPtr.visible = false;
    }

    if (rear >= 0) {
      this.rearPtr.visible = true;
      const rp = this._slotPosition(rear, mode);
      this.rearPtr.position.set(rp.x, 0, rp.z);
      if (this.rearLabel?.element) this.rearLabel.element.textContent = `REAR = ${rear}`;
    } else {
      this.rearPtr.visible = false;
    }
  }

  _updateHud() {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    const s = this.ds.snapshot();
    this.hudEl.innerHTML = `
      <div class="hud-title">${s.mode === 'circular' ? 'Circular Queue' : 'Simple Queue'}</div>
      <div class="hud-row"><span>Count / Capacity</span><span class="hud-val">${s.count} / ${s.capacity}</span></div>
      <div class="hud-row"><span>FRONT</span><span class="hud-val">${s.front}</span></div>
      <div class="hud-row"><span>REAR</span><span class="hud-val">${s.rear}</span></div>
      <div class="hud-row"><span>Peek</span><span class="hud-val">${this.ds.peekValue() ?? '∅'}</span></div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="q-val-input" class="ctrl-input" type="text" placeholder="Value" value="60" />
      <button id="q-enq-btn" class="btn primary">Enqueue</button>
      <button id="q-deq-btn" class="btn">Dequeue</button>
      <button id="q-peek-btn" class="btn">Peek</button>
      <button id="q-mode-btn" class="btn">Mode: Simple</button>
      <button id="q-demo-btn" class="btn demo">Try It: Wrap-Around</button>
    `;

    const input = wrap.querySelector('#q-val-input');
    this.modeBtn = wrap.querySelector('#q-mode-btn');

    const updateModeLabel = () => {
      this.modeBtn.textContent = `Mode: ${this.ds.mode === 'circular' ? 'Circular' : 'Simple'}`;
      this.modeBtn.classList.toggle('active-toggle', this.ds.mode === 'circular');
    };

    wrap.querySelector('#q-enq-btn').addEventListener('click', () => {
      const res = this.ds.enqueue(input.value);
      if (!res.ok && !res.steps) {
        showToast(res.error, 'error');
        return;
      }
      if (!res.ok && res.steps) {
        showToast(res.error, 'error');
        this._runSteps(this.ds.snapshot(), res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
      input.value = String(Math.floor(Math.random() * 90) + 10);
    });

    wrap.querySelector('#q-deq-btn').addEventListener('click', () => {
      const res = this.ds.dequeue();
      if (!res.ok) {
        showToast(res.error, 'error');
        this._runSteps(this.ds.snapshot(), res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
    });

    wrap.querySelector('#q-peek-btn').addEventListener('click', () => {
      const res = this.ds.peek();
      if (!res.ok) {
        showToast(res.error, 'error');
        this._runSteps(this.ds.snapshot(), res.steps, 'error');
        return;
      }
      this._runSteps(res.before, res.steps);
    });

    this.modeBtn.addEventListener('click', () => {
      const nextMode = this.ds.mode === 'simple' ? 'circular' : 'simple';
      this.ds = new QueueDS([15, 30, 45], 7, nextMode);
      this.queue.clear();
      this._syncVisuals(this.ds.snapshot());
      this._updateHud();
      updateModeLabel();
      this.sceneManager.cameraController.transitionTo(
        nextMode === 'circular' ? [0, 7.2, 9.6] : [0, 5.2, 11.2],
        [0, 0, 0]
      );
      this.infoPanel.clearLog(`Switched to ${nextMode === 'circular' ? 'Circular' : 'Simple'} Queue mode.`);
    });

    wrap.querySelector('#q-demo-btn').addEventListener('click', () => {
      const res = this.ds.runWrapAroundDemo();
      updateModeLabel();
      this.sceneManager.cameraController.transitionTo([0, 7.2, 9.6], [0, 0, 0]);
      this._runSteps(res.before, res.steps);
    });

    updateModeLabel();
    return wrap;
  }

  _runSteps(initialSnap, steps, terminalStatus = 'done') {
    this._syncVisuals(initialSnap);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        const isErr = step.type === 'overflow' || step.type === 'underflow';
        this.infoPanel.highlightStep(idx, isErr ? 'error' : 'active');
      },
      stepRunner: (step) => this._executeStep(step),
      onStepComplete: (step, idx) => {
        const isErr = step.type === 'overflow' || step.type === 'underflow';
        this.infoPanel.highlightStep(idx, isErr || terminalStatus === 'error' ? 'error' : 'done');
        this._updateHud();
      },
      onQueueComplete: () => {
        this._updateHud();
      }
    });
  }

  _executeStep(step) {
    if (step.type === 'advance_rear') {
      const mode = this.ds.mode;
      const toPos = this._slotPosition(step.toRear, mode);
      const fromPos = step.fromRear >= 0 ? this.rearPtr.position.clone() : toPos.clone();
      this.rearPtr.visible = true;
      if (this.rearLabel?.element) this.rearLabel.element.textContent = `REAR = ${step.toRear}`;
      setMeshState(this.slotMeshes[step.toRear], 'current');
      return {
        duration: step.duration,
        onUpdate: (t) => {
          const e = easeOutCubic(t);
          this.rearPtr.position.lerpVectors(fromPos, new THREE.Vector3(toPos.x, 0, toPos.z), e);
        }
      };
    }

    if (step.type === 'enqueue_insert') {
      const snap = step.snapshot;
      const pos = this._slotPosition(step.index, snap.mode);
      const block = createGlowingBox(1.18, 0.88, 1.18, 'current');
      block.position.set(pos.x, 2.2, pos.z);
      block.add(createLabel(`${step.value}`, 'node-label', [0, 0.72, 0]));
      this.stageGroup.add(block);
      this.blockMeshes[step.index] = block;
      this._positionPointers(snap.front, snap.rear, snap.mode);

      return {
        duration: step.duration,
        onUpdate: (t) => {
          block.position.y = 2.2 * (1 - easeOutCubic(t));
        },
        onDone: () => {
          setMeshState(block, 'visited');
          setMeshState(this.slotMeshes[step.index], 'idle');
        }
      };
    }

    if (step.type === 'highlight_front') {
      this.blockMeshes.forEach((b, i) => {
        if (b) setMeshState(b, i === step.index ? 'current' : 'idle');
      });
      return null;
    }

    if (step.type === 'peek_confirm') {
      const b = this.blockMeshes[step.index];
      if (b) setMeshState(b, 'visited');
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!b) return;
          const s = 1 + Math.sin(t * Math.PI) * 0.14;
          b.scale.set(s, s, s);
        }
      };
    }

    if (step.type === 'dequeue_remove') {
      const snap = step.snapshot;
      const b = this.blockMeshes[step.index];
      this.blockMeshes[step.index] = null;
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!b) return;
          const e = easeOutCubic(t);
          b.position.y = 2.4 * e;
          b.scale.setScalar(1 - 0.7 * e);
        },
        onDone: () => {
          if (b) disposeObject(b);
          this._positionPointers(snap.front, snap.rear, snap.mode);
        }
      };
    }

    if (step.type === 'overflow' || step.type === 'underflow') {
      this.blockMeshes.forEach((b) => { if (b) setMeshState(b, 'error'); });
      return {
        duration: step.duration,
        onUpdate: (t) => {
          this.stageGroup.position.x = Math.sin(t * Math.PI * 6) * 0.14 * (1 - t);
        },
        onDone: () => {
          this.stageGroup.position.x = 0;
          this.blockMeshes.forEach((b) => { if (b) setMeshState(b, 'idle'); });
        }
      };
    }

    if (step.type === 'done') {
      this.blockMeshes.forEach((b) => { if (b) setMeshState(b, 'idle'); });
      return null;
    }

    return null;
  }

  reset() {
    const mode = this.ds.mode;
    this.ds = new QueueDS([15, 30, 45], 7, mode);
    this._syncVisuals(this.ds.snapshot());
    this._updateHud();
    this.infoPanel.clearLog('Queue reset to sample dataset [15, 30, 45].');
  }

  unmount() {
    this.slotMeshes = [];
    this.blockMeshes = [];
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
