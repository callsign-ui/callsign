import type {
	SourceProvenanceAdapter,
	CallsignReceipt,
	CallsignSourceReceipt,
} from './contracts.js';
import {
	boundaryFor,
	rectFor,
	type CallsignDomSelection,
} from './domSelection.js';
import { sourceKeyFor } from './sourceAddresses.js';

const RECENT_TARGET_LIMIT = 24;

export interface CallsignCommittedTarget {
	readonly element: Element;
	readonly selection: CallsignDomSelection;
}

export interface CallsignCommitContext {
	readonly projectId: string;
	readonly reviewSessionId: string;
	readonly origin: string;
	readonly route: string;
	readonly pinned: boolean;
	readonly capturedAtMonotonicMs: number;
	readonly sourceAdapter: SourceProvenanceAdapter;
}

export class CallsignSession {
	private readonly receipts = new Map<string, CallsignReceipt>();
	private readonly targets = new Map<string, CallsignCommittedTarget>();
	private instanceIds = new WeakMap<Element, string>();
	private instanceCounter = 0;
	private recentIds: string[] = [];

	constructor(
		private addressBySourceKey: Readonly<Record<string, string>>,
	) {}

	replaceSourceAddresses(
		addressBySourceKey: Readonly<Record<string, string>>,
	): void {
		this.addressBySourceKey = addressBySourceKey;
		this.clear();
	}

	addressFor(selection: CallsignDomSelection): string | null {
		if (!selection.source) return null;
		return this.addressBySourceKey[sourceKeyFor(selection.source)] ?? null;
	}

	targetIdFor(
		selection: CallsignDomSelection,
		reviewSessionId: string,
	): string {
		let instanceId = this.instanceIds.get(selection.element);
		if (!instanceId) {
			this.instanceCounter += 1;
			instanceId = `instance-${this.instanceCounter}`;
			this.instanceIds.set(selection.element, instanceId);
		}
		const source = selection.source;
		const sourceId = source
			? sourceKeyFor(source)
			: 'runtime-only';
		return `${reviewSessionId}:${sourceId}#${instanceId}`;
	}

	commit(
		selection: CallsignDomSelection,
		targetId: string,
		context: CallsignCommitContext,
	): CallsignReceipt {
		let source: CallsignSourceReceipt | null = null;
		if (selection.source) {
			const sourceKey = sourceKeyFor(selection.source);
			source = {
					...selection.source,
					adapter: context.sourceAdapter.id,
					contentHash: null,
					sourceKey,
					address: this.addressBySourceKey[sourceKey] ?? null,
			};
		}
		const receipt: CallsignReceipt = {
			schemaVersion: 2,
			projectId: context.projectId,
			reviewSessionId: context.reviewSessionId,
			targetId,
			capturedAtMonotonicMs: context.capturedAtMonotonicMs,
			source,
			runtime: {
				origin: context.origin,
				route: context.route,
				tagName: selection.element.tagName.toLowerCase(),
				role: selection.element.getAttribute('role'),
				rect: rectFor(selection.element),
				layer: selection.layer,
				structuralDepth: selection.structureIndex,
				structuralCount: selection.structureStack.length,
				paintDepth: selection.paintIndex,
				paintCount: selection.paintStack.length,
				pinned: context.pinned,
			},
			boundary: boundaryFor(selection.element),
		};
		this.receipts.set(targetId, receipt);
		this.targets.set(targetId, {
			element: selection.element,
			selection,
		});
		this.recentIds = [
			targetId,
			...this.recentIds.filter((id) => id !== targetId),
		].slice(0, RECENT_TARGET_LIMIT);
		return receipt;
	}

	has(targetId: string): boolean {
		return this.receipts.has(targetId);
	}

	receipt(targetId: string): CallsignReceipt | null {
		return this.receipts.get(targetId) ?? null;
	}

	target(targetId: string): CallsignCommittedTarget | null {
		return this.targets.get(targetId) ?? null;
	}

	receiptValues(): readonly CallsignReceipt[] {
		return Array.from(this.receipts.values());
	}

	recentTargetIds(): readonly string[] {
		return this.recentIds;
	}

	clear(): void {
		this.receipts.clear();
		this.targets.clear();
		this.instanceIds = new WeakMap<Element, string>();
		this.instanceCounter = 0;
		this.recentIds = [];
	}
}
