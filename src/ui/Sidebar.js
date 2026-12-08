import { TOPIC_GROUPS } from './topicsRegistry.js';

export class Sidebar {
  constructor(el, onSelect) {
    this.el = el;
    this.onSelect = onSelect;
    this.activeId = 'home';
    this.render();
  }

  setActive(id) {
    this.activeId = id;
    const buttons = this.el.querySelectorAll('.nav-item');
    buttons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.topicId === id);
    });
  }

  render() {
    this.el.innerHTML = '';
    for (const grp of TOPIC_GROUPS) {
      const section = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'nav-group-title';
      title.textContent = grp.group;
      section.appendChild(title);

      const list = document.createElement('div');
      list.className = 'nav-list';

      for (const item of grp.items) {
        const btn = document.createElement('button');
        btn.className = `nav-item${item.id === this.activeId ? ' active' : ''}`;
        btn.dataset.topicId = item.id;
        btn.innerHTML = `<span>${item.title}</span><span class="nav-tag">${item.tag}</span>`;
        btn.addEventListener('click', () => {
          this.onSelect(item.id);
          this.el.classList.remove('open');
        });
        list.appendChild(btn);
      }

      section.appendChild(list);
      this.el.appendChild(section);
    }
  }
}
