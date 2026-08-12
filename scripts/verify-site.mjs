import { access, readFile } from 'node:fs/promises';

const requiredFiles = [
	'site/index.html',
	'site/styles.css',
	'site/app.js',
	'site/callsign-mark.svg',
	'site/core/addressVocabulary.js',
	'site/core/addressVocabulary.js.map',
	'site/core/sourceAddresses.js',
	'site/core/sourceAddresses.js.map',
];

await Promise.all(requiredFiles.map((file) => access(file)));

const [
	html,
	css,
	script,
	logo,
	siteVocabulary,
	siteVocabularyMap,
	siteAddresses,
	siteAddressesMap,
] = await Promise.all(
	requiredFiles.map((file) => readFile(file, 'utf8')),
);
const [builtVocabulary, builtVocabularyMap, builtAddresses, builtAddressesMap] = await Promise.all([
	readFile('dist/addressVocabulary.js', 'utf8'),
	readFile('dist/addressVocabulary.js.map', 'utf8'),
	readFile('dist/sourceAddresses.js', 'utf8'),
	readFile('dist/sourceAddresses.js.map', 'utf8'),
]);

const requirements = [
	[html.includes('Everything in your interface gets a name.'), 'hero promise'],
	[(html.match(/data-demo-target/g) ?? []).length >= 20, 'representative interactive target depth'],
	[(html.match(/data-framework-tab/g) ?? []).length === 3, 'three-framework switcher'],
	[html.toLowerCase().includes('apache 2.0'), 'license disclosure'],
	[css.includes('@media (max-width: 720px)'), 'mobile layout'],
	[css.includes('prefers-reduced-motion'), 'reduced-motion behavior'],
	[script.includes("querySelectorAll('[data-demo-target]')"), 'demo behavior'],
	[script.includes('const siteTargets = ['), 'page-wide source model'],
	[script.includes("from './core/sourceAddresses.js'"), 'real address compiler'],
	[!html.includes('data-address='), 'no hand-authored semantic addresses'],
	[!script.includes('dataset.address'), 'no semantic address fallback'],
	[siteVocabulary === builtVocabulary, 'current address vocabulary'],
	[siteVocabularyMap === builtVocabularyMap, 'current address vocabulary source map'],
	[siteAddresses === builtAddresses, 'current source address compiler'],
	[siteAddressesMap === builtAddressesMap, 'current source address compiler source map'],
	[script.includes("classList.toggle('is-inspecting'"), 'page-wide activation state'],
	[script.includes('function selectFramework(framework)'), 'framework source switching'],
	[logo.includes('<svg'), 'vector logo'],
];

for (const [present, name] of requirements) {
	if (!present) throw new Error(`Public site is missing ${name}.`);
}

console.log('Callsign public site contract passed.');
