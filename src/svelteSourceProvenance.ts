import type { SourceAnchor, SourceProvenanceAdapter } from './contracts.js';

function normalizePath(value: string): string {
	return value.replaceAll('\\', '/').replaceAll(/\/{2,}/g, '/');
}

export function normalizeSvelteSourceFile(
	file: string,
	projectRoot: string,
	sourceRoot = projectRoot,
): string | null {
	const normalizedFile = normalizePath(file);
	const normalizedRoot = normalizePath(projectRoot).replace(/\/$/, '');
	const rootPrefix = `${normalizedRoot}/`;
	if (normalizedFile.startsWith(rootPrefix)) {
		return normalizedFile.slice(rootPrefix.length);
	}
	const isAbsolute = normalizedFile.startsWith('/') || /^[A-Za-z]:\//.test(normalizedFile);
	if (isAbsolute || normalizedFile.startsWith('../') || normalizedFile.includes('/../')) return null;

	const normalizedSourceRoot = normalizePath(sourceRoot).replace(/\/$/, '');
	const sourceFile = `${normalizedSourceRoot}/${normalizedFile.replace(/^\.\//, '')}`;
	return sourceFile.startsWith(rootPrefix) ? sourceFile.slice(rootPrefix.length) : null;
}

function readSvelteLocation(element: Element): Readonly<{
	file: string;
	line: number;
	column: number;
}> | null {
	if (!('__svelte_meta' in element)) return null;
	const metadata = element.__svelte_meta;
	if (metadata === null || typeof metadata !== 'object' || !('loc' in metadata)) {
		return null;
	}
	const location = metadata.loc;
	if (location === null || typeof location !== 'object') return null;
	if (!('file' in location) || typeof location.file !== 'string') return null;
	if (!('line' in location) || typeof location.line !== 'number') return null;
	if (!('column' in location) || typeof location.column !== 'number') return null;
	if (location.line < 1 || location.column < 0) return null;
	return {
		file: location.file,
		line: location.line,
		column: location.column,
	};
}

export function createSvelteSourceProvenanceAdapter(
	projectRoot: string,
	sourceRoot = projectRoot,
): SourceProvenanceAdapter {
	return {
		id: 'svelte-dev-location-v1',
		read(element: Element): SourceAnchor | null {
			const location = readSvelteLocation(element);
			if (!location) return null;
			const relativeFile = normalizeSvelteSourceFile(
				location.file,
				projectRoot,
				sourceRoot,
			);
			if (!relativeFile) return null;
			return {
				projectRelativeFile: relativeFile,
				line: location.line,
				column: location.column,
				componentName: null,
				confidence: 'exact',
			};
		},
	};
}
