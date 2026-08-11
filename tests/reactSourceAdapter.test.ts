import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	buildReactSourceAddressIndex,
	instrumentReactSource,
} from '../src/reactSourceAdapter.js';

describe('React source adapter', () => {
	it('indexes intrinsic JSX elements and ignores component boundaries', async () => {
		const projectRoot = await mkdtemp(join(tmpdir(), 'callsign-react-index-'));
		const sourceRoot = join(projectRoot, 'src');
		try {
			await mkdir(sourceRoot, { recursive: true });
			await writeFile(join(sourceRoot, 'App.tsx'), [
				'const Panel = () => <aside>Panel</aside>;',
				'export function App() {',
				'  return <main>',
				'    <Panel />',
				'    <button>Run</button>',
				'  </main>;',
				'}',
			].join('\n'));

			const index = await buildReactSourceAddressIndex({
				projectId: 'react-fixture',
				projectRoot,
				sourceRoot,
				addressVersion: 'voice-v1',
				addressSalt: 'fixture-salt',
			});

			expect(Object.keys(index.addressBySourceKey)).toEqual([
				'src/App.tsx:1:20',
				'src/App.tsx:3:9',
				'src/App.tsx:5:4',
			]);
		} finally {
			await rm(projectRoot, { recursive: true, force: true });
		}
	});

	it('injects exact dev provenance without changing source line positions', () => {
		const file = '/repo/src/App.tsx';
		const source = 'export const App = () => (\n  <button disabled>Run</button>\n);';
		const instrumented = instrumentReactSource(source, file, '/repo');

		expect(instrumented).toContain(
			'<button data-callsign-source="src/App.tsx:2:2" disabled>',
		);
		expect(instrumented?.split('\n')).toHaveLength(source.split('\n').length);
	});

	it('fails closed when application source uses the reserved attribute', () => {
		expect(() => instrumentReactSource(
			'const app = <main data-callsign-source="custom" />;',
			'/repo/src/App.jsx',
			'/repo',
		)).toThrow('data-callsign-source is reserved');
	});
});
