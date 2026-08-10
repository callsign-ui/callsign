import { describe, expect, it } from 'vitest';
import {
	defaultCallsignShortcut,
	matchesCallsignShortcut,
	type CallsignShortcutEvent,
} from '../src/shortcut.js';

function event(
	overrides: Partial<CallsignShortcutEvent>,
): CallsignShortcutEvent {
	return {
		key: 'i',
		metaKey: false,
		ctrlKey: false,
		shiftKey: false,
		altKey: false,
		...overrides,
	};
}

describe('Callsign activation shortcut', () => {
	it('uses Shift-I without a browser-reserved primary modifier', () => {
		expect(matchesCallsignShortcut(
			event({ shiftKey: true }),
			'MacIntel',
			defaultCallsignShortcut,
		)).toBe(true);
		expect(matchesCallsignShortcut(
			event({ metaKey: true, shiftKey: true }),
			'MacIntel',
			defaultCallsignShortcut,
		)).toBe(false);
		expect(matchesCallsignShortcut(
			event({ shiftKey: true }),
			'Win32',
			defaultCallsignShortcut,
		)).toBe(true);
		expect(matchesCallsignShortcut(
			event({ ctrlKey: true, shiftKey: true }),
			'Win32',
			defaultCallsignShortcut,
		)).toBe(false);
	});

	it('supports a consumer-defined key and modifier set', () => {
		expect(matchesCallsignShortcut(
			event({ key: 'u', ctrlKey: true, altKey: true }),
			'Linux x86_64',
			{
				key: 'u',
				primaryModifier: true,
				shiftKey: false,
				altKey: true,
			},
		)).toBe(true);
	});
});
