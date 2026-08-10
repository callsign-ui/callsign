import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const installerFile = resolve('scripts/install-skill.mjs');
const cliFile = resolve('bin/callsign.mjs');

describe('Callsign agent skill installation', () => {
	it('installs the packaged skill at the repository root and remains idempotent', async () => {
		const project = await createProject();
		try {
			const nestedDirectory = join(project, 'apps', 'web');
			await mkdir(nestedDirectory, { recursive: true });

			const first = runInstaller(nestedDirectory);
			expect(first.status).toBe(0);
			expect(first.stdout).toContain('agent skill installed');

			const targetFile = join(project, '.agents', 'skills', 'callsign', 'SKILL.md');
			const installed = await readFile(targetFile, 'utf8');
			expect(installed).toContain('name: callsign');
			expect(installed).toContain('npx callsign resolve');

			const second = runInstaller(nestedDirectory);
			expect(second.status).toBe(0);
			expect(second.stdout).toBe('');
		} finally {
			await rm(project, { recursive: true, force: true });
		}
	});

	it('preserves an unmanaged skill unless replacement is explicit', async () => {
		const project = await createProject();
		const targetFile = join(project, '.agents', 'skills', 'callsign', 'SKILL.md');
		try {
			await mkdir(join(project, '.agents', 'skills', 'callsign'), { recursive: true });
			await writeFile(targetFile, 'local instructions\n');

			const automatic = runInstaller(project);
			expect(automatic.status).toBe(0);
			expect(automatic.stderr).toContain('kept the existing unmanaged skill');
			expect(await readFile(targetFile, 'utf8')).toBe('local instructions\n');

			const forced = spawnSync(process.execPath, [cliFile, 'install-skill', '--force'], {
				cwd: project,
				encoding: 'utf8',
			});
			expect(forced.status).toBe(0);
			expect(forced.stdout).toContain('"status": "updated"');
			expect(await readFile(targetFile, 'utf8')).toContain('name: callsign');
		} finally {
			await rm(project, { recursive: true, force: true });
		}
	});
});

async function createProject() {
	const project = await mkdtemp(join(tmpdir(), 'callsign-skill-'));
	await mkdir(join(project, '.git'));
	await writeFile(join(project, 'package.json'), JSON.stringify({
		name: 'callsign-consumer',
		private: true,
	}));
	return project;
}

function runInstaller(initCwd: string) {
	return spawnSync(process.execPath, [installerFile], {
		cwd: resolve('.'),
		env: { ...process.env, INIT_CWD: initCwd },
		encoding: 'utf8',
	});
}
