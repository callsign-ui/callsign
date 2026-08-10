import { describe, expect, it } from 'vitest';
import type { SourceAnchor } from '../src/contracts.js';
import {
	compileSourceAddressIndex,
	matchSourceAddress,
	normalizeSourceAddress,
	sourceKeyFor,
} from '../src/sourceAddresses.js';

function source(projectRelativeFile: string, line = 1, column = 0): SourceAnchor {
	return {
		projectRelativeFile,
		line,
		column,
		componentName: null,
		confidence: 'exact',
	};
}

describe('stable source addresses', () => {
	it('compiles one deterministic bidirectional address table', () => {
		const sources = [
			source('src/App.svelte', 10, 2),
			source('src/Toolbar.svelte', 24, 4),
			source('src/Card.svelte', 7, 1),
		];
		const options = {
			projectId: 'fixture',
			addressVersion: 'voice-v1',
			addressSalt: 'fixture-salt',
			sources,
		};
		const first = compileSourceAddressIndex(options);
		const second = compileSourceAddressIndex(options);

		expect(second).toEqual(first);
		expect(Object.keys(first.addressBySourceKey)).toHaveLength(sources.length);
		expect(Object.keys(first.sourceByAddress)).toHaveLength(sources.length);
		for (const anchor of sources) {
			const key = sourceKeyFor(anchor);
			const address = first.addressBySourceKey[key];
			expect(address?.split(' ')).toHaveLength(3);
			const resolvedSource = first.sourceByAddress[address ?? ''];
			expect(resolvedSource ? sourceKeyFor(resolvedSource) : null).toBe(key);
		}
	});

	it('fails closed when the configured salt produces a collision', () => {
		expect(() => compileSourceAddressIndex({
			projectId: 'fixture',
			addressVersion: 'voice-v1',
			addressSalt: 'fixture-collision-v1',
			sources: [source('file-5308'), source('file-23366')],
		})).toThrow(/address collision/i);
	});

	it('normalizes speech and recovers one damaged word only when unique', () => {
		expect(normalizeSourceAddress(' Amber, Otter... Window! ')).toBe(
			'amber otter window',
		);
		expect(matchSourceAddress('amber otter window', [
			'amber otter window',
			'amber fox bridge',
		])).toEqual({
			status: 'resolved',
			address: 'amber otter window',
			recovered: false,
		});
		expect(matchSourceAddress('amber otter mirror', [
			'amber otter window',
		])).toEqual({
			status: 'resolved',
			address: 'amber otter window',
			recovered: true,
		});
		expect(matchSourceAddress('amber otter mirror', [
			'amber otter window',
			'amber otter bridge',
		])).toEqual({
			status: 'ambiguous',
			candidates: ['amber otter window', 'amber otter bridge'],
		});
	});
});
