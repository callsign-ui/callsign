const preview = document.querySelector('#framework-preview');
const adapter = document.querySelector('#active-adapter');
const tabs = [...document.querySelectorAll('[data-framework]')];

const ports = typeof __CALLSIGN_FRAMEWORK_PORTS__ === 'undefined'
  ? { svelte: 4301, react: 4302, vue: 4303 }
  : __CALLSIGN_FRAMEWORK_PORTS__;

const examples = {
  svelte: { port: ports.svelte, extension: '.svelte' },
  react: { port: ports.react, extension: '.tsx' },
  vue: { port: ports.vue, extension: '.vue' },
};

function selectFramework(framework) {
  const example = examples[framework];
  if (!example || !preview || !adapter) return;
  for (const tab of tabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.framework === framework));
  }
  preview.src = `http://127.0.0.1:${example.port}/`;
  preview.title = `${framework[0].toUpperCase()}${framework.slice(1)} Callsign example`;
  adapter.textContent = `@callsign-ui/callsign/${framework} · ${example.extension}`;
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectFramework(tab.dataset.framework));
}

selectFramework('svelte');
