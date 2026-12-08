import * as THREE from 'three';
import {
  createGlowingSphere,
  createLabel,
  createTubeEdge,
  setMeshState,
  disposeObject,
  easeInOutCubic
} from './ThreeHelpers.js';

export class TreeRenderer {
  constructor(stageGroup, { showBalanceFactor = false } = {}) {
    this.stageGroup = stageGroup;
    this.showBalanceFactor = showBalanceFactor;
    this.treeGroup = new THREE.Group();
    this.stageGroup.add(this.treeGroup);
    this.nodeMeshes = new Map(); // id -> { mesh, pos, bfLabel }
    this.edgeMeshes = [];
  }

  _computeLayout(root) {
    const positions = new Map();
    if (!root) return positions;

    const getDepth = (n) => (n ? 1 + Math.max(getDepth(n.left), getDepth(n.right)) : 0);
    const maxDepth = getDepth(root);
    const levelHeight = 1.65;
    const topY = ((maxDepth - 1) * levelHeight) / 2 + 0.3;

    const place = (node, depth, x, span) => {
      if (!node) return;
      const y = topY - depth * levelHeight;
      positions.set(node.id, { pos: new THREE.Vector3(x, y, 0), node });
      const nextSpan = Math.max(0.95, span * 0.52);
      if (node.left) place(node.left, depth + 1, x - span, nextSpan);
      if (node.right) place(node.right, depth + 1, x + span, nextSpan);
    };

    const initialSpan = Math.min(4.2, Math.max(2.0, maxDepth * 0.85));
    place(root, 0, 0, initialSpan);
    return positions;
  }

  renderImmediate(root) {
    while (this.treeGroup.children.length > 0) {
      disposeObject(this.treeGroup.children[0]);
    }
    this.nodeMeshes.clear();
    this.edgeMeshes = [];

    if (!root) {
      this.treeGroup.add(createLabel('EMPTY TREE', 'node-label null-badge', [0, 0, 0]));
      return;
    }

    const layout = this._computeLayout(root);
    for (const [id, info] of layout.entries()) {
      const { pos, node } = info;
      const sphere = createGlowingSphere(0.46, 'idle');
      sphere.position.copy(pos);
      sphere.add(createLabel(`${node.value}`, 'node-label', [0, 0, 0.55]));

      let bfLabel = null;
      if (this.showBalanceFactor && typeof node.bf === 'number') {
        const bfText = `BF:${node.bf > 0 ? `+${node.bf}` : node.bf}`;
        const cls = Math.abs(node.bf) > 1 ? 'node-label bf-badge unbalanced' : 'node-label bf-badge';
        bfLabel = createLabel(bfText, cls, [0, 0.68, 0]);
        sphere.add(bfLabel);
      }

      this.treeGroup.add(sphere);
      this.nodeMeshes.set(id, { mesh: sphere, pos: pos.clone(), bfLabel });
    }

    this._rebuildEdges(root, layout);
  }

  _rebuildEdges(root, layout) {
    for (const e of this.edgeMeshes) disposeObject(e);
    this.edgeMeshes = [];

    const walk = (node) => {
      if (!node) return;
      const pInfo = layout.get(node.id);
      if (node.left && layout.has(node.left.id)) {
        const cInfo = layout.get(node.left.id);
        const edge = createTubeEdge(pInfo.pos, cInfo.pos, 0.045, 0x38bdf8);
        this.treeGroup.add(edge);
        this.edgeMeshes.push(edge);
        walk(node.left);
      }
      if (node.right && layout.has(node.right.id)) {
        const cInfo = layout.get(node.right.id);
        const edge = createTubeEdge(pInfo.pos, cInfo.pos, 0.045, 0x6366f1);
        this.treeGroup.add(edge);
        this.edgeMeshes.push(edge);
        walk(node.right);
      }
    };
    walk(root);
  }

  /**
   * Returns a tween spec that smoothly glides nodes to their new positions (ideal for AVL rotations).
   */
  animateTransition(nextRoot, duration = 600) {
    if (!nextRoot) {
      this.renderImmediate(null);
      return null;
    }

    const nextLayout = this._computeLayout(nextRoot);
    const startPositions = new Map();
    for (const [id, entry] of this.nodeMeshes.entries()) {
      startPositions.set(id, entry.mesh.position.clone());
    }

    // Rebuild immediately with new nodes/badges, then lerp existing nodes from old positions
    this.renderImmediate(nextRoot);

    const animEntries = [];
    for (const [id, entry] of this.nodeMeshes.entries()) {
      const from = startPositions.get(id) || entry.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
      const to = entry.pos.clone();
      entry.mesh.position.copy(from);
      animEntries.push({ mesh: entry.mesh, from, to });
    }

    // Temporarily hide edges while nodes glide, then rebuild edges cleanly at end
    for (const e of this.edgeMeshes) e.visible = false;

    return {
      duration,
      onUpdate: (t) => {
        const e = easeInOutCubic(t);
        for (const item of animEntries) {
          item.mesh.position.lerpVectors(item.from, item.to, e);
        }
      },
      onDone: () => {
        for (const item of animEntries) {
          item.mesh.position.copy(item.to);
        }
        this._rebuildEdges(nextRoot, nextLayout);
      }
    };
  }

  setNodeState(nodeId, state) {
    const entry = this.nodeMeshes.get(nodeId);
    if (entry) setMeshState(entry.mesh, state);
  }

  resetAllStates() {
    for (const entry of this.nodeMeshes.values()) {
      setMeshState(entry.mesh, 'idle');
    }
  }
}
