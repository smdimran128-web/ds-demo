export class AnimationQueue {
  constructor() {
    this.steps = [];
    this.currentIndex = -1;
    this.status = 'idle'; // 'idle' | 'playing' | 'paused' | 'done'
    this.speed = 1.0;

    this._onStepStart = null;
    this._onStepComplete = null;
    this._onQueueComplete = null;
    this._onStatusChange = null;
    this._stepRunner = null;

    this._activeTween = null;
    this._steppingOne = false;
    this._stepWaitTimer = 0;
  }

  setStatusListener(fn) {
    this._onStatusChange = fn;
  }

  _setStatus(status) {
    this.status = status;
    if (this._onStatusChange) {
      this._onStatusChange(status, this.currentIndex, this.steps.length);
    }
  }

  setSpeed(speed) {
    this.speed = Math.max(0.25, Math.min(4.0, Number(speed) || 1));
  }

  load(steps, { stepRunner, onStepStart, onStepComplete, onQueueComplete, autoPlay = true } = {}) {
    this.clear(false);
    this.steps = Array.isArray(steps) ? steps : [];
    this._stepRunner = stepRunner || null;
    this._onStepStart = onStepStart || null;
    this._onStepComplete = onStepComplete || null;
    this._onQueueComplete = onQueueComplete || null;
    this.currentIndex = -1;

    if (this.steps.length === 0) {
      this._setStatus('idle');
      return;
    }

    if (autoPlay) {
      this.play();
    } else {
      this._setStatus('paused');
    }
  }

  play() {
    if (this.steps.length === 0) return;
    if (this.status === 'done') return;
    this._steppingOne = false;
    this._setStatus('playing');
    if (this.currentIndex === -1 && !this._activeTween) {
      this._advanceNext();
    }
  }

  pause() {
    if (this.status === 'playing') {
      this._steppingOne = false;
      this._setStatus('paused');
    }
  }

  step() {
    if (this.steps.length === 0 || this.status === 'done') return;
    this._steppingOne = true;
    this._setStatus('playing');
    if (!this._activeTween) {
      this._advanceNext();
    }
  }

  clear(notify = true) {
    this.steps = [];
    this.currentIndex = -1;
    this._activeTween = null;
    this._steppingOne = false;
    this._stepWaitTimer = 0;
    if (notify) this._setStatus('idle');
  }

  /**
   * Called inside the render loop with delta time in seconds.
   */
  update(dt) {
    if (this.status !== 'playing') return;

    const scaledDt = dt * this.speed;

    if (this._activeTween) {
      this._activeTween.elapsed += scaledDt * 1000;
      const t = Math.min(1, this._activeTween.elapsed / Math.max(1, this._activeTween.duration));
      this._activeTween.onUpdate(t);
      if (t >= 1) {
        const doneCb = this._activeTween.onDone;
        this._activeTween = null;
        if (doneCb) doneCb();
        this._finishCurrentStep();
      }
      return;
    }

    if (this._stepWaitTimer > 0) {
      this._stepWaitTimer -= scaledDt * 1000;
      if (this._stepWaitTimer <= 0) {
        this._stepWaitTimer = 0;
        this._finishCurrentStep();
      }
    }
  }

  _advanceNext() {
    this.currentIndex += 1;
    if (this.currentIndex >= this.steps.length) {
      this.currentIndex = this.steps.length - 1;
      this._steppingOne = false;
      this._setStatus('done');
      if (this._onQueueComplete) this._onQueueComplete();
      return;
    }

    const step = this.steps[this.currentIndex];
    if (this._onStepStart) {
      this._onStepStart(step, this.currentIndex, this.steps.length);
    }

    if (this._stepRunner) {
      const tweenSpec = this._stepRunner(step, this.currentIndex);
      if (tweenSpec && typeof tweenSpec.onUpdate === 'function') {
        this._activeTween = {
          elapsed: 0,
          duration: tweenSpec.duration ?? step.duration ?? 450,
          onUpdate: tweenSpec.onUpdate,
          onDone: tweenSpec.onDone || null
        };
        return;
      }
    }

    this._stepWaitTimer = step.duration ?? 380;
  }

  _finishCurrentStep() {
    const step = this.steps[this.currentIndex];
    if (this._onStepComplete && step) {
      this._onStepComplete(step, this.currentIndex, this.steps.length);
    }

    if (this.currentIndex >= this.steps.length - 1) {
      this._steppingOne = false;
      this._setStatus('done');
      if (this._onQueueComplete) this._onQueueComplete();
      return;
    }

    if (this._steppingOne) {
      this._steppingOne = false;
      this._setStatus('paused');
      return;
    }

    if (this.status === 'playing') {
      this._advanceNext();
    }
  }
}
