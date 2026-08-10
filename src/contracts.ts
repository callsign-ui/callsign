import type { CallsignActivationShortcut } from './shortcut.js';

export type CallsignLayer =
	| 'raw'
	| 'semantic'
	| 'source-boundary'
	| 'structural';

export type CallsignBoundary =
	| 'document'
	| 'open-shadow'
	| 'closed-shadow-host'
	| 'same-origin-frame'
	| 'cross-origin-frame';

export interface SourceAnchor {
	readonly projectRelativeFile: string;
	readonly line: number;
	readonly column: number;
	readonly componentName: string | null;
	readonly confidence: 'exact';
}

export interface SourceProvenanceAdapter {
	readonly id: string;
	read(element: Element): SourceAnchor | null;
}

export interface CallsignRect {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export interface CallsignSourceReceipt extends SourceAnchor {
	readonly adapter: string;
	readonly contentHash: string | null;
	readonly sourceKey: string;
	readonly address: string | null;
}

export interface CallsignRuntimeReceipt {
	readonly origin: string;
	readonly route: string;
	readonly tagName: string;
	readonly role: string | null;
	readonly rect: CallsignRect;
	readonly layer: CallsignLayer;
	readonly structuralDepth: number;
	readonly structuralCount: number;
	readonly paintDepth: number;
	readonly paintCount: number;
	readonly pinned: boolean;
}

export interface CallsignReceipt {
	readonly schemaVersion: 2;
	readonly projectId: string;
	readonly reviewSessionId: string;
	readonly targetId: string;
	readonly capturedAtMonotonicMs: number;
	readonly source: CallsignSourceReceipt | null;
	readonly runtime: CallsignRuntimeReceipt;
	readonly boundary: CallsignBoundary;
}

export interface CallsignBridgeDescriptor {
	readonly origin: string;
	readonly acknowledgeEndpoint: string;
	readonly sessionToken: string;
}

export interface CallsignSessionSnapshot {
	readonly schemaVersion: 2;
	readonly projectId: string;
	readonly reviewSessionId: string;
	readonly buildRevision: string;
	readonly active: boolean;
	readonly updatedAt: string;
	readonly route: string;
	readonly activeTargetId: string | null;
	readonly recentTargetIds: readonly string[];
	readonly targets: readonly CallsignReceipt[];
	readonly bridge: CallsignBridgeDescriptor;
}

export interface CallsignAcknowledgement {
	readonly targetId: string;
}

export interface CallsignTransport {
	describeBridge(): CallsignBridgeDescriptor;
	publish(snapshot: CallsignSessionSnapshot): Promise<void>;
	subscribe(
		listener: (acknowledgement: CallsignAcknowledgement) => void,
	): () => void;
}

export interface CallsignTargetPresentation {
	readonly rect: CallsignRect;
	readonly address: string | null;
	readonly tagName: string;
	readonly role: string | null;
	readonly layer: CallsignLayer;
	readonly structuralDepth: number;
	readonly structuralCount: number;
	readonly paintDepth: number;
	readonly paintCount: number;
	readonly sourceAvailable: boolean;
	readonly addressAvailable: boolean;
	readonly pinned: boolean;
	readonly acknowledged: boolean;
}

export interface CallsignPresentationState {
	readonly target: CallsignTargetPresentation | null;
	readonly message: string;
	readonly bridgeError: boolean;
}

export interface CallsignPresentation {
	mount(): void;
	render(state: CallsignPresentationState): void;
	contains(element: Element): boolean;
	unmount(): void;
}

export interface CallsignInspectorOptions {
	readonly projectId: string;
	readonly buildRevision: string;
	readonly document: Document;
	readonly window: Window;
	readonly sourceAdapter: SourceProvenanceAdapter;
	readonly addressBySourceKey: Readonly<Record<string, string>>;
	readonly presentation: CallsignPresentation;
	readonly transport: CallsignTransport;
	readonly activationShortcut?: CallsignActivationShortcut;
	readonly dwellMs?: number;
	readonly now?: () => number;
	readonly createId?: () => string;
}
