import { SceneManager } from './cosmos/SceneManager.js';

const canvas = document.getElementById('cosmos');
const hoverTitle = document.getElementById('hover-title');
const contentReveal = document.getElementById('content-reveal');
const contentBody = document.getElementById('content-body');
const returnBtn = document.getElementById('return-btn');
const scrollHint = document.getElementById('scroll-hint');
const whisper = document.getElementById('whisper');

const scene = new SceneManager(canvas);

function handleReturn(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (scene.isImmersed) {
    scene.returnHome();
  }
}

scene.onHoverChange = (cluster) => {
  if (cluster) {
    const tierLabel = ['', '初境', '化境', '悟境', '天境'][cluster.section.tier] ?? '';
    hoverTitle.innerHTML = `${cluster.section.title}<span class="subtitle">${cluster.section.subtitle} · ${tierLabel}</span>`;
    hoverTitle.classList.add('visible');
    document.body.style.cursor = 'pointer';
  } else if (!scene.isImmersed) {
    hoverTitle.classList.remove('visible');
    document.body.style.cursor = 'grab';
  }
};

scene.onImmerseStart = () => {
  returnBtn.classList.add('show');
  document.body.classList.add('immersed');
  scrollHint.classList.add('hidden');
  whisper.style.opacity = '0';
};

scene.onClusterOpen = (cluster) => {
  contentBody.innerHTML = cluster.section.content;
  contentReveal.classList.add('active');
  contentReveal.setAttribute('aria-hidden', 'false');
};

scene.onClusterClose = () => {
  contentBody.innerHTML = '';
  contentReveal.classList.remove('active');
  contentReveal.setAttribute('aria-hidden', 'true');
  returnBtn.classList.remove('show');
  document.body.classList.remove('immersed');
  scrollHint.classList.remove('hidden');
  hoverTitle.classList.remove('visible');
};

returnBtn.addEventListener('click', handleReturn);
returnBtn.addEventListener('pointerdown', (e) => e.stopPropagation());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') handleReturn(e);
});

scene.start();
