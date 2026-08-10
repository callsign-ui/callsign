export interface CallsignActivationShortcut {
	readonly key: string;
	readonly primaryModifier: boolean;
	readonly shiftKey: boolean;
	readonly altKey: boolean;
}

export interface CallsignShortcutEvent {
	readonly key: string;
	readonly metaKey: boolean;
	readonly ctrlKey: boolean;
	readonly shiftKey: boolean;
	readonly altKey: boolean;
}

export const defaultCallsignShortcut: CallsignActivationShortcut = {
	key: 'i',
	primaryModifier: false,
	shiftKey: true,
	altKey: false,
};

export function matchesCallsignShortcut(
	event: CallsignShortcutEvent,
	platform: string,
	shortcut: CallsignActivationShortcut,
): boolean {
	const applePlatform = /Mac|iPhone|iPad|iPod/i.test(platform);
	const primaryModifier = applePlatform ? event.metaKey : event.ctrlKey;
	const otherModifier = applePlatform ? event.ctrlKey : event.metaKey;
	return primaryModifier === shortcut.primaryModifier
		&& !otherModifier
		&& event.shiftKey === shortcut.shiftKey
		&& event.altKey === shortcut.altKey
		&& event.key.toLowerCase() === shortcut.key.toLowerCase();
}
