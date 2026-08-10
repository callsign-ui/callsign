import type {
	UiReferenceAcknowledgement,
	UiReferenceBridgeDescriptor,
	UiReferenceSessionSnapshot,
	UiReferenceTransport,
} from './contracts.js';

export interface UiReferenceHttpTransportOptions {
	readonly bridge: UiReferenceBridgeDescriptor;
	readonly sessionEndpoint: string;
	readonly acknowledgementSource: UiReferenceAcknowledgementSource;
	readonly fetch: typeof fetch;
}

export interface UiReferenceAcknowledgementSource {
	subscribe(
		listener: (acknowledgement: UiReferenceAcknowledgement) => void,
	): () => void;
}

export class UiReferenceHttpTransport implements UiReferenceTransport {
	constructor(private readonly options: UiReferenceHttpTransportOptions) {}

	describeBridge(): UiReferenceBridgeDescriptor {
		return this.options.bridge;
	}

	async publish(snapshot: UiReferenceSessionSnapshot): Promise<void> {
		const response = await this.options.fetch(this.options.sessionEndpoint, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'x-ui-ref-token': this.options.bridge.sessionToken,
			},
			body: JSON.stringify(snapshot),
		});
		if (!response.ok) {
			throw new Error(`UI reference session publish failed: ${response.status}`);
		}
	}

	subscribe(
		listener: (acknowledgement: UiReferenceAcknowledgement) => void,
	): () => void {
		return this.options.acknowledgementSource.subscribe(listener);
	}
}
