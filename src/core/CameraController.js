import * as THREE from 'three';

export class CameraController {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.active = false;
    this.goalPos = new THREE.Vector3();
    this.goalTarget = new THREE.Vector3();
    this.speed = 6.5;

    // Cancel automatic camera glide if the user starts interacting manually
    this._onUserStart = () => {
      this.active = false;
    };
    this.controls.addEventListener('start', this._onUserStart);
  }

  transitionTo(position, target = [0, 0, 0], instant = false) {
    this.goalPos.set(position[0], position[1], position[2]);
    this.goalTarget.set(target[0], target[1], target[2]);
    if (instant) {
      this.camera.position.copy(this.goalPos);
      this.controls.target.copy(this.goalTarget);
      this.controls.update();
      this.active = false;
    } else {
      this.active = true;
    }
  }

  update(dt) {
    if (!this.active) return;
    const alpha = 1 - Math.exp(-this.speed * dt);
    this.camera.position.lerp(this.goalPos, alpha);
    this.controls.target.lerp(this.goalTarget, alpha);
    this.controls.update();

    if (
      this.camera.position.distanceTo(this.goalPos) < 0.03 &&
      this.controls.target.distanceTo(this.goalTarget) < 0.03
    ) {
      this.camera.position.copy(this.goalPos);
      this.controls.target.copy(this.goalTarget);
      this.controls.update();
      this.active = false;
    }
  }

  dispose() {
    this.controls.removeEventListener('start', this._onUserStart);
  }
}
