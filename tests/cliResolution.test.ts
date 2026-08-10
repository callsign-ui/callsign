import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const cliFile = resolve('bin/callsign.mjs');

describe('callsign CLI source resolution', () => {
	it('reports ambiguous and absent references and resolves without a browser', async () => {
		const project = await mkdtemp(join(tmpdir(), 'callsign-cli-'));
		const runtimeDirectory = join(project, '.callsign', 'runtime');
		try {
			await mkdir(runtimeDirectory, { recursive: true });
			await writeFile(join(project, '.callsign', 'config.json'), JSON.stringify({
				schemaVersion: 1,
				projectId: 'fixture',
				sourceIndexFile: '.callsign/source-index.json',
				runtimeFile: '.callsign/runtime/active.json',
			}));
			await writeFile(join(project, '.callsign', 'source-index.json'), JSON.stringify({
				schemaVersion: 1,
				addressVersion: 'voice-v1',
				sourceByAddress: {
					'amber otter window': sourceRecord('src/One.svelte'),
					'amber otter bridge': sourceRecord('src/Two.svelte'),
					'plum zebra castle': sourceRecord('src/Three.svelte'),
				},
			}));
			await writeFile(join(runtimeDirectory, 'active.json'), JSON.stringify({
				schemaVersion: 2,
				targets: [
					{
						targetId: 'three',
						source: { address: 'plum zebra castle' },
					},
				],
				recentTargetIds: ['three'],
				bridge: {
					origin: 'http://127.0.0.1:1',
					acknowledgeEndpoint: '/acknowledge',
					sessionToken: 'fixture-token',
				},
			}));

			const ambiguous = runCli(project, 'resolve', 'amber', 'otter', 'mirror');
			expect(ambiguous.status).toBe(2);
			expect(ambiguous.stdout).toContain('"status": "ambiguous"');
			expect(ambiguous.stdout).toContain('amber otter window');
			expect(ambiguous.stdout).toContain('amber otter bridge');

			const absent = runCli(project, 'resolve', 'silver', 'falcon', 'tower');
			expect(absent.status).toBe(2);
			expect(absent.stdout).toContain('"status": "not-found"');

			const resolved = runCli(project, 'resolve', 'plum', 'zebra', 'castle');
			expect(resolved.status).toBe(0);
			expect(resolved.stdout).toContain('"status": "resolved"');
			expect(resolved.stdout).toContain('src/Three.svelte');
			expect(resolved.stdout).toContain('"acknowledged": false');

			await rm(join(runtimeDirectory, 'active.json'));
			const offline = runCli(project, 'resolve', 'plum', 'zebra', 'castle');
			expect(offline.status).toBe(0);
			expect(offline.stdout).toContain('src/Three.svelte');
			expect(offline.stdout).toContain('"liveTargets": []');
		} finally {
			await rm(project, { recursive: true, force: true });
		}
	});
});

function sourceRecord(projectRelativeFile: string) {
	return {
		projectRelativeFile,
		line: 1,
		column: 0,
		componentName: null,
		confidence: 'exact',
	};
}

function runCli(project: string, ...args: readonly string[]) {
	return spawnSync(process.execPath, [cliFile, ...args], {
		cwd: project,
		encoding: 'utf8',
	});
}
