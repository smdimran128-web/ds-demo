export class InfoPanel {
  constructor(el) {
    this.el = el;
    this._logContainer = null;
    this._currentSnippets = {};
    this._activeCodeTab = null;
  }

  setTopicInfo(meta) {
    this._currentSnippets = meta.snippets || {};
    const snippetKeys = Object.keys(this._currentSnippets);
    this._activeCodeTab = snippetKeys[0] || null;

    const propsHtml = (meta.properties || [])
      .map((p) => `<li>${this._escape(p)}</li>`)
      .join('');

    const complexityHtml = (meta.complexity || [])
      .map(
        (row) =>
          `<tr><td>${this._escape(row.op)}</td><td class="mono">${this._escape(row.time)}</td><td class="mono">${this._escape(row.space || 'O(1)')}</td></tr>`
      )
      .join('');

    const codeSection =
      snippetKeys.length > 0
        ? `
      <details class="code-details">
        <summary>JS Code Snippets</summary>
        <div class="code-tabs">
          ${snippetKeys
            .map(
              (key, idx) =>
                `<button class="code-tab-btn${idx === 0 ? ' active' : ''}" data-snippet-key="${this._escape(key)}">${this._escape(key)}</button>`
            )
            .join('')}
        </div>
        <pre class="code-pre" id="info-code-pre">${this._escape(this._currentSnippets[this._activeCodeTab] || '')}</pre>
      </details>`
        : '';

    this.el.innerHTML = `
      <div class="info-section">
        <h2>${this._escape(meta.title)}</h2>
        <p>${this._escape(meta.intro)}</p>
        ${meta.realWorld ? `<p style="margin-top:8px;"><strong style="color:var(--text-primary)">Real-world use:</strong> ${this._escape(meta.realWorld)}</p>` : ''}
      </div>

      ${
        propsHtml
          ? `<div class="info-section">
              <h3>Key Properties</h3>
              <ul class="info-props-list">${propsHtml}</ul>
            </div>`
          : ''
      }

      ${
        complexityHtml
          ? `<div class="info-section">
              <h3>Complexity</h3>
              <table class="complexity-table">
                <thead><tr><th>Operation</th><th>Time</th><th>Space</th></tr></thead>
                <tbody>${complexityHtml}</tbody>
              </table>
            </div>`
          : ''
      }

      ${codeSection}

      <div class="info-section">
        <h3>Step-by-Step Explanation</h3>
        <div id="step-log-list" class="step-log-list">
          <div class="step-log-item">Run an operation or click <strong>Try It</strong> to watch animated steps here.</div>
        </div>
      </div>
    `;

    this._logContainer = this.el.querySelector('#step-log-list');

    const tabs = this.el.querySelectorAll('.code-tab-btn');
    const pre = this.el.querySelector('#info-code-pre');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.snippetKey;
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        if (pre) pre.textContent = this._currentSnippets[key] || '';
      });
    });
  }

  clearLog(placeholder = 'Ready for next operation.') {
    if (!this._logContainer) return;
    this._logContainer.innerHTML = `<div class="step-log-item">${this._escape(placeholder)}</div>`;
  }

  setStepsLog(steps) {
    if (!this._logContainer) return;
    if (!steps || steps.length === 0) {
      this.clearLog();
      return;
    }
    this._logContainer.innerHTML = steps
      .map(
        (step, i) =>
          `<div class="step-log-item" data-step-idx="${i}"><span class="step-num">#${i + 1}</span>${this._escape(step.description)}</div>`
      )
      .join('');
  }

  highlightStep(index, status = 'active') {
    if (!this._logContainer) return;
    const items = this._logContainer.querySelectorAll('.step-log-item');
    items.forEach((item, i) => {
      item.classList.remove('active', 'done', 'error');
      if (i < index) {
        item.classList.add('done');
      } else if (i === index) {
        item.classList.add(status);
        item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }

  appendLog(message, status = 'done') {
    if (!this._logContainer) return;
    if (this._logContainer.children.length === 1 && !this._logContainer.firstElementChild.dataset.stepIdx) {
      this._logContainer.innerHTML = '';
    }
    const div = document.createElement('div');
    div.className = `step-log-item ${status}`;
    div.textContent = message;
    this._logContainer.appendChild(div);
    div.scrollIntoView({ block: 'nearest' });
  }

  _escape(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
