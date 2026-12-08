import * as THREE from 'three';
import { getAllTopicCards } from '../ui/topicsRegistry.js';
import { createGlowingBox, createGlowingSphere, createTubeEdge } from '../core/ThreeHelpers.js';

export class HomePage {
  constructor(onNavigate) {
    this.onNavigate = onNavigate;
    this.heroGroup = null;
    this.orbitNodes = [];
    this.particles = null;
    this.time = 0;
  }

  get meta() {
    return {
      id: 'home',
      title: 'Home',
      camera: { position: [0, 3.8, 12.5], target: [0, 0.5, 0] },
      info: {
        title: 'Welcome to DS Visualizer 3D',
        intro:
          'Explore core data structures and algorithms through interactive 3D animations. Rotate, zoom, step through operations, and inspect time complexity and JS code.',
        realWorld:
          'Used across compilers, operating systems, databases, pathfinding engines, and graphics pipelines.',
        properties: [
          '10 interactive 3D data-structure & algorithm modules',
          'Step-by-step animated queue with Play, Pause, Step & Speed controls',
          'Color-coded states: Yellow = Current, Green = Visited/Done, Red = Error/Unbalanced',
          'Pure decoupled DS logic classes + Three.js WebGL & CSS2D labels'
        ],
        complexity: [
          { op: 'Stack / Queue', time: 'O(1)', space: 'O(n)' },
          { op: 'Linked List Search', time: 'O(n)', space: 'O(1)' },
          { op: 'BST / AVL Lookup', time: 'O(log n)', space: 'O(n)' },
          { op: 'Tower of Hanoi', time: 'O(2^n)', space: 'O(n)' }
        ],
        snippets: {}
      }
    };
  }

  mount({ sceneManager, queue, infoPanel, controlBar, topicHud, homeOverlay }) {
    this.sceneManager = sceneManager;
    this.homeOverlay = homeOverlay;
    queue.clear();
    topicHud.classList.add('hidden');
    infoPanel.setTopicInfo(this.meta.info);
    controlBar.mount(null, () => {});

    sceneManager.setGridY(-3.2);
    sceneManager.cameraController.transitionTo(this.meta.camera.position, this.meta.camera.target);

    this._buildHeroScene(sceneManager.stageGroup);
    this._renderOverlay(homeOverlay);
  }

  _buildHeroScene(root) {
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0, 1.3, 0);
    root.add(this.heroGroup);

    // Central glowing core icosahedron
    const coreGeo = new THREE.IcosahedronGeometry(1.15, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.6,
      wireframe: false
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    const wireGeo = new THREE.EdgesGeometry(coreGeo);
    const wire = new THREE.LineSegments(
      wireGeo,
      new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.7 })
    );
    coreMesh.add(wire);
    this.heroGroup.add(coreMesh);
    this.coreMesh = coreMesh;

    // Orbital ring of mini data-structure sculptures (nodes + edges)
    this.orbitNodes = [];
    const ringCount = 8;
    const radius = 3.6;
    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = Math.sin(angle * 2) * 0.55;

      const node =
        i % 2 === 0
          ? createGlowingSphere(0.36, i % 3 === 0 ? 'visited' : 'idle')
          : createGlowingBox(0.62, 0.44, 0.62, i % 4 === 1 ? 'current' : 'secondary');
      node.position.set(x, y, z);
      this.heroGroup.add(node);
      this.orbitNodes.push({ mesh: node, baseY: y, phase: angle });

      const spoke = createTubeEdge(new THREE.Vector3(0, 0, 0), new THREE.Vector3(x, y, z), 0.025, 0x38bdf8);
      this.heroGroup.add(spoke);
    }

    // Floating starfield particles
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.07,
      transparent: true,
      opacity: 0.65
    });
    this.particles = new THREE.Points(pGeo, pMat);
    root.add(this.particles);
  }

  _renderOverlay(homeOverlay) {
    const cards = getAllTopicCards();
    homeOverlay.classList.remove('hidden');
    homeOverlay.innerHTML = `
      <div class="home-hero-text">
        <h1>Learn Data Structures in <span class="accent-3d">Interactive 3D</span></h1>
        <p>Pick any topic below to launch its 3D sandbox, run operations step-by-step, and inspect live pointers, rotations, and complexity.</p>
      </div>
      <div class="home-cards-grid">
        ${cards
          .map(
            (c) => `
          <button class="home-card" data-topic-id="${c.id}">
            <div class="home-card-cat">${c.group} · ${c.tag}</div>
            <h3>${c.title}</h3>
            <p>${c.short}</p>
          </button>`
          )
          .join('')}
      </div>
    `;

    homeOverlay.querySelectorAll('.home-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.onNavigate(card.dataset.topicId);
      });
    });
  }

  update(dt) {
    this.time += dt;
    if (this.heroGroup) {
      this.heroGroup.rotation.y += dt * 0.28;
    }
    if (this.coreMesh) {
      this.coreMesh.rotation.x += dt * 0.4;
      this.coreMesh.rotation.z += dt * 0.22;
    }
    for (const item of this.orbitNodes) {
      item.mesh.position.y = item.baseY + Math.sin(this.time * 2 + item.phase) * 0.22;
      item.mesh.rotation.y += dt * 0.8;
    }
    if (this.particles) {
      this.particles.rotation.y -= dt * 0.04;
    }
  }

  unmount() {
    if (this.homeOverlay) {
      this.homeOverlay.classList.add('hidden');
      this.homeOverlay.innerHTML = '';
    }
    this.heroGroup = null;
    this.orbitNodes = [];
    this.particles = null;
  }
}
