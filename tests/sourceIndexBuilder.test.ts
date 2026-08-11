import { describe, expect, it } from 'vitest';
import { isFileWithinRoot } from '../src/sourceIndexBuilder.js';

describe('framework source scope', () => {
	it('instruments only files owned by the configured source root', () => {
		expect(isFileWithinRoot('/repo/src/App.tsx', '/repo/src')).toBe(true);
		expect(isFileWithinRoot('/repo/src/views/App.vue', '/repo/src')).toBe(true);
		expect(isFileWithinRoot('/repo/shared/Card.tsx', '/repo/src')).toBe(false);
		expect(isFileWithinRoot('/repo/src-copy/Card.tsx', '/repo/src')).toBe(false);
	});
});
