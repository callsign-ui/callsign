import type {
	UiReferenceInspectorOptions,
	UiReferencePresentationState,
	UiReferenceSessionSnapshot,
} from './contracts.js';
import {
	isEditableEventTarget,
	rectFor,
	routeFor,
	selectDomTarget,
	type UiReferenceDomSelection,
	type UiReferencePoint,
} from './domSelection.js';
import { UiReferenceSession } from './UiReferenceSession.js';

export class UiReferenceInspector {
	private readonly session: UiReferenceSession;
	private readonly createId: () => string;
	private readonly now: () => number;
	private readonly dwellMs: number;
	private reviewSessionId = '';
	private revision = 0;
	private active = false;
	private started = false;
	private pinned = false;
	private acknowledged = false;
	private bridgeError = false;
	private currentRoute = '';
	private currentSelection: UiReferenceDomSelection | null = null;
	private currentTargetId: string | null = null;
	private lastPoint: UiReferencePoint | null = null;
	private frameId: number | null = null;
	private dwellTimer: number | null = null;
	private acknowledgementTimer: number | null = null;
	private unsubscribeAcknowledgements: (() => void) | null = null;

	constructor(private readonly options: UiReferenceInspectorOptions) {
		this.session = new UiReferenceSession(options.addressBySourceKey);
		this.createId =
			options.createId ?? (() => options.window.crypto.randomUUID());
		this.now = options.now ?? (() => options.window.performance.now());
		this.dwellMs = options.dwellMs ?? 140;
	}

	replaceSourceAddresses(
		addressBySourceKey: Readonly<Record<string, string>>,
	): void {
		this.session.replaceSourceAddresses(addressBySourceKey);
		this.reset('Source index updated');
	}

	start(): void {
		if (this.started) return;
		this.started = true;
		this.options.window.addEventListener('keydown', this.onKeyDown, true);
		this.unsubscribeAcknowledgements = this.options.transport.subscribe(
			({ targetId }) => this.acknowledge(targetId),
		);
	}

	stop(): void {
		if (!this.started) return;
		if (this.active) this.deactivate();
		this.options.window.removeEventListener('keydown', this.onKeyDown, true);
		this.unsubscribeAcknowledgements?.();
		this.unsubscribeAcknowledgements = null;
		this.started = false;
	}

	isActive(): boolean {
		return this.active;
	}

	toggle(): void {
		if (this.active) {
			this.deactivate();
		} else {
			this.activate();
		}
	}

	reset(reason = 'Build updated'): void {
		this.clearTargetState();
		this.newSession();
		if (!this.active) return;
		this.render(reason);
		this.publish();
	}

	acknowledge(targetId: string): void {
		if (!this.active) return;
		const committed = this.session.target(targetId);
		const receipt = this.session.receipt(targetId);
		if (!committed || !receipt || !committed.element.isConnected) {
			this.reset('Reference expired');
			return;
		}

		this.clearDwell();
		this.currentSelection = committed.selection;
		this.currentTargetId = targetId;
		this.acknowledged = true;
		this.render('Reference received');
		if (this.acknowledgementTimer !== null) {
			this.options.window.clearTimeout(this.acknowledgementTimer);
		}
		this.acknowledgementTimer = this.options.window.setTimeout(() => {
			this.acknowledged = false;
			this.render('Review mode');
		}, 900);
	}

	private activate(): void {
		this.active = true;
		this.currentRoute = routeFor(this.options.window);
		this.clearTargetState();
		this.newSession();
		this.options.presentation.mount();
		this.options.document.addEventListener('pointermove', this.onPointerMove, {
			capture: true,
			passive: true,
		});
		this.options.window.addEventListener('scroll', this.onGeometryChange, true);
		this.options.window.addEventListener('resize', this.onGeometryChange);
		this.render('Point at an interface element');
		this.publish();
	}

	private deactivate(): void {
		this.active = false;
		this.options.document.removeEventListener('pointermove', this.onPointerMove, true);
		this.options.window.removeEventListener('scroll', this.onGeometryChange, true);
		this.options.window.removeEventListener('resize', this.onGeometryChange);
		this.cancelScheduledWork();
		this.publish();
		this.options.presentation.unmount();
		this.clearTargetState();
	}

	private readonly onKeyDown = (event: KeyboardEvent): void => {
		if (isEditableEventTarget(event.target)) return;
		if (this.isActivationShortcut(event)) {
			this.toggle();
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		if (!this.active) return;
		if (event.key === 'Escape') {
			this.deactivate();
			event.preventDefault();
			return;
		}
		const handled = this.handleInspectionKey(event.key.toLowerCase());
		if (!handled) return;
		event.preventDefault();
		event.stopPropagation();
	};

	private isActivationShortcut(event: KeyboardEvent): boolean {
		const applePlatform = /Mac|iPhone|iPad|iPod/i.test(
			this.options.window.navigator.platform,
		);
		const primaryModifier = applePlatform ? event.metaKey : event.ctrlKey;
		const otherModifier = applePlatform ? event.ctrlKey : event.metaKey;
		return primaryModifier
			&& !otherModifier
			&& event.shiftKey
			&& !event.altKey
			&& event.key.toLowerCase() === 'i';
	}

	private handleInspectionKey(key: string): boolean {
		if (key === 'p') {
			this.pinned = !this.pinned;
			this.commitCurrent();
			this.render(this.pinned ? 'Target selected' : 'Review mode');
			return true;
		}
		if (key === '[') return this.moveStructure(-1);
		if (key === ']') return this.moveStructure(1);
		if (key === ',') return this.movePaint(-1);
		if (key === '.') return this.movePaint(1);
		return false;
	}

	private readonly onPointerMove = (event: PointerEvent): void => {
		if (this.pinned) return;
		this.lastPoint = { x: event.clientX, y: event.clientY };
		this.schedulePointSelection(0, null);
	};

	private readonly onGeometryChange = (): void => {
		if (!this.currentSelection?.element.isConnected) {
			if (this.currentSelection) this.reset('Reference expired');
			return;
		}
		this.render(this.pinned ? 'Target selected' : 'Review mode');
	};

	private schedulePointSelection(
		paintIndex: number,
		structureIndex: number | null,
	): void {
		if (!this.lastPoint || this.frameId !== null) return;
		this.frameId = this.options.window.requestAnimationFrame(() => {
			this.frameId = null;
			this.applyPointSelection(paintIndex, structureIndex);
		});
	}

	private applyPointSelection(
		paintIndex: number,
		structureIndex: number | null,
	): boolean {
		if (!this.lastPoint) return false;
		this.resetForRouteChange();
		const selection = selectDomTarget(
			this.options.document,
			this.lastPoint,
			paintIndex,
			structureIndex,
			this.options.sourceAdapter,
			(element) => this.options.presentation.contains(element),
		);
		if (!selection) return false;
		this.applySelection(selection);
		return true;
	}

	private applySelection(selection: UiReferenceDomSelection): void {
		const targetId = this.session.targetIdFor(selection, this.reviewSessionId);
		if (targetId === this.currentTargetId) {
			this.currentSelection = selection;
			this.render(this.pinned ? 'Target selected' : 'Review mode');
			return;
		}

		this.clearDwell();
		this.currentSelection = selection;
		this.currentTargetId = targetId;
		this.acknowledged = false;
		this.render('Review mode');
		if (this.session.has(targetId)) {
			this.commitCurrent();
			return;
		}
		this.dwellTimer = this.options.window.setTimeout(
			() => this.commitCurrent(),
			this.dwellMs,
		);
	}

	private moveStructure(delta: number): boolean {
		const selection = this.currentSelection;
		if (!selection || !this.lastPoint) return false;
		return this.applyPointSelection(
			selection.paintIndex,
			selection.structureIndex + delta,
		);
	}

	private movePaint(delta: number): boolean {
		const selection = this.currentSelection;
		if (!selection || !this.lastPoint) return false;
		return this.applyPointSelection(selection.paintIndex + delta, null);
	}

	private commitCurrent(): void {
		this.clearDwell();
		const selection = this.currentSelection;
		const targetId = this.currentTargetId;
		if (!selection || !targetId || !selection.element.isConnected) return;

		this.session.commit(selection, targetId, {
			projectId: this.options.projectId,
			reviewSessionId: this.reviewSessionId,
			origin: this.options.window.location.origin,
			route: this.currentRoute,
			pinned: this.pinned,
			capturedAtMonotonicMs: this.now(),
			sourceAdapter: this.options.sourceAdapter,
		});
		this.render(this.pinned ? 'Target selected' : 'Review mode');
		this.publish();
	}

	private render(message: string): void {
		const selection = this.currentSelection;
		const address = selection ? this.session.addressFor(selection) : null;
		const state: UiReferencePresentationState = {
			target: selection
				? {
						rect: rectFor(selection.element),
						address,
						tagName: selection.element.tagName.toLowerCase(),
						role: selection.element.getAttribute('role'),
						layer: selection.layer,
						structuralDepth: selection.structureIndex,
						structuralCount: selection.structureStack.length,
						paintDepth: selection.paintIndex,
						paintCount: selection.paintStack.length,
						sourceAvailable: selection.source !== null,
						addressAvailable: address !== null,
						pinned: this.pinned,
						acknowledged: this.acknowledged,
				  }
				: null,
			message,
			bridgeError: this.bridgeError,
		};
		this.options.presentation.render(state);
	}

	private publish(): void {
		const snapshot: UiReferenceSessionSnapshot = {
			schemaVersion: 2,
			projectId: this.options.projectId,
			reviewSessionId: this.reviewSessionId,
			buildRevision: `${this.options.buildRevision}:${this.revision}`,
			active: this.active,
			updatedAt: new Date().toISOString(),
			route: this.currentRoute,
			activeTargetId: this.currentTargetId,
			recentTargetIds: this.session.recentTargetIds(),
			targets: this.session.receiptValues(),
			bridge: this.options.transport.describeBridge(),
		};
		void this.options.transport.publish(snapshot).then(
			() => {
				if (!this.active || !this.bridgeError) return;
				this.bridgeError = false;
				this.render('Registry connected');
			},
			() => {
				if (!this.active) return;
				this.bridgeError = true;
				this.render('Registry unavailable');
			},
		);
	}

	private resetForRouteChange(): void {
		const route = routeFor(this.options.window);
		if (route === this.currentRoute) return;
		const point = this.lastPoint;
		this.currentRoute = route;
		this.clearTargetState();
		this.lastPoint = point;
		this.newSession();
	}

	private newSession(): void {
		this.revision += 1;
		this.reviewSessionId = this.createId();
	}

	private clearTargetState(): void {
		this.cancelScheduledWork();
		this.session.clear();
		this.currentSelection = null;
		this.currentTargetId = null;
		this.lastPoint = null;
		this.pinned = false;
		this.acknowledged = false;
		this.bridgeError = false;
	}

	private clearDwell(): void {
		if (this.dwellTimer === null) return;
		this.options.window.clearTimeout(this.dwellTimer);
		this.dwellTimer = null;
	}

	private cancelScheduledWork(): void {
		this.clearDwell();
		if (this.frameId !== null) {
			this.options.window.cancelAnimationFrame(this.frameId);
			this.frameId = null;
		}
		if (this.acknowledgementTimer !== null) {
			this.options.window.clearTimeout(this.acknowledgementTimer);
			this.acknowledgementTimer = null;
		}
	}
}
