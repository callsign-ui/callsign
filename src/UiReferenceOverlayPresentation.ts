import type {
	UiReferenceLayer,
	UiReferencePresentation,
	UiReferencePresentationState,
} from './contracts.js';

const OVERLAY_STYLES = `
.ui-reference-overlay {
	--ui-ref-accent: #75e6ff;
	--ui-ref-background: #0b0e12;
	--ui-ref-border: #39414c;
	--ui-ref-danger: #ff6b7a;
	--ui-ref-success: #5ee6a8;
	--ui-ref-text: #f4f7fb;
	--ui-ref-muted: #9aa6b4;
	--ui-ref-warning: #ffc96b;
	--ui-ref-gap: 8px;
	position: fixed;
	inset: 0;
	z-index: var(--ui-ref-z-index, 2147483000);
	pointer-events: none;
	font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.ui-reference-outline {
	position: fixed;
	top: 0;
	left: 0;
	border: 1px solid var(--ui-ref-accent);
	background: transparent;
	transform-origin: top left;
}
.ui-reference-outline.is-pinned { border-width: 2px; }
.ui-reference-outline.is-source-missing { border-color: var(--ui-ref-warning); }
.ui-reference-outline.is-acknowledged { border-color: var(--ui-ref-success); }
.ui-reference-label {
	position: fixed;
	top: 0;
	left: 0;
	display: flex;
	flex-direction: column;
	gap: 4px;
	max-width: calc(100vw - 16px);
	padding: 5px 8px;
	border: 1px solid var(--ui-ref-accent);
	border-radius: 3px;
	background: var(--ui-ref-background);
	color: var(--ui-ref-text);
	white-space: nowrap;
	transform-origin: top left;
}
.ui-reference-label.is-source-missing { border-color: var(--ui-ref-warning); }
.ui-reference-label.is-acknowledged { border-color: var(--ui-ref-success); }
.ui-reference-handle {
	font-size: 13px;
	font-weight: 600;
	letter-spacing: 0.04em;
	line-height: 1;
}
.ui-reference-metadata {
	max-width: 34rem;
	overflow: hidden;
	color: var(--ui-ref-muted);
	font-size: 10px;
	letter-spacing: 0.06em;
	line-height: 1;
	text-overflow: ellipsis;
	text-transform: uppercase;
}
.ui-reference-status {
	position: fixed;
	bottom: 8px;
	left: 50%;
	max-width: calc(100vw - 16px);
	padding: 5px 8px;
	border: 1px solid var(--ui-ref-border);
	border-radius: 3px;
	background: var(--ui-ref-background);
	color: var(--ui-ref-muted);
	font-size: 10px;
	letter-spacing: 0.06em;
	line-height: 1.2;
	text-align: center;
	text-transform: uppercase;
	transform: translateX(-50%);
}
.ui-reference-overlay.has-bridge-error .ui-reference-status {
	border-color: var(--ui-ref-danger);
	color: var(--ui-ref-danger);
}
@media (max-width: 40rem) {
	.ui-reference-status-shortcuts { display: none; }
	.ui-reference-metadata { max-width: calc(100vw - 32px); }
}
`;

export class UiReferenceOverlayPresentation implements UiReferencePresentation {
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
		style.dataset['uiReferenceStyles'] = 'true';
		style.textContent = OVERLAY_STYLES;
		const root = this.document.createElement('div');
		root.className = 'ui-reference-overlay';
		root.dataset['uiReferenceOverlay'] = 'true';
		root.setAttribute('aria-hidden', 'true');

		const outline = this.document.createElement('div');
		outline.className = 'ui-reference-outline';
		const label = this.document.createElement('div');
		label.className = 'ui-reference-label';
		const address = this.document.createElement('span');
		address.className = 'ui-reference-handle';
		const metadata = this.document.createElement('span');
		metadata.className = 'ui-reference-metadata';
		label.append(address, metadata);

		const status = this.document.createElement('div');
		status.className = 'ui-reference-status';
		const statusMessage = this.document.createElement('span');
		statusMessage.className = 'ui-reference-status-message';
		const statusShortcuts = this.document.createElement('span');
		statusShortcuts.className = 'ui-reference-status-shortcuts';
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

	render(state: UiReferencePresentationState): void {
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

	private metadataText(state: UiReferencePresentationState): string {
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

	private layerName(layer: UiReferenceLayer): string {
		switch (layer) {
			case 'semantic': return 'control';
			case 'source-boundary': return 'source parent';
			case 'structural': return 'parent';
			case 'raw': return 'element';
		}
	}

	private positionLabel(state: UiReferencePresentationState): void {
		const root = this.root;
		const label = this.label;
		const target = state.target;
		if (!root || !label || !target) return;
		const styles = this.window.getComputedStyle(root);
		const parsedGap = Number.parseFloat(styles.getPropertyValue('--ui-ref-gap'));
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
