import { compileSourceAddressIndex, sourceKeyFor } from './core/sourceAddresses.js';

const demo = document.querySelector('#demo');
const startButton = document.querySelector('#start-demo');
const state = document.querySelector('#demo-state');
const outline = document.querySelector('#inspect-outline');
const label = document.querySelector('#inspect-label');
const resolvedAddress = document.querySelector('#resolved-address');
const resolvedSource = document.querySelector('#resolved-source');
const copyButton = document.querySelector('#copy-install');
const installCommand = document.querySelector('#install-command');
const frameworkTabs = [...document.querySelectorAll('[data-framework-tab]')];
const frameworkFilenames = [...document.querySelectorAll('[data-framework-filename]')];
const frameworkDefaultTarget = document.querySelector('.sample-topline strong');

const frameworkSources = {
  svelte: { directory: 'svelte', extension: 'svelte', salt: 'callsign-public-svelte-v1' },
  react: { directory: 'react', extension: 'tsx', salt: 'callsign-public-react-v1' },
  vue: { directory: 'vue', extension: 'vue', salt: 'callsign-public-vue-v1' },
};

const siteTargets = [
  ['.site-header', '14:3'],
  ['.site-header .brand', '15:5'],
  ['.header-meta', '19:5'],
  ['.header-link', '23:5'],
  ['.hero-copy', '29:7'],
  ['.eyebrow', '30:9'],
  ['#hero-title', '31:9'],
  ['.hero-summary', '32:9'],
  ['.hero-actions', '33:9'],
  ['#start-demo', '34:11'],
  ['.hero-actions .button-secondary', '35:11'],
  ['.hero-note', '37:9'],
  ['.demo-header', '41:9'],
  ['.demo-index', '44:15'],
  ['.demo-header > div > span:last-child', '45:15'],
  ['.demo-state', '47:13'],
  ['#demo-stage', '50:11'],
  ['.resolver', '96:11'],
  ['.resolver-command', '97:13'],
  ['.resolver-result', '98:13'],
  ['.demo-disclosure', '100:11'],
  ['.method', '105:7'],
  ['.section-heading', '106:9'],
  ['.method .section-index', '107:11'],
  ['#method-title', '108:11'],
  ['.method-list', '110:9'],
  ['.method-list li:nth-child(1)', '111:11'],
  ['.method-list li:nth-child(1) strong', '111:36'],
  ['.method-list li:nth-child(1) p', '111:57'],
  ['.method-list li:nth-child(2)', '112:11'],
  ['.method-list li:nth-child(2) strong', '112:36'],
  ['.method-list li:nth-child(2) p', '112:55'],
  ['.method-list li:nth-child(3)', '113:11'],
  ['.method-list li:nth-child(3) strong', '113:36'],
  ['.method-list li:nth-child(3) p', '113:59'],
  ['.install', '117:7'],
  ['.install-copy', '118:9'],
  ['.install .section-index', '119:11'],
  ['#install-title', '120:11'],
  ['.install-copy > p', '121:11'],
  ['.text-link', '122:11'],
  ['.code-panel', '124:9'],
  ['.code-panel-header', '125:11'],
  ['#copy-install', '125:67'],
  ['.code-panel pre:nth-of-type(1)', '126:11'],
  ['.code-panel pre:nth-of-type(2)', '128:11'],
  ['.truth-strip', '138:7'],
  ['.truth-strip div:nth-child(1)', '139:9'],
  ['.truth-strip div:nth-child(2)', '140:9'],
  ['.truth-strip div:nth-child(3)', '141:9'],
  ['footer', '146:5'],
  ['footer .brand', '147:7'],
  ['footer p', '148:7'],
  ['footer > a:last-child', '149:7'],
];

for (const [selector, line] of siteTargets) {
  const target = document.querySelector(selector);
  if (!target || target.hasAttribute('data-demo-target')) continue;
  target.setAttribute('data-demo-target', '');
  target.dataset.source = 'site/index.html';
  target.dataset.line = line;
}

const targets = [...document.querySelectorAll('[data-demo-target]')];
outline && document.body.append(outline);

let active = false;
let pinnedTarget = null;
let currentTarget = null;
let activeFramework = 'svelte';

function frameworkSource(source, framework) {
  const option = frameworkSources[framework];
  if (!option || !source.startsWith('src/lib/')) return source;
  const filename = source.split('/').at(-1)?.replace(/\.[^.]+$/, '');
  return filename ? `src/${option.directory}/${filename}.${option.extension}` : source;
}

function sourceAnchor(target, framework) {
  const projectRelativeFile = frameworkSource(
    target.dataset.source ?? 'source unavailable',
    framework,
  );
  const [line = '0', column = '0'] = (target.dataset.line ?? '0:0').split(':');
  return {
    projectRelativeFile,
    line: Number.parseInt(line, 10),
    column: Number.parseInt(column, 10),
  };
}

function compileTargets(selectedTargets, projectId, addressSalt, framework) {
  return compileSourceAddressIndex({
    projectId,
    addressVersion: 'voice-v1',
    addressSalt,
    sources: selectedTargets.map((target) => sourceAnchor(target, framework)),
  });
}

const siteOnlyTargets = targets.filter(
  (target) => !(target.dataset.source ?? '').startsWith('src/lib/'),
);
const frameworkOnlyTargets = targets.filter(
  (target) => (target.dataset.source ?? '').startsWith('src/lib/'),
);
const siteAddressIndex = compileTargets(
  siteOnlyTargets,
  'callsign-public-site',
  'callsign-public-site-v1',
  'svelte',
);
const frameworkAddressIndexes = Object.fromEntries(
  Object.entries(frameworkSources).map(([framework, option]) => [
    framework,
    compileTargets(
      frameworkOnlyTargets,
      `callsign-public-${framework}`,
      option.salt,
      framework,
    ),
  ]),
);

function targetAddress(target, framework) {
  const usesFrameworkSource = (target.dataset.source ?? '').startsWith('src/lib/');
  const index = usesFrameworkSource ? frameworkAddressIndexes[framework] : siteAddressIndex;
  if (!index) return 'unknown callsign';
  return index.addressBySourceKey[sourceKeyFor(sourceAnchor(target, framework))]
    ?? 'unknown callsign';
}

function selectFramework(framework) {
  const option = frameworkSources[framework];
  if (!option) return;
  activeFramework = framework;
  for (const tab of frameworkTabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.frameworkTab === framework));
  }
  for (const filename of frameworkFilenames) {
    filename.textContent = `${filename.dataset.frameworkFilename}.${option.extension}`;
  }
  showTarget(currentTarget ?? frameworkDefaultTarget);
}

function targetDetails(target) {
  return {
    address: targetAddress(target, activeFramework),
    source: frameworkSource(target.dataset.source ?? 'source unavailable', activeFramework),
    line: target.dataset.line ?? '0:0',
  };
}

function positionOutline(target) {
  if (!outline || !label) return;
  const targetRect = target.getBoundingClientRect();
  const left = Math.max(4, targetRect.left - 3);
  const top = Math.max(4, targetRect.top - 3);
  outline.style.left = `${left}px`;
  outline.style.top = `${top}px`;
  outline.style.width = `${Math.min(targetRect.width + 6, innerWidth - left - 4)}px`;
  outline.style.height = `${targetRect.height + 6}px`;
  outline.classList.toggle('label-below', targetRect.top < label.offsetHeight + 18);
  outline.classList.toggle('label-align-right', left + label.offsetWidth > innerWidth - 4);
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
  document.body.classList.toggle('is-inspecting', active);
  startButton.setAttribute('aria-pressed', String(active));
  startButton.textContent = active ? 'Inspector active' : 'Try the inspector';
  state.lastChild.textContent = active ? ' INSPECTING' : ' READY';
  if (active && currentTarget) showTarget(currentTarget);
}

startButton?.addEventListener('click', () => {
  setActive(!active);
});

for (const tab of frameworkTabs) {
  tab.addEventListener('click', () => selectFramework(tab.dataset.frameworkTab));
}

for (const target of targets) {
  const reveal = () => {
    if (active && !pinnedTarget) showTarget(target);
  };
  target.addEventListener('pointerenter', reveal);
  target.addEventListener('focus', reveal);
  target.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('#start-demo')) return;
    if (!active) return;
    event.preventDefault();
    event.stopPropagation();
    pinnedTarget = pinnedTarget === target ? null : target;
    showTarget(pinnedTarget ?? target);
  });
}

document.addEventListener('click', (event) => {
  if (!active || !pinnedTarget) return;
  if (event.target instanceof Element && event.target.closest('[data-demo-target]')) return;
  pinnedTarget = null;
  if (currentTarget) showTarget(currentTarget);
});

function refreshGeometry() {
  if (active && currentTarget) positionOutline(pinnedTarget ?? currentTarget);
}

window.addEventListener('resize', refreshGeometry);
window.addEventListener('scroll', refreshGeometry, { passive: true });

document.addEventListener('keydown', (event) => {
  const editable = event.target instanceof Element
    && Boolean(event.target.closest('input, textarea, select, [contenteditable="true"]'));
  if (!editable && event.key.toLowerCase() === 'i' && event.shiftKey
    && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat) {
    setActive(!active);
    event.preventDefault();
    return;
  }
  if (active && event.key === 'Escape') {
    setActive(false);
    event.preventDefault();
  }
});

copyButton?.addEventListener('click', async () => {
  if (!installCommand || !copyButton) return;
  await navigator.clipboard.writeText(installCommand.textContent ?? '');
  copyButton.textContent = 'COPIED';
  window.setTimeout(() => { copyButton.textContent = 'COPY'; }, 1400);
});

selectFramework(activeFramework);
