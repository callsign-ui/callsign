import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import react from '@vitejs/plugin-react';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
	build,
	createServer,
	type Plugin,
	type PluginOption,
	type ViteDevServer,
} from 'vite';
import { callsign as callsignReact } from '../src/reactVite.js';
import { callsign as callsignSvelte } from '../src/svelteVite.js';
import { callsign as callsignVue } from '../src/vueVite.js';
import { SOURCE_ADDRESS_WORDS } from '../src/addressVocabulary.js';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const executeFile = promisify(execFile);
const addressWords = new Set<string>(SOURCE_ADDRESS_WORDS);

function expectSpeakableAddress(address: string | null): asserts address is string {
	expect(address).toMatch(/^[a-z]+ [a-z]+ [a-z]+$/);
	for (const word of address?.split(' ') ?? []) expect(addressWords.has(word)).toBe(true);
}

interface FrameworkCase {
	readonly name: 'svelte' | 'react' | 'vue';
	readonly sourceFile: string;
	frameworkPlugin(): PluginOption;
	callsignPlugin(options: CallsignFixtureOptions): Plugin;
}

interface CallsignFixtureOptions {
	readonly projectId: string;
	readonly projectRoot: string;
	readonly sourceRoot: string;
	readonly addressVersion: string;
	readonly addressSalt: string;
	readonly sourceIndexFile: string;
	readonly runtimeFile: string;
	readonly runtimeSourceRoot?: string;
}

interface SourceIndexFile {
	readonly sourceByAddress: Readonly<Record<string, {
		readonly projectRelativeFile: string;
		readonly line: number;
		readonly column: number;
	}>>;
}

interface RuntimeFile {
	readonly targets: readonly {
		readonly targetId: string;
		readonly source: {
			readonly address: string | null;
			readonly projectRelativeFile: string;
			readonly line: number;
			readonly column: number;
		} | null;
	}[];
}

interface RunningExample {
	readonly child: ChildProcess;
	readonly output: string[];
}

const frameworks: readonly FrameworkCase[] = [
	{
		name: 'svelte',
		sourceFile: 'src/App.svelte',
		frameworkPlugin: svelte,
		callsignPlugin: callsignSvelte,
	},
	{
		name: 'react',
		sourceFile: 'src/App.tsx',
		frameworkPlugin: react,
		callsignPlugin: callsignReact,
	},
	{
		name: 'vue',
		sourceFile: 'src/App.vue',
		frameworkPlugin: vue,
		callsignPlugin: callsignVue,
	},
];

let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
	browser = await chromium.launch({ channel: 'chrome', headless: true });
});

afterAll(async () => {
	await browser.close();
});

function fixtureOptions(
	framework: FrameworkCase,
	temporaryRoot: string,
): CallsignFixtureOptions {
	const projectRoot = join(repositoryRoot, 'examples/frameworks', framework.name);
	return {
		projectId: `${framework.name}-e2e`,
		projectRoot,
		sourceRoot: join(projectRoot, 'src'),
		addressVersion: 'voice-v1',
		addressSalt: `${framework.name}-fixture-salt`,
		sourceIndexFile: join(temporaryRoot, 'source-index.json'),
		runtimeFile: join(temporaryRoot, 'runtime.json'),
		...(framework.name === 'svelte' ? { runtimeSourceRoot: repositoryRoot } : {}),
	};
}

function pluginsFor(
	framework: FrameworkCase,
	options: CallsignFixtureOptions,
): PluginOption[] {
	return [framework.callsignPlugin(options), framework.frameworkPlugin()];
}

async function readJson<T>(file: string): Promise<T> {
	return JSON.parse(await readFile(file, 'utf8')) as T;
}

async function bundledText(directory: string): Promise<string> {
	const entries = await readdir(directory, { withFileTypes: true });
	const chunks: string[] = [];
	for (const entry of entries) {
		const file = join(directory, entry.name);
		if (entry.isDirectory()) chunks.push(await bundledText(file));
		else chunks.push(await readFile(file, 'utf8'));
	}
	return chunks.join('\n');
}

async function closeServer(server: ViteDevServer | null): Promise<void> {
	if (!server) return;
	await Promise.race([
		server.close(),
		new Promise<void>((resolveTimeout) => setTimeout(resolveTimeout, 1_000)),
	]);
}

async function closePage(page: Page | null): Promise<void> {
	if (!page) return;
	await Promise.race([
		page.close(),
		new Promise<void>((resolveTimeout) => setTimeout(resolveTimeout, 1_000)),
	]);
}

async function within<T>(operation: Promise<T>, label: string): Promise<T> {
	return Promise.race([
		operation,
		new Promise<T>((_resolve, reject) => {
			setTimeout(() => reject(new Error(`${label} timed out`)), 5_000);
		}),
	]);
}

async function launchFrameworkExample(basePort: number): Promise<RunningExample> {
	const output: string[] = [];
	const child = spawn(process.execPath, ['examples/frameworks/server.mjs'], {
		cwd: repositoryRoot,
		env: {
			...process.env,
			CALLSIGN_EXAMPLE_BASE_PORT: String(basePort),
		},
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	child.stdout?.on('data', (chunk: Buffer) => output.push(chunk.toString('utf8')));
	child.stderr?.on('data', (chunk: Buffer) => output.push(chunk.toString('utf8')));
	await within(new Promise<void>((resolveReady, rejectReady) => {
		const inspect = (): void => {
			if (output.join('').includes(`http://127.0.0.1:${basePort}/`)) resolveReady();
		};
		child.stdout?.on('data', inspect);
		child.once('error', rejectReady);
		child.once('exit', (code) => {
			if (code !== null && code !== 0) {
				rejectReady(new Error(`Framework example exited (${code}): ${output.join('')}`));
			}
		});
	}), 'framework example launch');
	return { child, output };
}

async function stopFrameworkExample(example: RunningExample | null): Promise<void> {
	if (!example || example.child.exitCode !== null) return;
	example.child.kill('SIGTERM');
	await within(once(example.child, 'exit').then(() => undefined), 'framework example stop');
}

describe.each(frameworks)('$name Vite integration', (framework) => {
	it('resolves a hovered live element back to authored source end to end', async () => {
		const temporaryRoot = await mkdtemp(join(tmpdir(), `callsign-${framework.name}-e2e-`));
		const options = fixtureOptions(framework, temporaryRoot);
		let server: ViteDevServer | null = null;
		let page: Page | null = null;
		try {
			server = await within(createServer({
				root: options.projectRoot,
				plugins: pluginsFor(framework, options),
				server: { host: '127.0.0.1', port: 0 },
				logLevel: 'silent',
			}), `${framework.name} createServer`);
			await within(server.listen(), `${framework.name} server.listen`);
			const url = server.resolvedUrls?.local[0];
			expect(url).toBeTruthy();
			page = await within(
				browser.newPage({ viewport: { width: 1200, height: 800 } }),
				`${framework.name} browser.newPage`,
			);
			await page.goto(url ?? '', {
				waitUntil: 'domcontentloaded',
				timeout: 10_000,
			});
			if (framework.name !== 'svelte') {
				await expect.poll(async () => page?.getByTestId('review-card').first().getAttribute(
					'data-callsign-source',
				)).toBeTruthy();
			}
			await page.locator('html[data-callsign-ready="true"]').waitFor();
			await page.keyboard.press('Shift+I');
			const targets = page.getByTestId('review-card');
			await targets.first().hover({ position: { x: 8, y: 8 } });
			await expect.poll(async () => {
				const handle = page?.locator('.callsign-handle');
				if (!handle) return null;
				return await handle.count() ? handle.textContent() : null;
			}).toMatch(
				/^[a-z]+ [a-z]+ [a-z]+$/,
			);
			const address = await page.locator('.callsign-handle').textContent();
			expect(address).toBeTruthy();
			await expect.poll(async () => {
				try {
					return (await readJson<RuntimeFile>(options.runtimeFile)).targets.length;
				} catch {
					return 0;
				}
			}).toBeGreaterThan(0);
			await targets.nth(1).hover({ position: { x: 8, y: 8 } });

			await expect.poll(async () => {
				try {
					return (await readJson<RuntimeFile>(options.runtimeFile)).targets.length;
				} catch {
					return 0;
				}
			}).toBeGreaterThan(1);
			const runtime = await readJson<RuntimeFile>(options.runtimeFile);
			const matchingTargets = runtime.targets.filter(
				(target) => target.source?.address === address,
			);
			expect(new Set(matchingTargets.map((target) => target.targetId)).size).toBe(2);
			const liveSource = matchingTargets[0]?.source;
			expect(liveSource?.projectRelativeFile).toBe(framework.sourceFile);

			const index = await readJson<SourceIndexFile>(options.sourceIndexFile);
			expect(index.sourceByAddress[address ?? '']).toMatchObject({
				projectRelativeFile: framework.sourceFile,
				line: liveSource?.line,
				column: liveSource?.column,
			});

			await mkdir(join(temporaryRoot, '.callsign'), { recursive: true });
			await writeFile(join(temporaryRoot, '.callsign/config.json'), JSON.stringify({
				schemaVersion: 1,
				projectId: options.projectId,
				addressVersion: options.addressVersion,
				addressSalt: options.addressSalt,
				sourceIndexFile: options.sourceIndexFile,
				runtimeFile: options.runtimeFile,
			}));
			const resolution = await executeFile(process.execPath, [
				join(repositoryRoot, 'bin/callsign.mjs'),
				'resolve',
				address ?? '',
				'--json',
			], { cwd: temporaryRoot });
			const cliResult = JSON.parse(resolution.stdout) as {
				readonly status: string;
				readonly acknowledged: boolean;
				readonly source: {
					readonly source: { readonly projectRelativeFile: string };
				};
			};
			expect(cliResult).toMatchObject({
				status: 'resolved',
				acknowledged: true,
				source: {
					source: { projectRelativeFile: framework.sourceFile },
				},
			});

		} finally {
			await closePage(page);
			await closeServer(server);
			await rm(temporaryRoot, { recursive: true, force: true });
		}
	}, 30_000);

	it('emits no Callsign instrumentation in a production bundle', async () => {
		const temporaryRoot = await mkdtemp(join(tmpdir(), `callsign-${framework.name}-prod-`));
		const options = fixtureOptions(framework, temporaryRoot);
		const outDir = join(temporaryRoot, 'dist');
		const previousNodeEnvironment = process.env['NODE_ENV'];
		try {
			process.env['NODE_ENV'] = 'production';
			await build({
				root: options.projectRoot,
				plugins: pluginsFor(framework, options),
				build: { outDir, emptyOutDir: true },
				logLevel: 'silent',
			});
			const output = await bundledText(outDir);
			expect(output.includes('data-callsign-source')).toBe(false);
			expect(output.includes('callsign-overlay')).toBe(false);
			expect(output.includes('/__callsign/')).toBe(false);
		} finally {
			if (previousNodeEnvironment === undefined) delete process.env['NODE_ENV'];
			else process.env['NODE_ENV'] = previousNodeEnvironment;
			await rm(temporaryRoot, { recursive: true, force: true });
		}
	}, 30_000);
});

describe('public framework switcher', () => {
	it('shows framework-specific source results for the same interface', async () => {
		const siteRoot = join(repositoryRoot, 'site');
		let server: ViteDevServer | null = null;
		let page: Page | null = null;
		try {
			server = await createServer({
				root: siteRoot,
				server: { host: '127.0.0.1', port: 0 },
				logLevel: 'silent',
			});
			await server.listen();
			page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
			page.setDefaultTimeout(5_000);
			await page.goto(server.resolvedUrls?.local[0] ?? '');

			await page.getByRole('tab', { name: /React/ }).click();
			const reactAddress = await page.locator('#resolved-address').textContent();
			expectSpeakableAddress(reactAddress);
			await expect.poll(() => page?.locator('#resolved-source').textContent()).toBe(
				'src/react/ReviewTitle.tsx:14:3',
			);
			await page.getByRole('button', { name: 'Try the inspector' }).click();
			await page.locator('.sample-topline strong').hover();
			await expect.poll(() => page?.locator('#resolved-source').textContent()).toBe(
				'src/react/ReviewTitle.tsx:14:3',
			);
			await page.locator('.sample-icon').hover();
			const menuAddress = await page.locator('#resolved-address').textContent();
			expectSpeakableAddress(menuAddress);
			expect(menuAddress).not.toMatch(/\b(header|menu|role)\b/);
			await page.locator('.sample-topline strong').hover();

			await page.getByRole('tab', { name: /Vue/ }).click();
			const vueAddress = await page.locator('#resolved-address').textContent();
			expectSpeakableAddress(vueAddress);
			await expect.poll(() => page?.locator('#resolved-source').textContent()).toBe(
				'src/vue/ReviewTitle.vue:14:3',
			);
			await page.getByRole('tab', { name: /Svelte/ }).click();
			const svelteAddress = await page.locator('#resolved-address').textContent();
			expectSpeakableAddress(svelteAddress);
			await expect.poll(() => page?.locator('#resolved-source').textContent()).toBe(
				'src/svelte/ReviewTitle.svelte:14:3',
			);
			expect(new Set([reactAddress, vueAddress, svelteAddress]).size).toBe(3);
		} finally {
			await closePage(page);
			await closeServer(server);
		}
	}, 30_000);

	it('runs the exact concurrent launcher without stale optimized dependencies', async () => {
		const basePort = 44_000 + Math.floor(Math.random() * 10_000);
		let example: RunningExample | null = null;
		let page: Page | null = null;
		const failedResponses: string[] = [];
		try {
			example = await launchFrameworkExample(basePort);
			page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
			page.setDefaultTimeout(10_000);
			page.on('response', (response) => {
				if (response.status() >= 400) {
					failedResponses.push(`${response.status()} ${response.url()}`);
				}
			});
			await page.goto(`http://127.0.0.1:${basePort}/`);
			const preview = page.frameLocator('#framework-preview');

			await preview.getByText('SVELTE · COMPONENT').waitFor();
			await preview.locator('html[data-callsign-ready="true"]').waitFor();
			await page.getByRole('tab', { name: /React/ }).click();
			await preview.getByText('REACT · TSX').waitFor();
			await preview.locator('html[data-callsign-ready="true"]').waitFor();
			await page.getByRole('tab', { name: /Vue/ }).click();
			await preview.getByText('VUE · SFC').waitFor();
			await preview.locator('html[data-callsign-ready="true"]').waitFor();

			expect(failedResponses).toEqual([]);
		} finally {
			await closePage(page);
			await stopFrameworkExample(example);
		}
	}, 30_000);

	it('routes the runnable example shell across all three real app ports', async () => {
		const exampleRoot = join(repositoryRoot, 'examples/frameworks');
		let server: ViteDevServer | null = null;
		let page: Page | null = null;
		try {
			server = await createServer({
				root: exampleRoot,
				server: { host: '127.0.0.1', port: 0 },
				logLevel: 'silent',
			});
			await server.listen();
			page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
			await page.route(/http:\/\/127\.0\.0\.1:430[1-3]\//, (route) => route.fulfill({
				contentType: 'text/html',
				body: '<!doctype html><title>Framework fixture</title>',
			}));
			await page.goto(server.resolvedUrls?.local[0] ?? '');

			await page.getByRole('tab', { name: /React/ }).click();
			expect(await page.locator('#framework-preview').getAttribute('src')).toBe(
				'http://127.0.0.1:4302/',
			);
			await page.getByRole('tab', { name: /Vue/ }).click();
			expect(await page.locator('#framework-preview').getAttribute('src')).toBe(
				'http://127.0.0.1:4303/',
			);
			await page.getByRole('tab', { name: /Svelte/ }).click();
			expect(await page.locator('#framework-preview').getAttribute('src')).toBe(
				'http://127.0.0.1:4301/',
			);
		} finally {
			await closePage(page);
			await closeServer(server);
		}
	}, 30_000);
});
