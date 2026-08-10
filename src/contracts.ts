export type UiReferenceLayer =
	| 'raw'
	| 'semantic'
	| 'source-boundary'
	| 'structural';

export type UiReferenceBoundary =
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

export interface UiReferenceRect {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export interface UiReferenceSourceReceipt extends SourceAnchor {
	readonly adapter: string;
	readonly contentHash: string | null;
	readonly sourceKey: string;
	readonly address: string | null;
}

export interface UiReferenceRuntimeReceipt {
	readonly origin: string;
	readonly route: string;
	readonly tagName: string;
	readonly role: string | null;
	readonly rect: UiReferenceRect;
	readonly layer: UiReferenceLayer;
	readonly structuralDepth: number;
	readonly structuralCount: number;
	readonly paintDepth: number;
	readonly paintCount: number;
	readonly pinned: boolean;
}

export interface UiReferenceReceipt {
	readonly schemaVersion: 2;
	readonly projectId: string;
	readonly reviewSessionId: string;
	readonly targetId: string;
	readonly capturedAtMonotonicMs: number;
	readonly source: UiReferenceSourceReceipt | null;
	readonly runtime: UiReferenceRuntimeReceipt;
	readonly boundary: UiReferenceBoundary;
}

export interface UiReferenceBridgeDescriptor {
	readonly origin: string;
	readonly acknowledgeEndpoint: string;
	readonly sessionToken: string;
}

export interface UiReferenceSessionSnapshot {
	readonly schemaVersion: 2;
	readonly projectId: string;
	readonly reviewSessionId: string;
	readonly buildRevision: string;
	readonly active: boolean;
	readonly updatedAt: string;
	readonly route: string;
	readonly activeTargetId: string | null;
	readonly recentTargetIds: readonly string[];
	readonly targets: readonly UiReferenceReceipt[];
	readonly bridge: UiReferenceBridgeDescriptor;
}

export interface UiReferenceAcknowledgement {
	readonly targetId: string;
}

export interface UiReferenceTransport {
	describeBridge(): UiReferenceBridgeDescriptor;
	publish(snapshot: UiReferenceSessionSnapshot): Promise<void>;
	subscribe(
		listener: (acknowledgement: UiReferenceAcknowledgement) => void,
	): () => void;
}

export interface UiReferenceTargetPresentation {
	readonly rect: UiReferenceRect;
	readonly address: string | null;
	readonly tagName: string;
	readonly role: string | null;
	readonly layer: UiReferenceLayer;
	readonly structuralDepth: number;
	readonly structuralCount: number;
	readonly paintDepth: number;
	readonly paintCount: number;
	readonly sourceAvailable: boolean;
	readonly addressAvailable: boolean;
	readonly pinned: boolean;
	readonly acknowledged: boolean;
}

export interface UiReferencePresentationState {
	readonly target: UiReferenceTargetPresentation | null;
	readonly message: string;
	readonly bridgeError: boolean;
}

export interface UiReferencePresentation {
	mount(): void;
	render(state: UiReferencePresentationState): void;
	contains(element: Element): boolean;
	unmount(): void;
}

export interface UiReferenceInspectorOptions {
	readonly projectId: string;
	readonly buildRevision: string;
	readonly document: Document;
	readonly window: Window;
	readonly sourceAdapter: SourceProvenanceAdapter;
	readonly addressBySourceKey: Readonly<Record<string, string>>;
	readonly presentation: UiReferencePresentation;
	readonly transport: UiReferenceTransport;
	readonly dwellMs?: number;
	readonly now?: () => number;
	readonly createId?: () => string;
}
