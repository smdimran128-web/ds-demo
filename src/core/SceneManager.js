import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { CameraController } from './CameraController.js';
import { disposeObject } from './ThreeHelpers.js';

export class SceneManager {
  constructor(containerEl) {
    this.container = containerEl;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050814, 0.014);

    const width = Math.max(1, containerEl.clientWidth);
    const height = Math.max(1, containerEl.clientHeight);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 200);
    this.camera.position.set(0, 5, 13);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(width, height);
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.top = '0';
    this.labelRenderer.domElement.style.left = '0';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    this.container.appendChild(this.labelRenderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    this.cameraController = new CameraController(this.camera, this.controls);

    this._setupLights();
    this._setupFloorGrid();

    // Dedicated root group for the active topic's 3D meshes
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    this._frameCallbacks = [];
    this._clock = new THREE.Clock();
    this._rafId = null;

    this._resizeObserver = new ResizeObserver(() => this.handleResize());
    this._resizeObserver.observe(this.container);
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0xcbd5e1, 0.75);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(8, 16, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const rimCyan = new THREE.PointLight(0x38bdf8, 1.8, 36);
    rimCyan.position.set(-9, 7, -6);
    this.scene.add(rimCyan);

    const rimIndigo = new THREE.PointLight(0x6366f1, 1.5, 36);
    rimIndigo.position.set(9, 5, 7);
    this.scene.add(rimIndigo);
  }

  _setupFloorGrid() {
    this.grid = new THREE.GridHelper(40, 40, 0x1e3a8a, 0x0f172a);
    this.grid.position.y = -3.2;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.45;
    this.scene.add(this.grid);
  }

  setGridY(y) {
    this.grid.position.y = y;
  }

  setGridVisible(visible) {
    this.grid.visible = visible;
  }

  clearStage() {
    while (this.stageGroup.children.length > 0) {
      const child = this.stageGroup.children[0];
      disposeObject(child);
    }
  }

  addFrameCallback(fn) {
    this._frameCallbacks.push(fn);
  }

  handleResize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.labelRenderer.setSize(width, height);
  }

  start() {
    if (this._rafId !== null) return;
    const animate = () => {
      this._rafId = requestAnimationFrame(animate);
      const dt = Math.min(this._clock.getDelta(), 0.05);
      this.cameraController.update(dt);
      this.controls.update();
      for (const cb of this._frameCallbacks) {
        cb(dt);
      }
      this.renderer.render(this.scene, this.camera);
      this.labelRenderer.render(this.scene, this.camera);
    };
    animate();
  }

  dispose() {
    if (this._rafId !== null) cancelAnimationFrame(this._rafId);
    this._resizeObserver.disconnect();
    this.cameraController.dispose();
    this.clearStage();
    this.renderer.dispose();
  }
}
