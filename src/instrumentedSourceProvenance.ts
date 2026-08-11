import type { SourceAnchor, SourceProvenanceAdapter } from './contracts.js';

export const CALLSIGN_SOURCE_ATTRIBUTE = 'data-callsign-source';

export function parseInstrumentedSourceKey(value: string): SourceAnchor | null {
	const match = /^(.*):([1-9]\d*):(\d+)$/.exec(value);
	if (!match) return null;
	const projectRelativeFile = match[1];
	const line = Number(match[2]);
	const column = Number(match[3]);
	if (!projectRelativeFile || !Number.isSafeInteger(line) || !Number.isSafeInteger(column)) {
		return null;
	}
	return {
		projectRelativeFile,
		line,
		column,
		componentName: null,
		confidence: 'exact',
	};
}

export function createInstrumentedSourceProvenanceAdapter(
	id: string,
): SourceProvenanceAdapter {
	return {
		id,
		read(element: Element): SourceAnchor | null {
			const value = element.getAttribute(CALLSIGN_SOURCE_ATTRIBUTE);
			return value ? parseInstrumentedSourceKey(value) : null;
		},
	};
}
