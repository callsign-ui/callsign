import { relative } from 'node:path';
import { CALLSIGN_SOURCE_ATTRIBUTE } from './instrumentedSourceProvenance.js';
import { normalizePath } from './sourceIndexBuilder.js';

export interface SourceInsertion {
	readonly offset: number;
	readonly value: string;
}

export function sourceKey(
	projectRoot: string,
	absoluteFile: string,
	line: number,
	column: number,
): string {
	return `${normalizePath(relative(projectRoot, absoluteFile))}:${line}:${column}`;
}

export function sourceAttribute(key: string): string {
	const encoded = key.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
	return ` ${CALLSIGN_SOURCE_ATTRIBUTE}="${encoded}"`;
}

export function applySourceInsertions(
	source: string,
	insertions: readonly SourceInsertion[],
): string | null {
	if (insertions.length === 0) return null;
	let instrumented = source;
	for (const insertion of [...insertions].sort((left, right) => right.offset - left.offset)) {
		instrumented = `${instrumented.slice(0, insertion.offset)}${insertion.value}${instrumented.slice(insertion.offset)}`;
	}
	return instrumented;
}

export function assertAttributeAvailable(
	hasAttribute: boolean,
	file: string,
	line: number,
): void {
	if (!hasAttribute) return;
	throw new Error(
		`${CALLSIGN_SOURCE_ATTRIBUTE} is reserved for Callsign instrumentation (${file}:${line})`,
	);
}
