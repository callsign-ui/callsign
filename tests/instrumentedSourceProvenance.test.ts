import { describe, expect, it } from 'vitest';
import { parseInstrumentedSourceKey } from '../src/instrumentedSourceProvenance.js';

describe('instrumented source provenance', () => {
	it('parses exact framework-neutral source keys', () => {
		expect(parseInstrumentedSourceKey('src/views/Review.tsx:14:3')).toEqual({
			projectRelativeFile: 'src/views/Review.tsx',
			line: 14,
			column: 3,
			componentName: null,
			confidence: 'exact',
		});
	});

	it('rejects malformed keys', () => {
		expect(parseInstrumentedSourceKey('src/App.vue:0:2')).toBeNull();
		expect(parseInstrumentedSourceKey('src/App.vue:2:-1')).toBeNull();
		expect(parseInstrumentedSourceKey('not-a-source-key')).toBeNull();
	});
});
