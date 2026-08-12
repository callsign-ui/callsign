import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const outputDirectory = resolve('site/core');
await mkdir(outputDirectory, { recursive: true });

await Promise.all([
	copyFile('dist/addressVocabulary.js', resolve(outputDirectory, 'addressVocabulary.js')),
	copyFile('dist/sourceAddresses.js', resolve(outputDirectory, 'sourceAddresses.js')),
]);

process.stdout.write('Callsign public site core synchronized.\n');
