import * as THREE from 'three';
import { CircularLinkedListDS } from '../ds/CircularLinkedListDS.js';
import {
  createGlowingBox,
  createLabel,
  setMeshState,
  easeOutCubic,
  disposeObject
} from '../core/ThreeHelpers.js';
import { showToast } from '../ui/Toast.js';

export class CircularLinkedListPage {
  constructor() {
    this.ds = new CircularLinkedListDS([10, 20, 30, 40], 10);
    this.stageGroup = null;
    this.nodeGroups = [];
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'circular-ll',
      title: 'Circular Linked List',
      camera: { position: [0, 6.8, 9.6], target: [0, 0, 0] },
      info: {
        title: 'Circular Linked List',
        intro:
          'A linked list arranged in a closed ring where the last node’s next pointer connects back to HEAD instead of NULL.',
        realWorld:
          'Round-robin CPU scheduling, multiplayer turn rotation, and ring buffers for streaming media.',
        properties: [
          'No NULL pointer at the tail — tail.next points directly to HEAD',
          'Any node can reach every other node by following next pointers',
          'Traversal starts at HEAD and stops when the pointer returns to HEAD',
          'Inserting at HEAD or tail updates the tail’s wrap-around link'
        ],
        complexity: [
          { op: 'Insert (with tail)', time: 'O(1)', space: 'O(1)' },
          { op: 'Delete by Value', time: 'O(n)', space: 'O(1)' },
          { op: 'Traverse Ring', time: 'O(n)', space: 'O(1)' }
        ],
        snippets: {
          Traverse: `traverse() {\n  if (!this.head) return;\n  let curr = this.head;\n  do {\n    visit(curr.val);\n    curr = curr.next;\n  } while (curr !== this.head);\n}`,
          InsertEnd: `insertEnd(val) {\n  const node = new Node(val);\n  if (!head) { head = node; node.next = head; return; }\n  let tail = head;\n  while (tail.next !== head) tail = tail.next;\n  tail.next = node;\n  node.next = head;\n}`
        }
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud }) {
    this.sceneManager = sceneManager;
    this.queue = queue;
    this.infoPanel = infoPanel;
    this.hudEl = topicHud;

    sceneManager.setGridY(-1.8);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this.stageGroup = new THREE.Group();
    sceneManager.stageGroup.add(this.stageGroup);

    infoPanel.setTopicInfo(this.meta.info);
    this._renderRing(this.ds.snapshot());
    this._updateHud();

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _nodePos(index, count) {
    const radius = Math.max(2.6, count * 0.62);
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    return {
      pos: new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius),
      angle,
      radius
    };
  }

  _addCurvedLink(fromPos, toPos, isReturnToHead = false) {
    const mid = new THREE.Vector3().addVectors(fromPos, toPos).multiplyScalar(0.5);
    // Curve outward or upward slightly for return-to-head visibility
    const outward = mid.clone().normalize().multiplyScalar(isReturnToHead ? 1.1 : 0.45);
    mid.add(outward);
    if (isReturnToHead) mid.y += 0.55;

    const curve = new THREE.QuadraticBezierCurve3(fromPos, mid, toPos);
    const color = isReturnToHead ? 0xfbbf24 : 0x38bdf8;
    const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.045, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: isReturnToHead ? 0.65 : 0.4
    });
    this.stageGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    // Cone arrowhead at the end of the curve
    const tangent = curve.getTangent(0.96).normalize();
    const coneGeo = new THREE.ConeGeometry(0.14, 0.34, 12);
    const coneMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.copy(curve.getPoint(0.92));
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    this.stageGroup.add(cone);
  }

  _renderRing(nodes) {
    while (this.stageGroup.children.length > 0) {
      disposeObject(this.stageGroup.children[0]);
    }
    this.nodeGroups = [];

    if (nodes.length === 0) {
      this.stageGroup.add(createLabel('HEAD → NULL (Empty Ring)', 'node-label null-badge', [0, 0, 0]));
      return;
    }

    const total = nodes.length;
    const positions = nodes.map((_, i) => this._nodePos(i, total));

    nodes.forEach((n, i) => {
      const { pos } = positions[i];
      const grp = new THREE.Group();
      grp.position.copy(pos);

      const box = createGlowingBox(1.15, 0.75, 0.85, 'idle');
      box.add(createLabel(`${n.value}`, 'node-label', [0, 0.62, 0]));
      grp.add(box);

      if (i === 0) {
        grp.add(createLabel('HEAD', 'node-label pointer-badge', [0, 1.25, 0]));
      } else if (i === total - 1) {
        grp.add(createLabel('TAIL', 'node-label subtle', [0, -0.7, 0]));
      }

      grp.userData.box = box;
      this.stageGroup.add(grp);
      this.nodeGroups.push(grp);

      const nextIdx = (i + 1) % total;
      const isReturn = i === total - 1;
      if (total === 1) {
        // Self-loop ring
        const loopGeo = new THREE.TorusGeometry(0.75, 0.04, 10, 32);
        const loopMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.6 });
        const loop = new THREE.Mesh(loopGeo, loopMat);
        loop.position.set(pos.x, 0, pos.z + 0.9);
        this.stageGroup.add(loop);
      } else {
        const fromEdge = pos.clone().lerp(positions[nextIdx].pos, 0.22);
        const toEdge = positions[nextIdx].pos.clone().lerp(pos, 0.22);
        this._addCurvedLink(fromEdge, toEdge, isReturn);
      }
    });
  }

  _updateHud() {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    const nodes = this.ds.snapshot();
    this.hudEl.innerHTML = `
      <div class="hud-title">Circular Linked List</div>
      <div class="hud-row"><span>Ring Size</span><span class="hud-val">${nodes.length} / ${this.ds.maxSize}</span></div>
      <div class="hud-row"><span>HEAD</span><span class="hud-val">${nodes[0]?.value ?? 'NULL'}</span></div>
      <div class="hud-row"><span>TAIL → next</span><span class="hud-val">${nodes.length ? `HEAD (${nodes[0].value})` : 'NULL'}</span></div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="cll-val" class="ctrl-input" type="text" placeholder="Value" value="50" />
      <button id="cll-head-btn" class="btn primary">+ Head</button>
      <button id="cll-tail-btn" class="btn primary">+ Tail</button>
      <button id="cll-del-btn" class="btn">Delete</button>
      <button id="cll-trav-btn" class="btn">Traverse Ring</button>
      <button id="cll-demo-btn" class="btn demo">Try It: Ring Loop</button>
    `;

    const input = wrap.querySelector('#cll-val');
    const run = (res) => {
      if (!res.ok && !res.steps) {
        showToast(res.error, 'error');
        return;
      }
      if (!res.ok) showToast(res.error, 'error');
      this._runSteps(res.before ?? this.ds.snapshot(), res.steps, res.ok ? 'done' : 'error');
    };

    wrap.querySelector('#cll-head-btn').addEventListener('click', () => run(this.ds.insertBeginning(input.value)));
    wrap.querySelector('#cll-tail-btn').addEventListener('click', () => run(this.ds.insertEnd(input.value)));
    wrap.querySelector('#cll-del-btn').addEventListener('click', () => run(this.ds.deleteByValue(input.value)));
    wrap.querySelector('#cll-trav-btn').addEventListener('click', () => run(this.ds.traverse()));
    wrap.querySelector('#cll-demo-btn').addEventListener('click', () => {
      this.ds = new CircularLinkedListDS([10, 20, 30, 40], 10);
      run(this.ds.traverse());
    });

    return wrap;
  }

  _runSteps(initialNodes, steps, terminalStatus = 'done') {
    this._renderRing(initialNodes);
    this.infoPanel.setStepsLog(steps);

    this.queue.load(steps, {
      onStepStart: (step, idx) => {
        const isErr = step.type === 'error' || step.type === 'not_found';
        this.infoPanel.highlightStep(idx, isErr ? 'error' : 'active');
      },
      stepRunner: (step) => this._executeStep(step),
      onStepComplete: (step, idx) => {
        const isErr = step.type === 'error' || step.type === 'not_found';
        this.infoPanel.highlightStep(idx, isErr || terminalStatus === 'error' ? 'error' : 'done');
        this._updateHud();
      }
    });
  }

  _executeStep(step) {
    if (step.type === 'visit') {
      this.nodeGroups.forEach((g, i) => {
        if (i < step.index) setMeshState(g.userData.box, 'visited');
        else if (i === step.index) setMeshState(g.userData.box, 'current');
        else setMeshState(g.userData.box, 'idle');
      });
      const grp = this.nodeGroups[step.index];
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (grp) grp.position.y = Math.sin(t * Math.PI) * 0.35;
        },
        onDone: () => { if (grp) grp.position.y = 0; }
      };
    }

    if (step.type === 'return_head') {
      this.nodeGroups.forEach((g) => setMeshState(g.userData.box, 'visited'));
      const head = this.nodeGroups[0];
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!head) return;
          const s = 1 + Math.sin(t * Math.PI) * 0.18;
          head.scale.set(s, s, s);
        },
        onDone: () => {
          this.nodeGroups.forEach((g) => setMeshState(g.userData.box, 'idle'));
        }
      };
    }

    if (step.type === 'insert_ring' || step.type === 'delete_ring') {
      this._renderRing(step.snapshot);
      this.nodeGroups.forEach((g) => setMeshState(g.userData.box, 'visited'));
      return {
        duration: step.duration,
        onUpdate: (t) => {
          const e = easeOutCubic(t);
          this.stageGroup.scale.setScalar(0.92 + 0.08 * e);
        },
        onDone: () => {
          this.stageGroup.scale.setScalar(1);
          this.nodeGroups.forEach((g) => setMeshState(g.userData.box, 'idle'));
        }
      };
    }

    if (step.type === 'not_found' || step.type === 'error') {
      this.nodeGroups.forEach((g) => setMeshState(g.userData.box, 'error'));
      return {
        duration: step.duration,
        onUpdate: (t) => {
          this.stageGroup.position.x = Math.sin(t * Math.PI * 6) * 0.12 * (1 - t);
        },
        onDone: () => {
          this.stageGroup.position.x = 0;
          this.nodeGroups.forEach((g) => setMeshState(g.userData.box, 'idle'));
        }
      };
    }

    if (step.type === 'done') {
      this._renderRing(step.snapshot);
      return null;
    }

    return null;
  }

  reset() {
    this.ds = new CircularLinkedListDS([10, 20, 30, 40], 10);
    this._renderRing(this.ds.snapshot());
    this._updateHud();
    this.infoPanel.clearLog('Circular Linked List reset to [10, 20, 30, 40].');
  }

  unmount() {
    this.nodeGroups = [];
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
