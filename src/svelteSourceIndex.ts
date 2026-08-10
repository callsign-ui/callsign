import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parse, type AST } from 'svelte/compiler';
import type { SourceAnchor } from './contracts.js';
import {
	compileSourceAddressIndex,
	type UiSourceAddressIndex,
} from './sourceAddresses.js';

export interface BuildSvelteSourceAddressIndexOptions {
	readonly projectId: string;
	readonly projectRoot: string;
	readonly sourceRoot: string;
	readonly addressVersion: string;
	readonly addressSalt: string;
}

export interface SvelteSourceAddressIndexBuilder {
	build(changedFile?: string): Promise<UiSourceAddressIndex>;
}

interface SourceLocation {
	readonly line: number;
	readonly column: number;
}

function normalizePath(value: string): string {
	return value.replaceAll('\\', '/');
}

async function listSvelteFiles(directory: string): Promise<readonly string[]> {
	const entries = await readdir(directory, { withFileTypes: true });
	const files: string[] = [];
	for (const entry of entries) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) {
			files.push(...await listSvelteFiles(path));
		} else if (entry.isFile() && entry.name.endsWith('.svelte')) {
			files.push(path);
		}
	}
	return files.sort();
}

function lineStartsFor(source: string): readonly number[] {
	const starts = [0];
	for (let index = 0; index < source.length; index += 1) {
		if (source[index] === '\n') starts.push(index + 1);
	}
	return starts;
}

function locationFor(
	offset: number,
	lineStarts: readonly number[],
): SourceLocation {
	let low = 0;
	let high = lineStarts.length - 1;
	while (low < high) {
		const middle = Math.ceil((low + high) / 2);
		const start = lineStarts[middle];
		if (start !== undefined && start <= offset) low = middle;
		else high = middle - 1;
	}
	const lineStart = lineStarts[low] ?? 0;
	return {
		line: low + 1,
		column: offset - lineStart,
	};
}

function collectFragment(
	fragment: AST.Fragment,
	file: string,
	lineStarts: readonly number[],
	sources: SourceAnchor[],
): void {
	for (const node of fragment.nodes) {
		switch (node.type) {
			case 'RegularElement':
			case 'SvelteElement': {
				const location = locationFor(node.start, lineStarts);
				sources.push({
					projectRelativeFile: file,
					line: location.line,
					column: location.column,
					componentName: null,
					confidence: 'exact',
				});
				collectFragment(node.fragment, file, lineStarts, sources);
				break;
			}
			case 'Component':
			case 'TitleElement':
			case 'SlotElement':
			case 'SvelteBody':
			case 'SvelteBoundary':
			case 'SvelteComponent':
			case 'SvelteDocument':
			case 'SvelteFragment':
			case 'SvelteHead':
			case 'SvelteOptions':
			case 'SvelteSelf':
			case 'SvelteWindow':
				collectFragment(node.fragment, file, lineStarts, sources);
				break;
			case 'EachBlock':
				collectFragment(node.body, file, lineStarts, sources);
				if (node.fallback) collectFragment(node.fallback, file, lineStarts, sources);
				break;
			case 'IfBlock':
				collectFragment(node.consequent, file, lineStarts, sources);
				if (node.alternate) collectFragment(node.alternate, file, lineStarts, sources);
				break;
			case 'AwaitBlock':
				if (node.pending) collectFragment(node.pending, file, lineStarts, sources);
				if (node.then) collectFragment(node.then, file, lineStarts, sources);
				if (node.catch) collectFragment(node.catch, file, lineStarts, sources);
				break;
			case 'KeyBlock':
				collectFragment(node.fragment, file, lineStarts, sources);
				break;
			case 'SnippetBlock':
				collectFragment(node.body, file, lineStarts, sources);
				break;
		}
	}
}

export async function buildSvelteSourceAddressIndex(
	options: BuildSvelteSourceAddressIndexOptions,
): Promise<UiSourceAddressIndex> {
	return createSvelteSourceAddressIndexBuilder(options).build();
}

async function sourcesForFile(
	absoluteFile: string,
	options: BuildSvelteSourceAddressIndexOptions,
): Promise<readonly SourceAnchor[]> {
	const sources: SourceAnchor[] = [];
	const source = await readFile(absoluteFile, 'utf8');
	const parsed = parse(source, { filename: absoluteFile, modern: true });
	const file = normalizePath(relative(options.projectRoot, absoluteFile));
	collectFragment(parsed.fragment, file, lineStartsFor(source), sources);
	return sources;
}

export function createSvelteSourceAddressIndexBuilder(
	options: BuildSvelteSourceAddressIndexOptions,
): SvelteSourceAddressIndexBuilder {
	const sourcesByFile = new Map<string, readonly SourceAnchor[]>();
	let initialized = false;

	return {
		async build(changedFile?: string): Promise<UiSourceAddressIndex> {
			if (!initialized || !changedFile) {
				sourcesByFile.clear();
				for (const absoluteFile of await listSvelteFiles(options.sourceRoot)) {
					sourcesByFile.set(absoluteFile, await sourcesForFile(absoluteFile, options));
				}
				initialized = true;
			} else if (changedFile.endsWith('.svelte')) {
				sourcesByFile.set(changedFile, await sourcesForFile(changedFile, options));
			}
			return compileSourceAddressIndex({
				projectId: options.projectId,
				addressVersion: options.addressVersion,
				addressSalt: options.addressSalt,
				sources: Array.from(sourcesByFile.values()).flat(),
			});
		},
	};
}
