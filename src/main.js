import './styles/main.css';
import { SceneManager } from './core/SceneManager.js';
import { AnimationQueue } from './core/AnimationQueue.js';
import { Sidebar } from './ui/Sidebar.js';
import { InfoPanel } from './ui/InfoPanel.js';
import { ControlBar } from './ui/ControlBar.js';
import { HomePage } from './pages/HomePage.js';
import { StackPage } from './pages/StackPage.js';
import { QueuePage } from './pages/QueuePage.js';
import { HanoiPage } from './pages/HanoiPage.js';
import { SinglyLinkedListPage } from './pages/SinglyLinkedListPage.js';
import { CircularLinkedListPage } from './pages/CircularLinkedListPage.js';
import { SparseMatrixPage } from './pages/SparseMatrixPage.js';
import { BinaryTreePage } from './pages/BinaryTreePage.js';
import { BSTPage } from './pages/BSTPage.js';
import { AVLPage } from './pages/AVLPage.js';
import { TraversalsPage } from './pages/TraversalsPage.js';

const webglContainer = document.getElementById('webgl-container');
const sidebarEl = document.getElementById('left-sidebar');
const infoPanelEl = document.getElementById('right-info-panel');
const controlBarEl = document.getElementById('bottom-control-bar');
const topicHudEl = document.getElementById('topic-hud');
const homeOverlayEl = document.getElementById('home-overlay');
const topicBadgeEl = document.getElementById('active-topic-badge');
const statusPillEl = document.getElementById('anim-status-pill');

const sceneManager = new SceneManager(webglContainer);
const animationQueue = new AnimationQueue();
const infoPanel = new InfoPanel(infoPanelEl);
const controlBar = new ControlBar(controlBarEl, animationQueue);

let activePage = null;
let activePageId = 'home';

const pages = new Map();

function registerPages() {
  pages.set('home', () => new HomePage(navigateTo));
  pages.set('stack', () => new StackPage());
  pages.set('queue', () => new QueuePage());
  pages.set('hanoi', () => new HanoiPage());
  pages.set('singly-ll', () => new SinglyLinkedListPage());
  pages.set('circular-ll', () => new CircularLinkedListPage());
  pages.set('sparse-matrix', () => new SparseMatrixPage());
  pages.set('binary-tree', () => new BinaryTreePage());
  pages.set('bst', () => new BSTPage());
  pages.set('avl', () => new AVLPage());
  pages.set('traversals', () => new TraversalsPage());
}

const sidebar = new Sidebar(sidebarEl, (topicId) => navigateTo(topicId));

function navigateTo(topicId) {
  const factory = pages.get(topicId);
  if (!factory) {
    return;
  }

  if (activePage && activePage.unmount) {
    activePage.unmount();
  }
  animationQueue.clear();
  sceneManager.clearStage();

  activePageId = topicId;
  activePage = factory();
  sidebar.setActive(topicId);

  topicBadgeEl.textContent = activePage.meta.title;

  activePage.mount({
    sceneManager,
    queue: animationQueue,
    infoPanel,
    controlBar,
    topicHud: topicHudEl,
    homeOverlay: homeOverlayEl
  });
}

// Wire animation queue status to top pill & control bar buttons
animationQueue.setStatusListener((status) => {
  statusPillEl.className = `status-pill ${status}`;
  const labels = { idle: 'Ready', playing: 'Playing', paused: 'Paused', done: 'Done' };
  statusPillEl.textContent = labels[status] || status;
  controlBar.updatePlaybackButtons(status);
});

// Drive animation queue + active page update inside render loop
sceneManager.addFrameCallback((dt) => {
  animationQueue.update(dt);
  if (activePage && typeof activePage.update === 'function') {
    activePage.update(dt);
  }
});

// Top bar actions
document.getElementById('brand-home-btn').addEventListener('click', () => navigateTo('home'));
document.getElementById('reset-camera-btn').addEventListener('click', () => {
  if (activePage && activePage.meta && activePage.meta.camera) {
    sceneManager.cameraController.transitionTo(
      activePage.meta.camera.position,
      activePage.meta.camera.target
    );
  }
});

// Mobile/Tablet drawers
document.getElementById('toggle-sidebar-btn').addEventListener('click', () => {
  sidebarEl.classList.toggle('open');
  infoPanelEl.classList.remove('open');
});
document.getElementById('toggle-info-btn').addEventListener('click', () => {
  infoPanelEl.classList.toggle('open');
  sidebarEl.classList.remove('open');
});

registerPages();
sceneManager.start();
navigateTo('home');
