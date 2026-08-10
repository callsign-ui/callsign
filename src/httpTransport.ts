import type {
	CallsignAcknowledgement,
	CallsignBridgeDescriptor,
	CallsignSessionSnapshot,
	CallsignTransport,
} from './contracts.js';

export interface CallsignHttpTransportOptions {
	readonly bridge: CallsignBridgeDescriptor;
	readonly sessionEndpoint: string;
	readonly acknowledgementSource: CallsignAcknowledgementSource;
	readonly fetch: typeof fetch;
}

export interface CallsignAcknowledgementSource {
	subscribe(
		listener: (acknowledgement: CallsignAcknowledgement) => void,
	): () => void;
}

export class CallsignHttpTransport implements CallsignTransport {
	constructor(private readonly options: CallsignHttpTransportOptions) {}

	describeBridge(): CallsignBridgeDescriptor {
		return this.options.bridge;
	}

	async publish(snapshot: CallsignSessionSnapshot): Promise<void> {
		const response = await this.options.fetch(this.options.sessionEndpoint, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'x-callsign-token': this.options.bridge.sessionToken,
			},
			body: JSON.stringify(snapshot),
		});
		if (!response.ok) {
			throw new Error(`Callsign session publish failed: ${response.status}`);
		}
	}

	subscribe(
		listener: (acknowledgement: CallsignAcknowledgement) => void,
	): () => void {
		return this.options.acknowledgementSource.subscribe(listener);
	}
}
