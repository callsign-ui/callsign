import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, parse, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MANAGED_MARKER = '<!-- callsign-managed-skill:v1 -->';
const SOURCE_FILE = fileURLToPath(
	new URL('../skills/callsign/SKILL.md', import.meta.url),
);

async function exists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

export async function findProjectRoot(start) {
	let current = resolve(start);
	const filesystemRoot = parse(current).root;
	while (true) {
		if (await exists(join(current, '.git'))) return current;
		if (current === filesystemRoot) return resolve(start);
		current = dirname(current);
	}
}

export async function installCallsignSkill(start, options = {}) {
	const projectRoot = await findProjectRoot(start);
	const packageFile = join(projectRoot, 'package.json');
	if (!(await exists(packageFile))) {
		return { status: 'skipped', reason: 'no-package-root', projectRoot };
	}

	const packageData = JSON.parse(await readFile(packageFile, 'utf8'));
	if (packageData.name === '@callsign-ui/callsign') {
		return { status: 'skipped', reason: 'package-source', projectRoot };
	}

	const targetFile = join(projectRoot, '.agents', 'skills', 'callsign', 'SKILL.md');
	const source = await readFile(SOURCE_FILE, 'utf8');
	let existing = null;
	try {
		existing = await readFile(targetFile, 'utf8');
	} catch (error) {
		if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
			throw error;
		}
	}

	if (existing === source) return { status: 'current', targetFile };
	if (existing !== null && !existing.includes(MANAGED_MARKER) && !options.force) {
		return { status: 'conflict', targetFile };
	}

	await mkdir(dirname(targetFile), { recursive: true });
	await writeFile(targetFile, source);
	return { status: existing === null ? 'installed' : 'updated', targetFile };
}

async function run() {
	const start = process.env.INIT_CWD ?? process.cwd();
	const result = await installCallsignSkill(start, {
		force: process.argv.includes('--force'),
	});
	if (result.status === 'conflict') {
		process.stderr.write(
			`Callsign kept the existing unmanaged skill at ${result.targetFile}. `
			+ 'Run "npx callsign install-skill --force" to replace it.\n',
		);
		return;
	}
	if (result.status === 'installed' || result.status === 'updated') {
		process.stdout.write(`Callsign agent skill ${result.status}: ${result.targetFile}\n`);
	}
}

const invokedFile = process.argv[1]
	? pathToFileURL(resolve(process.argv[1])).href
	: null;
if (invokedFile === import.meta.url) {
	run().catch((error) => {
		const message = error instanceof Error ? error.message : 'Skill installation failed.';
		process.stderr.write(`Callsign could not install its agent skill: ${message}\n`);
		process.exitCode = 1;
	});
}
