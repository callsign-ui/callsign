import { compile } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';
import { normalizeSvelteSourceFile } from '../src/svelteSourceProvenance.js';

describe('Svelte source provenance adapter boundary', () => {
	it('keeps Svelte location instrumentation development-only', () => {
		const source = '<button>Inspect</button>';
		const development = compile(source, {
			filename: '/repo/src/InspectButton.svelte',
			generate: 'client',
			dev: true,
		}).js.code;
		const production = compile(source, {
			filename: '/repo/src/InspectButton.svelte',
			generate: 'client',
			dev: false,
		}).js.code;

		expect(development).toContain('add_locations');
		expect(production).not.toContain('add_locations');
	});

	it('normalizes only files contained by the configured project root', () => {
		expect(
			normalizeSvelteSourceFile(
				'/repo/apps/studio/src/routes/+page.svelte',
				'/repo',
			),
		).toBe('apps/studio/src/routes/+page.svelte');
		expect(
			normalizeSvelteSourceFile(
				'src\\routes\\+page.svelte',
				'C:\\repo',
				'C:\\repo\\apps\\studio',
			),
		).toBe('apps/studio/src/routes/+page.svelte');
		expect(
			normalizeSvelteSourceFile('src/routes/+page.svelte', '/repo', '/outside'),
		).toBeNull();
		expect(normalizeSvelteSourceFile('/outside/Other.svelte', '/repo')).toBeNull();
	});
});
