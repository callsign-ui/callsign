import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	buildVueSourceAddressIndex,
	instrumentVueSource,
} from '../src/vueSourceAdapter.js';

describe('Vue source adapter', () => {
	it('indexes native template elements and ignores component boundaries', async () => {
		const projectRoot = await mkdtemp(join(tmpdir(), 'callsign-vue-index-'));
		const sourceRoot = join(projectRoot, 'src');
		try {
			await mkdir(sourceRoot, { recursive: true });
			await writeFile(join(sourceRoot, 'App.vue'), [
				'<template>',
				'  <main>',
				'    <Panel>',
				'      <button>Run</button>',
				'    </Panel>',
				'  </main>',
				'</template>',
			].join('\n'));

			const index = await buildVueSourceAddressIndex({
				projectId: 'vue-fixture',
				projectRoot,
				sourceRoot,
				addressVersion: 'voice-v1',
				addressSalt: 'fixture-salt',
			});

			expect(Object.keys(index.addressBySourceKey)).toEqual([
				'src/App.vue:2:2',
				'src/App.vue:4:6',
			]);
		} finally {
			await rm(projectRoot, { recursive: true, force: true });
		}
	});

	it('injects exact dev provenance without changing SFC line positions', () => {
		const file = '/repo/src/App.vue';
		const source = [
			'<template>',
			'  <button disabled>Run</button>',
			'</template>',
		].join('\n');
		const instrumented = instrumentVueSource(source, file, '/repo');

		expect(instrumented).toContain(
			'<button data-callsign-source="src/App.vue:2:2" disabled>',
		);
		expect(instrumented?.split('\n')).toHaveLength(source.split('\n').length);
	});

	it('fails closed when application source uses the reserved attribute', () => {
		expect(() => instrumentVueSource(
			'<template><main data-callsign-source="custom" /></template>',
			'/repo/src/App.vue',
			'/repo',
		)).toThrow('data-callsign-source is reserved');
	});
});
