import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const executeFile = promisify(execFile);
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const serverSafeExports = [
	'@callsign-ui/callsign',
	'@callsign-ui/callsign/svelte/vite',
	'@callsign-ui/callsign/react/vite',
	'@callsign-ui/callsign/vue/vite',
];
await Promise.all(serverSafeExports.map((entry) => import(entry)));

const result = await executeFile(npm, [
	'pack',
	'--dry-run',
	'--json',
	'--ignore-scripts',
]);
const [pack] = JSON.parse(result.stdout);
const paths = pack.files.map((file) => file.path);
const requiredExamples = [
	'examples/frameworks/svelte/src/App.svelte',
	'examples/frameworks/react/src/App.tsx',
	'examples/frameworks/vue/src/App.vue',
];
for (const file of requiredExamples) {
	if (!paths.includes(file)) throw new Error(`Package is missing ${file}.`);
}
const generated = paths.filter((file) => (
	file.includes('/runtime/')
	|| file.endsWith('source-index.json')
	|| file.includes('/vite-cache/')
));
if (generated.length > 0) {
	throw new Error(`Package contains generated framework state: ${generated.join(', ')}`);
}

process.stdout.write('Callsign package contents passed.\n');
