export class ControlBar {
  constructor(el, animationQueue) {
    this.el = el;
    this.queue = animationQueue;
    this._onReset = null;
    this._speed = 1.0;
    this._playbackState = 'idle';
  }

  /**
   * Renders topic-specific operation controls alongside shared playback controls.
   * @param {HTMLElement|null} topicControlsEl
   * @param {Function} onReset
   */
  mount(topicControlsEl, onReset) {
    this._onReset = onReset;
    this.el.innerHTML = '';

    const leftGroup = document.createElement('div');
    leftGroup.className = 'ctrl-group';
    if (topicControlsEl) {
      leftGroup.appendChild(topicControlsEl);
    } else {
      const hint = document.createElement('span');
      hint.style.fontSize = '0.82rem';
      hint.style.color = 'var(--text-secondary)';
      hint.textContent = 'Select any data structure from the sidebar or cards to begin.';
      leftGroup.appendChild(hint);
    }

    const rightGroup = document.createElement('div');
    rightGroup.className = 'ctrl-group';
    rightGroup.innerHTML = `
      <button id="ctrl-play-btn" class="btn" title="Play">▶ Play</button>
      <button id="ctrl-pause-btn" class="btn" title="Pause">⏸ Pause</button>
      <button id="ctrl-step-btn" class="btn" title="Step Forward">⏭ Step</button>
      <button id="ctrl-reset-btn" class="btn danger" title="Reset">↺ Reset</button>
      <label class="speed-control">
        <span>Speed</span>
        <input id="ctrl-speed-slider" type="range" min="0.25" max="3" step="0.25" value="${this._speed}" />
        <span id="ctrl-speed-val" style="font-family:var(--font-mono);min-width:34px;">${this._speed}x</span>
      </label>
    `;

    this.el.appendChild(leftGroup);
    this.el.appendChild(rightGroup);

    this._playBtn = rightGroup.querySelector('#ctrl-play-btn');
    this._pauseBtn = rightGroup.querySelector('#ctrl-pause-btn');
    this._stepBtn = rightGroup.querySelector('#ctrl-step-btn');
    this._resetBtn = rightGroup.querySelector('#ctrl-reset-btn');
    const slider = rightGroup.querySelector('#ctrl-speed-slider');
    const speedVal = rightGroup.querySelector('#ctrl-speed-val');

    this._playBtn.addEventListener('click', () => this.queue.play());
    this._pauseBtn.addEventListener('click', () => this.queue.pause());
    this._stepBtn.addEventListener('click', () => this.queue.step());
    this._resetBtn.addEventListener('click', () => {
      this.queue.clear();
      if (this._onReset) this._onReset();
    });

    slider.addEventListener('input', (e) => {
      this._speed = parseFloat(e.target.value);
      speedVal.textContent = `${this._speed}x`;
      this.queue.setSpeed(this._speed);
    });

    this.updatePlaybackButtons(this.queue.status);
  }

  updatePlaybackButtons(status) {
    this._playbackState = status;
    if (!this._playBtn) return;
    const hasSteps = this.queue.steps.length > 0;
    this._playBtn.disabled = !hasSteps || status === 'playing' || status === 'done';
    this._pauseBtn.disabled = status !== 'playing';
    this._stepBtn.disabled = !hasSteps || status === 'done';
  }
}
