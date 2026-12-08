import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

export const STATE_COLORS = {
  idle: {
    color: 0x1e3a8a,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.42
  },
  secondary: {
    color: 0x312e81,
    emissive: 0x6366f1,
    emissiveIntensity: 0.45
  },
  current: {
    color: 0xb45309,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.85
  },
  visited: {
    color: 0x15803d,
    emissive: 0x22c55e,
    emissiveIntensity: 0.72
  },
  error: {
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.95
  },
  muted: {
    color: 0x0f172a,
    emissive: 0x1e293b,
    emissiveIntensity: 0.12
  }
};

export function createNodeMaterial(state = 'idle', opacity = 0.94) {
  const cfg = STATE_COLORS[state] || STATE_COLORS.idle;
  return new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.emissive,
    emissiveIntensity: cfg.emissiveIntensity,
    roughness: 0.25,
    metalness: 0.45,
    transparent: opacity < 1,
    opacity
  });
}

export function setMeshState(mesh, state = 'idle') {
  if (!mesh) return;
  const cfg = STATE_COLORS[state] || STATE_COLORS.idle;
  const apply = (mat) => {
    if (!mat || !mat.color) return;
    mat.color.setHex(cfg.color);
    if (mat.emissive) {
      mat.emissive.setHex(cfg.emissive);
      mat.emissiveIntensity = cfg.emissiveIntensity;
    }
  };
  if (mesh.material) {
    if (Array.isArray(mesh.material)) mesh.material.forEach(apply);
    else apply(mesh.material);
  }
}

export function createLabel(text, className = 'node-label', offset = [0, 0, 0]) {
  const div = document.createElement('div');
  div.className = className;
  div.textContent = text;
  const label = new CSS2DObject(div);
  label.position.set(offset[0], offset[1], offset[2]);
  return label;
}

export function updateLabel(labelObj, text, className) {
  if (!labelObj || !labelObj.element) return;
  if (text !== undefined) labelObj.element.textContent = text;
  if (className !== undefined) labelObj.element.className = className;
}

export function createGlowingBox(w = 1.6, h = 0.7, d = 1.1, state = 'idle') {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = createNodeMaterial(state);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const edges = new THREE.EdgesGeometry(geo);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.45
  });
  const wireframe = new THREE.LineSegments(edges, lineMat);
  mesh.add(wireframe);
  return mesh;
}

export function createGlowingSphere(radius = 0.55, state = 'idle') {
  const geo = new THREE.SphereGeometry(radius, 32, 24);
  const mat = createNodeMaterial(state);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export function createArrow3D(from, to, color = 0x38bdf8, headLength = 0.32, headWidth = 0.18) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(dir.length(), 0.001);
  const arrow = new THREE.ArrowHelper(dir.clone().normalize(), from, len, color, headLength, headWidth);
  return arrow;
}

export function createTubeEdge(from, to, radius = 0.05, color = 0x38bdf8) {
  const path = new THREE.LineCurve3(from.clone(), to.clone());
  const geo = new THREE.TubeGeometry(path, 8, radius, 8, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.3,
    transparent: true,
    opacity: 0.85
  });
  return new THREE.Mesh(geo, mat);
}

export function disposeObject(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.isCSS2DObject && obj.element && obj.element.parentNode) {
      obj.element.parentNode.removeChild(obj.element);
    }
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  if (root.parent) {
    root.parent.remove(root);
  }
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
