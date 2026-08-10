const demo = document.querySelector('#demo');
const stage = document.querySelector('#demo-stage');
const startButton = document.querySelector('#start-demo');
const state = document.querySelector('#demo-state');
const outline = document.querySelector('#inspect-outline');
const label = document.querySelector('#inspect-label');
const resolvedAddress = document.querySelector('#resolved-address');
const resolvedSource = document.querySelector('#resolved-source');
const targets = [...document.querySelectorAll('[data-demo-target]')];
const copyButton = document.querySelector('#copy-install');
const installCommand = document.querySelector('#install-command');

let active = false;
let pinnedTarget = null;
let currentTarget = targets[0] ?? null;

function targetDetails(target) {
  return {
    address: target.dataset.address ?? 'unknown callsign',
    source: target.dataset.source ?? 'source unavailable',
    line: target.dataset.line ?? '0:0',
  };
}

function positionOutline(target) {
  if (!stage || !outline || !label) return;
  const stageRect = stage.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const top = targetRect.top - stageRect.top;

  outline.style.left = `${targetRect.left - stageRect.left - 3}px`;
  outline.style.top = `${top - 3}px`;
  outline.style.width = `${targetRect.width + 6}px`;
  outline.style.height = `${targetRect.height + 6}px`;
  outline.classList.toggle('label-below', top < label.offsetHeight + 18);
}

function showTarget(target) {
  if (!target || !label || !resolvedAddress || !resolvedSource || !outline) return;
  currentTarget = target;
  const details = targetDetails(target);
  label.textContent = details.address;
  resolvedAddress.textContent = details.address;
  resolvedSource.textContent = `${details.source}:${details.line}`;
  outline.classList.toggle('is-pinned', target === pinnedTarget);
  positionOutline(target);
}

function setActive(nextActive) {
  if (!demo || !startButton || !state) return;
  active = nextActive;
  demo.classList.toggle('is-active', active);
  startButton.setAttribute('aria-pressed', String(active));
  startButton.textContent = active ? 'Inspector active' : 'Try the inspector';
  state.lastChild.textContent = active ? ' INSPECTING' : ' READY';
  if (active && currentTarget) showTarget(currentTarget);
}

startButton?.addEventListener('click', () => {
  setActive(!active);
  if (active) demo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
});

for (const target of targets) {
  const reveal = () => {
    if (active && !pinnedTarget) showTarget(target);
  };
  target.addEventListener('pointerenter', reveal);
  target.addEventListener('focus', reveal);
  target.addEventListener('click', (event) => {
    if (!active) return;
    event.preventDefault();
    event.stopPropagation();
    pinnedTarget = pinnedTarget === target ? null : target;
    showTarget(pinnedTarget ?? target);
  });
}

stage?.addEventListener('click', () => {
  if (!active || !pinnedTarget) return;
  pinnedTarget = null;
  if (currentTarget) showTarget(currentTarget);
});

window.addEventListener('resize', () => {
  if (active && currentTarget) positionOutline(pinnedTarget ?? currentTarget);
});

copyButton?.addEventListener('click', async () => {
  if (!installCommand || !copyButton) return;
  await navigator.clipboard.writeText(installCommand.textContent ?? '');
  copyButton.textContent = 'COPIED';
  window.setTimeout(() => { copyButton.textContent = 'COPY'; }, 1400);
});

if (currentTarget) showTarget(currentTarget);
