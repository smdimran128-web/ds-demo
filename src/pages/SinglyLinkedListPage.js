import * as THREE from 'three';
import { SinglyLinkedListDS } from '../ds/SinglyLinkedListDS.js';
import {
  createGlowingBox,
  createLabel,
  createArrow3D,
  setMeshState,
  easeOutCubic,
  disposeObject
} from '../core/ThreeHelpers.js';
import { showToast } from '../ui/Toast.js';

const SPACING = 2.6;

export class SinglyLinkedListPage {
  constructor() {
    this.ds = new SinglyLinkedListDS([12, 24, 36, 48], 9);
    this.stageGroup = null;
    this.nodeGroups = [];
    this.arrows = [];
    this.hudEl = null;
  }

  get meta() {
    return {
      id: 'singly-ll',
      title: 'Singly Linked List',
      camera: { position: [0, 3.6, 11.4], target: [0, 0, 0] },
      info: {
        title: 'Singly Linked List',
        intro:
          'A linear chain of nodes where each node stores a data payload and a next pointer to the following node, terminating at NULL.',
        realWorld:
          'Dynamic memory allocators, music playlists, undo chains, and hash-table collision buckets.',
        properties: [
          'Two-part node structure: [ data | next ]',
          'HEAD points to the first node; last node points to NULL',
          'O(1) insert/delete at HEAD without shifting elements',
          'In-place reversal flips each node’s next pointer sequentially'
        ],
        complexity: [
          { op: 'Insert Begin', time: 'O(1)', space: 'O(1)' },
          { op: 'Insert End', time: 'O(n)', space: 'O(1)' },
          { op: 'Search / Delete', time: 'O(n)', space: 'O(1)' },
          { op: 'Reverse', time: 'O(n)', space: 'O(1)' }
        ],
        snippets: {
          InsertHead: `insertAtBeginning(val) {\n  const node = new Node(val);\n  node.next = this.head;\n  this.head = node;\n}`,
          Reverse: `reverse() {\n  let prev = null, curr = this.head;\n  while (curr) {\n    const next = curr.next;\n    curr.next = prev;\n    prev = curr;\n    curr = next;\n  }\n  this.head = prev;\n}`,
          Search: `search(val) {\n  let curr = this.head, idx = 0;\n  while (curr) {\n    if (curr.val === val) return idx;\n    curr = curr.next; idx++;\n  }\n  return -1;\n}`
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
    this._renderList(this.ds.snapshot());
    this._updateHud();

    controlBar.mount(this._buildControls(), () => this.reset());
  }

  _nodeX(index, count) {
    return (index - (count - 1) / 2) * SPACING;
  }

  _renderList(nodes, { reversedArrowsUpTo = -1 } = {}) {
    while (this.stageGroup.children.length > 0) {
      disposeObject(this.stageGroup.children[0]);
    }
    this.nodeGroups = [];
    this.arrows = [];

    if (nodes.length === 0) {
      const headNull = createLabel('HEAD → NULL', 'node-label null-badge', [0, 0, 0]);
      this.stageGroup.add(headNull);
      return;
    }

    const total = nodes.length;
    nodes.forEach((n, i) => {
      const x = this._nodeX(i, total);
      const grp = new THREE.Group();
      grp.position.set(x, 0, 0);

      // Data compartment
      const dataBox = createGlowingBox(1.0, 0.86, 0.9, 'idle');
      dataBox.position.set(-0.28, 0, 0);
      dataBox.add(createLabel(`${n.value}`, 'node-label', [0, 0, 0.56]));
      grp.add(dataBox);

      // Next pointer compartment
      const nextBox = createGlowingBox(0.56, 0.86, 0.9, 'secondary');
      nextBox.position.set(0.52, 0, 0);
      nextBox.add(createLabel('next', 'node-label subtle', [0, -0.68, 0]));
      grp.add(nextBox);

      if (i === 0) {
        const headArrow = createArrow3D(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0.65, 0), 0xfbbf24, 0.24, 0.14);
        grp.add(headArrow);
        grp.add(createLabel('HEAD', 'node-label pointer-badge', [0, 1.8, 0]));
      }

      grp.userData.dataBox = dataBox;
      grp.userData.nextBox = nextBox;
      this.stageGroup.add(grp);
      this.nodeGroups.push(grp);

      // Arrow to next or NULL
      const isFlipped = i <= reversedArrowsUpTo;
      if (!isFlipped) {
        if (i < total - 1) {
          const nextX = this._nodeX(i + 1, total);
          const arrow = createArrow3D(
            new THREE.Vector3(x + 0.85, 0, 0),
            new THREE.Vector3(nextX - 0.85, 0, 0),
            0x38bdf8,
            0.26,
            0.15
          );
          this.stageGroup.add(arrow);
          this.arrows.push(arrow);
        } else {
          const nullX = x + 1.85;
          const arrow = createArrow3D(
            new THREE.Vector3(x + 0.85, 0, 0),
            new THREE.Vector3(nullX - 0.35, 0, 0),
            0xef4444,
            0.24,
            0.14
          );
          this.stageGroup.add(arrow);
          this.stageGroup.add(createLabel('NULL', 'node-label null-badge', [nullX, 0, 0]));
          this.arrows.push(arrow);
        }
      } else {
        // Reversed arrow pointing left
        if (i === 0) {
          const nullX = x - 1.8;
          const arrow = createArrow3D(
            new THREE.Vector3(x - 0.85, 0, 0),
            new THREE.Vector3(nullX + 0.35, 0, 0),
            0xef4444,
            0.24,
            0.14
          );
          this.stageGroup.add(arrow);
          this.stageGroup.add(createLabel('NULL', 'node-label null-badge', [nullX, 0, 0]));
        } else {
          const prevX = this._nodeX(i - 1, total);
          const arrow = createArrow3D(
            new THREE.Vector3(x - 0.85, 0.22, 0),
            new THREE.Vector3(prevX + 0.85, 0.22, 0),
            0x22c55e,
            0.26,
            0.15
          );
          this.stageGroup.add(arrow);
        }
      }
    });
  }

  _setNodeColor(index, state) {
    const grp = this.nodeGroups[index];
    if (!grp) return;
    setMeshState(grp.userData.dataBox, state);
  }

  _updateHud() {
    if (!this.hudEl) return;
    this.hudEl.classList.remove('hidden');
    const nodes = this.ds.snapshot();
    this.hudEl.innerHTML = `
      <div class="hud-title">Singly Linked List</div>
      <div class="hud-row"><span>Length</span><span class="hud-val">${nodes.length} / ${this.ds.maxSize}</span></div>
      <div class="hud-row"><span>HEAD</span><span class="hud-val">${nodes[0]?.value ?? 'NULL'}</span></div>
      <div class="hud-row"><span>TAIL</span><span class="hud-val">${nodes[nodes.length - 1]?.value ?? 'NULL'}</span></div>
    `;
  }

  _buildControls() {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl-group';
    wrap.innerHTML = `
      <input id="sll-val" class="ctrl-input" type="text" placeholder="Value" value="55" />
      <input id="sll-pos" class="ctrl-input narrow" type="text" placeholder="Pos" value="1" title="Position (0-based)" />
      <button id="sll-head-btn" class="btn primary">+ Head</button>
      <button id="sll-tail-btn" class="btn primary">+ Tail</button>
      <button id="sll-pos-btn" class="btn">+ @Pos</button>
      <button id="sll-del-btn" class="btn">Delete</button>
      <button id="sll-search-btn" class="btn">Search</button>
      <button id="sll-trav-btn" class="btn">Traverse</button>
      <button id="sll-rev-btn" class="btn">Reverse</button>
      <button id="sll-demo-btn" class="btn demo">Try It: Reverse</button>
    `;

    const valInput = wrap.querySelector('#sll-val');
    const posInput = wrap.querySelector('#sll-pos');

    const run = (res, isErr = false) => {
      if (!res.ok && !res.steps) {
        showToast(res.error, 'error');
        return;
      }
      if (!res.ok) showToast(res.error, 'error');
      this._runSteps(res.before ?? this.ds.snapshot(), res.steps, isErr || !res.ok ? 'error' : 'done');
    };

    wrap.querySelector('#sll-head-btn').addEventListener('click', () => run(this.ds.insertAtBeginning(valInput.value)));
    wrap.querySelector('#sll-tail-btn').addEventListener('click', () => run(this.ds.insertAtEnd(valInput.value)));
    wrap.querySelector('#sll-pos-btn').addEventListener('click', () => run(this.ds.insertAtPosition(valInput.value, posInput.value)));
    wrap.querySelector('#sll-del-btn').addEventListener('click', () => run(this.ds.deleteByValue(valInput.value)));
    wrap.querySelector('#sll-search-btn').addEventListener('click', () => run(this.ds.search(valInput.value)));
    wrap.querySelector('#sll-trav-btn').addEventListener('click', () => run(this.ds.traverse()));
    wrap.querySelector('#sll-rev-btn').addEventListener('click', () => run(this.ds.reverse()));
    wrap.querySelector('#sll-demo-btn').addEventListener('click', () => {
      this.ds = new SinglyLinkedListDS([12, 24, 36, 48], 9);
      run(this.ds.reverse());
    });

    return wrap;
  }

  _runSteps(initialNodes, steps, terminalStatus = 'done') {
    this._renderList(initialNodes);
    this._reverseCacheNodes = initialNodes;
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
      },
      onQueueComplete: () => {
        this._updateHud();
      }
    });
  }

  _executeStep(step) {
    if (step.type === 'visit') {
      this.nodeGroups.forEach((_, i) => {
        if (i < step.index) setMeshState(this.nodeGroups[i].userData.dataBox, 'visited');
        else if (i === step.index) setMeshState(this.nodeGroups[i].userData.dataBox, 'current');
        else setMeshState(this.nodeGroups[i].userData.dataBox, 'idle');
      });
      const grp = this.nodeGroups[step.index];
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!grp) return;
          grp.position.y = Math.sin(t * Math.PI) * 0.25;
        },
        onDone: () => { if (grp) grp.position.y = 0; }
      };
    }

    if (step.type === 'found') {
      this._setNodeColor(step.index, 'visited');
      const grp = this.nodeGroups[step.index];
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!grp) return;
          const s = 1 + Math.sin(t * Math.PI) * 0.16;
          grp.scale.set(s, s, s);
        }
      };
    }

    if (step.type === 'not_found' || step.type === 'error') {
      this.nodeGroups.forEach((_, i) => this._setNodeColor(i, 'error'));
      return {
        duration: step.duration,
        onUpdate: (t) => {
          this.stageGroup.position.x = Math.sin(t * Math.PI * 6) * 0.12 * (1 - t);
        },
        onDone: () => {
          this.stageGroup.position.x = 0;
          this.nodeGroups.forEach((_, i) => this._setNodeColor(i, 'idle'));
        }
      };
    }

    if (step.type === 'insert_node') {
      this._renderList(step.snapshot);
      const grp = this.nodeGroups[step.index];
      if (grp) {
        this._setNodeColor(step.index, 'visited');
        return {
          duration: step.duration,
          onUpdate: (t) => {
            grp.position.y = 1.6 * (1 - easeOutCubic(t));
          }
        };
      }
      return null;
    }

    if (step.type === 'delete_node') {
      const grp = this.nodeGroups[step.index];
      if (grp) this._setNodeColor(step.index, 'error');
      return {
        duration: step.duration,
        onUpdate: (t) => {
          if (!grp) return;
          const e = easeOutCubic(t);
          grp.position.y = 1.8 * e;
          grp.scale.setScalar(1 - 0.7 * e);
        },
        onDone: () => {
          this._renderList(step.snapshot);
        }
      };
    }

    if (step.type === 'reverse_step') {
      this._renderList(this._reverseCacheNodes, { reversedArrowsUpTo: step.index });
      this._setNodeColor(step.index, 'current');
      return {
        duration: step.duration,
        onUpdate: (t) => {
          const grp = this.nodeGroups[step.index];
          if (grp) grp.position.y = Math.sin(t * Math.PI) * 0.3;
        }
      };
    }

    if (step.type === 'reverse_complete') {
      this._renderList(step.snapshot);
      this.nodeGroups.forEach((_, i) => this._setNodeColor(i, 'visited'));
      return {
        duration: step.duration,
        onUpdate: () => {},
        onDone: () => {
          this.nodeGroups.forEach((_, i) => this._setNodeColor(i, 'idle'));
        }
      };
    }

    if (step.type === 'done') {
      this._renderList(step.snapshot);
      return null;
    }

    return null;
  }

  reset() {
    this.ds = new SinglyLinkedListDS([12, 24, 36, 48], 9);
    this._renderList(this.ds.snapshot());
    this._updateHud();
    this.infoPanel.clearLog('Singly Linked List reset to [12, 24, 36, 48].');
  }

  unmount() {
    this.nodeGroups = [];
    this.arrows = [];
    if (this.hudEl) this.hudEl.classList.add('hidden');
  }
}
