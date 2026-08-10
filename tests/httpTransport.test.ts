import { describe, expect, it, vi } from 'vitest';
import type {
	UiReferenceAcknowledgement,
	UiReferenceSessionSnapshot,
} from '../src/contracts.js';
import {
	UiReferenceHttpTransport,
	type UiReferenceAcknowledgementSource,
} from '../src/httpTransport.js';

const snapshot: UiReferenceSessionSnapshot = {
	schemaVersion: 2,
	projectId: 'fixture',
	reviewSessionId: 'review-1',
	buildRevision: 'build-1',
	active: true,
	updatedAt: '2026-08-09T00:00:00.000Z',
	route: '/explore',
	activeTargetId: null,
	recentTargetIds: [],
	targets: [],
	bridge: {
		origin: 'http://127.0.0.1:5174',
		acknowledgeEndpoint: '/__ui-ref/acknowledge',
		sessionToken: 'session-token',
	},
};

describe('UiReferenceHttpTransport', () => {
	it('publishes bounded session JSON with the development token', async () => {
		let requestInput: string | URL | Request = '';
		let requestInit: RequestInit | undefined;
		const publishFetch: typeof fetch = async (input, init) => {
			requestInput = input;
			requestInit = init;
			return new Response(null, { status: 204 });
		};
		const source: UiReferenceAcknowledgementSource = {
			subscribe: () => () => undefined,
		};
		const transport = new UiReferenceHttpTransport({
			bridge: snapshot.bridge,
			sessionEndpoint: '/__ui-ref/session',
			acknowledgementSource: source,
			fetch: publishFetch,
		});

		await transport.publish(snapshot);

		expect(requestInput).toBe('/__ui-ref/session');
		expect(requestInit?.method).toBe('POST');
		expect(requestInit?.headers).toEqual({
			'content-type': 'application/json',
			'x-ui-ref-token': 'session-token',
		});
		expect(requestInit?.body).toBe(JSON.stringify(snapshot));
	});

	it('forwards acknowledgements and rejects a failed registry write', async () => {
		const subscribers: Array<(value: UiReferenceAcknowledgement) => void> = [];
		const unsubscribe = vi.fn();
		const source: UiReferenceAcknowledgementSource = {
			subscribe(listener) {
				subscribers.push(listener);
				return unsubscribe;
			},
		};
		const transport = new UiReferenceHttpTransport({
			bridge: snapshot.bridge,
			sessionEndpoint: '/__ui-ref/session',
			acknowledgementSource: source,
			fetch: async () => new Response(null, { status: 403 }),
		});
		const received = vi.fn();
		const stop = transport.subscribe(received);

		subscribers[0]?.({ targetId: 'target-1' });
		expect(received).toHaveBeenCalledWith({ targetId: 'target-1' });
		stop();
		expect(unsubscribe).toHaveBeenCalledOnce();
		await expect(transport.publish(snapshot)).rejects.toThrow(
			'UI reference session publish failed: 403',
		);
	});
});
