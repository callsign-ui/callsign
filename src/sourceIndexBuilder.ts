import { readdir, readFile } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import type { SourceAnchor } from './contracts.js';
import {
	compileSourceAddressIndex,
	type UiSourceAddressIndex,
} from './sourceAddresses.js';

export interface BuildFrameworkSourceAddressIndexOptions {
	readonly projectId: string;
	readonly projectRoot: string;
	readonly sourceRoot: string;
	readonly addressVersion: string;
	readonly addressSalt: string;
}

export interface FrameworkSourceAddressIndexBuilder {
	build(changedFile?: string): Promise<UiSourceAddressIndex>;
}

export interface FrameworkSourceFileAdapter {
	readonly extensions: ReadonlySet<string>;
	read(source: string, projectRelativeFile: string): readonly SourceAnchor[];
}

export function normalizePath(value: string): string {
	return value.replaceAll('\\', '/');
}

export function isFileWithinRoot(file: string, root: string): boolean {
	const path = relative(resolve(root), resolve(file));
	const normalized = normalizePath(path);
	return normalized === '' || (
		!isAbsolute(path)
		&& normalized !== '..'
		&& !normalized.startsWith('../')
	);
}

async function listSourceFiles(
	directory: string,
	extensions: ReadonlySet<string>,
): Promise<readonly string[]> {
	const entries = await readdir(directory, { withFileTypes: true });
	const files: string[] = [];
	for (const entry of entries) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) {
			files.push(...await listSourceFiles(path, extensions));
		} else if (entry.isFile() && extensions.has(extname(entry.name))) {
			files.push(path);
		}
	}
	return files.sort();
}

async function readAnchors(
	absoluteFile: string,
	options: BuildFrameworkSourceAddressIndexOptions,
	adapter: FrameworkSourceFileAdapter,
): Promise<readonly SourceAnchor[]> {
	const source = await readFile(absoluteFile, 'utf8');
	const file = normalizePath(relative(options.projectRoot, absoluteFile));
	return adapter.read(source, file);
}

export function createFrameworkSourceAddressIndexBuilder(
	options: BuildFrameworkSourceAddressIndexOptions,
	adapter: FrameworkSourceFileAdapter,
): FrameworkSourceAddressIndexBuilder {
	const sourcesByFile = new Map<string, readonly SourceAnchor[]>();
	let initialized = false;

	return {
		async build(changedFile?: string): Promise<UiSourceAddressIndex> {
			if (!initialized || !changedFile) {
				sourcesByFile.clear();
				for (const absoluteFile of await listSourceFiles(
					options.sourceRoot,
					adapter.extensions,
				)) {
					sourcesByFile.set(
						absoluteFile,
						await readAnchors(absoluteFile, options, adapter),
					);
				}
				initialized = true;
			} else if (adapter.extensions.has(extname(changedFile))) {
				sourcesByFile.set(
					changedFile,
					await readAnchors(changedFile, options, adapter),
				);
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
