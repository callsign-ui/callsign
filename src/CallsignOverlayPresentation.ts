import type {
	CallsignLayer,
	CallsignPresentation,
	CallsignPresentationState,
} from './contracts.js';

const OVERLAY_STYLES = `
.callsign-overlay {
	--callsign-accent: #75e6ff;
	--callsign-background: #0b0e12;
	--callsign-border: #39414c;
	--callsign-danger: #ff6b7a;
	--callsign-success: #5ee6a8;
	--callsign-text: #f4f7fb;
	--callsign-muted: #9aa6b4;
	--callsign-warning: #ffc96b;
	--callsign-gap: 8px;
	position: fixed;
	inset: 0;
	z-index: var(--callsign-z-index, 2147483000);
	pointer-events: none;
	font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.callsign-outline {
	position: fixed;
	top: 0;
	left: 0;
	border: 1px solid var(--callsign-accent);
	background: transparent;
	transform-origin: top left;
}
.callsign-outline.is-pinned { border-width: 2px; }
.callsign-outline.is-source-missing { border-color: var(--callsign-warning); }
.callsign-outline.is-acknowledged { border-color: var(--callsign-success); }
.callsign-label {
	position: fixed;
	top: 0;
	left: 0;
	display: flex;
	flex-direction: column;
	gap: 4px;
	max-width: calc(100vw - 16px);
	padding: 5px 8px;
	border: 1px solid var(--callsign-accent);
	border-radius: 3px;
	background: var(--callsign-background);
	color: var(--callsign-text);
	white-space: nowrap;
	transform-origin: top left;
}
.callsign-label.is-source-missing { border-color: var(--callsign-warning); }
.callsign-label.is-acknowledged { border-color: var(--callsign-success); }
.callsign-handle {
	font-size: 13px;
	font-weight: 600;
	letter-spacing: 0.04em;
	line-height: 1;
}
.callsign-metadata {
	max-width: 34rem;
	overflow: hidden;
	color: var(--callsign-muted);
	font-size: 10px;
	letter-spacing: 0.06em;
	line-height: 1;
	text-overflow: ellipsis;
	text-transform: uppercase;
}
.callsign-status {
	position: fixed;
	bottom: 8px;
	left: 50%;
	max-width: calc(100vw - 16px);
	padding: 5px 8px;
	border: 1px solid var(--callsign-border);
	border-radius: 3px;
	background: var(--callsign-background);
	color: var(--callsign-muted);
	font-size: 10px;
	letter-spacing: 0.06em;
	line-height: 1.2;
	text-align: center;
	text-transform: uppercase;
	transform: translateX(-50%);
}
.callsign-overlay.has-bridge-error .callsign-status {
	border-color: var(--callsign-danger);
	color: var(--callsign-danger);
}
@media (max-width: 40rem) {
	.callsign-status-shortcuts { display: none; }
	.callsign-metadata { max-width: calc(100vw - 32px); }
}
`;

export class CallsignOverlayPresentation implements CallsignPresentation {
	private root: HTMLDivElement | null = null;
	private style: HTMLStyleElement | null = null;
	private outline: HTMLDivElement | null = null;
	private label: HTMLDivElement | null = null;
	private address: HTMLSpanElement | null = null;
	private metadata: HTMLSpanElement | null = null;
	private status: HTMLDivElement | null = null;
	private statusMessage: HTMLSpanElement | null = null;
	private statusShortcuts: HTMLSpanElement | null = null;

	constructor(
		private readonly document: Document,
		private readonly window: Window,
	) {}

	mount(): void {
		if (this.root) return;
		const style = this.document.createElement('style');
		style.dataset['callsignStyles'] = 'true';
		style.textContent = OVERLAY_STYLES;
		const root = this.document.createElement('div');
		root.className = 'callsign-overlay';
		root.dataset['callsignOverlay'] = 'true';
		root.setAttribute('aria-hidden', 'true');

		const outline = this.document.createElement('div');
		outline.className = 'callsign-outline';
		const label = this.document.createElement('div');
		label.className = 'callsign-label';
		const address = this.document.createElement('span');
		address.className = 'callsign-handle';
		const metadata = this.document.createElement('span');
		metadata.className = 'callsign-metadata';
		label.append(address, metadata);

		const status = this.document.createElement('div');
		status.className = 'callsign-status';
		const statusMessage = this.document.createElement('span');
		statusMessage.className = 'callsign-status-message';
		const statusShortcuts = this.document.createElement('span');
		statusShortcuts.className = 'callsign-status-shortcuts';
		statusShortcuts.textContent = ' · [ ] parent · , . behind · P select · Esc';
		status.append(statusMessage, statusShortcuts);
		root.append(outline, label, status);
		this.document.head.append(style);
		this.document.body.append(root);

		this.style = style;
		this.root = root;
		this.outline = outline;
		this.label = label;
		this.address = address;
		this.metadata = metadata;
		this.status = status;
		this.statusMessage = statusMessage;
		this.statusShortcuts = statusShortcuts;
	}

	render(state: CallsignPresentationState): void {
		const root = this.root;
		const outline = this.outline;
		const label = this.label;
		const address = this.address;
		const metadata = this.metadata;
		const status = this.status;
		const statusMessage = this.statusMessage;
		if (!root || !outline || !label || !address || !metadata || !status || !statusMessage) return;

		root.classList.toggle('has-bridge-error', state.bridgeError);
		statusMessage.textContent = `UI INSPECT · ${state.message}`;
		if (this.statusShortcuts) this.statusShortcuts.hidden = state.bridgeError;

		const target = state.target;
		outline.hidden = !target;
		label.hidden = !target;
		if (!target) return;

		outline.style.width = `${target.rect.width}px`;
		outline.style.height = `${target.rect.height}px`;
		outline.style.transform = `translate3d(${target.rect.x}px, ${target.rect.y}px, 0)`;
		address.textContent = target.address ?? 'no address';
		metadata.textContent = this.metadataText(state);
		for (const node of [outline, label]) {
			node.classList.toggle('is-pinned', target.pinned);
			node.classList.toggle('is-acknowledged', target.acknowledged);
			node.classList.toggle('is-source-missing', !target.addressAvailable);
		}
		this.positionLabel(state);
	}

	contains(element: Element): boolean {
		return this.root?.contains(element) ?? false;
	}

	unmount(): void {
		this.root?.remove();
		this.style?.remove();
		this.style = null;
		this.root = null;
		this.outline = null;
		this.label = null;
		this.address = null;
		this.metadata = null;
		this.status = null;
		this.statusMessage = null;
		this.statusShortcuts = null;
	}

	private metadataText(state: CallsignPresentationState): string {
		const target = state.target;
		if (!target) return '';
		const role = target.role ? ` · ${target.role}` : '';
		const source = target.addressAvailable
			? 'source'
			: target.sourceAvailable ? 'unindexed source' : 'no source';
		const structure = target.structuralDepth > 0
			? `parent +${target.structuralDepth}`
			: this.layerName(target.layer);
		const paint = target.paintDepth > 0 ? ` · behind +${target.paintDepth}` : '';
		const selection = target.pinned ? 'selected · P to release' : 'P to select';
		return `${target.tagName}${role} · ${structure}${paint} · ${source} · ${selection}`;
	}

	private layerName(layer: CallsignLayer): string {
		switch (layer) {
			case 'semantic': return 'control';
			case 'source-boundary': return 'source parent';
			case 'structural': return 'parent';
			case 'raw': return 'element';
		}
	}

	private positionLabel(state: CallsignPresentationState): void {
		const root = this.root;
		const label = this.label;
		const target = state.target;
		if (!root || !label || !target) return;
		const styles = this.window.getComputedStyle(root);
		const parsedGap = Number.parseFloat(styles.getPropertyValue('--callsign-gap'));
		const gap = Number.isFinite(parsedGap) ? parsedGap : 8;
		const labelRect = label.getBoundingClientRect();
		const viewportWidth = this.window.visualViewport?.width ?? this.window.innerWidth;
		const viewportHeight = this.window.visualViewport?.height ?? this.window.innerHeight;
		const maximumX = Math.max(gap, viewportWidth - labelRect.width - gap);
		const x = Math.max(gap, Math.min(target.rect.x, maximumX));
		const placeBelow = target.rect.y < labelRect.height + gap * 2;
		const anchorY = placeBelow
			? Math.min(viewportHeight - labelRect.height - gap, target.rect.y + target.rect.height + gap)
			: target.rect.y - gap;
		const verticalShift = placeBelow ? '' : ' translateY(-100%)';
		label.style.transform = `translate3d(${x}px, ${anchorY}px, 0)${verticalShift}`;
	}
}
