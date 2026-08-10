import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	buildSvelteSourceAddressIndex,
	createSvelteSourceAddressIndexBuilder,
} from '../src/svelteSourceIndex.js';

describe('Svelte source address index', () => {
	it('enumerates authored DOM elements before runtime with exact compiler coordinates', async () => {
		const projectRoot = await mkdtemp(join(tmpdir(), 'callsign-svelte-index-'));
		const sourceRoot = join(projectRoot, 'apps', 'studio', 'src');
		try {
			await mkdir(sourceRoot, { recursive: true });
			await writeFile(join(sourceRoot, 'Example.svelte'), [
				'<script>let visible = true;</script>',
				'<main>',
				'\t{#if visible}',
				'\t\t<button>Run</button>',
				'\t{/if}',
				'\t<svelte:element this="section">Dynamic</svelte:element>',
				'</main>',
			].join('\n'));

			const index = await buildSvelteSourceAddressIndex({
				projectId: 'fixture',
				projectRoot,
				sourceRoot,
				addressVersion: 'voice-v1',
				addressSalt: 'fixture-salt',
			});

			expect(Object.keys(index.addressBySourceKey)).toEqual([
				'apps/studio/src/Example.svelte:2:0',
				'apps/studio/src/Example.svelte:4:2',
				'apps/studio/src/Example.svelte:6:1',
			]);
			expect(Object.keys(index.sourceByAddress)).toHaveLength(3);
		} finally {
			await rm(projectRoot, { recursive: true, force: true });
		}
	});

	it('re-indexes one changed Svelte file without changing unrelated addresses', async () => {
		const projectRoot = await mkdtemp(join(tmpdir(), 'callsign-svelte-update-'));
		const sourceRoot = join(projectRoot, 'src');
		const firstFile = join(sourceRoot, 'First.svelte');
		const secondFile = join(sourceRoot, 'Second.svelte');
		try {
			await mkdir(sourceRoot, { recursive: true });
			await writeFile(firstFile, '<button>First</button>');
			await writeFile(secondFile, '<button>Second</button>');
			const builder = createSvelteSourceAddressIndexBuilder({
				projectId: 'fixture',
				projectRoot,
				sourceRoot,
				addressVersion: 'voice-v1',
				addressSalt: 'fixture-salt',
			});
			const initial = await builder.build();
			const unchangedAddress = initial.addressBySourceKey['src/Second.svelte:1:0'];

			await writeFile(firstFile, '<section>First</section>\n<button>Added</button>');
			const updated = await builder.build(firstFile);

			expect(updated.addressBySourceKey['src/Second.svelte:1:0']).toBe(unchangedAddress);
			expect(updated.addressBySourceKey['src/First.svelte:2:0']).toBeTruthy();
			expect(Object.keys(updated.addressBySourceKey)).toHaveLength(3);
		} finally {
			await rm(projectRoot, { recursive: true, force: true });
		}
	});

});
