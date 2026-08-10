import virtualConfig from 'virtual:callsign-config';
import type { CallsignAcknowledgement } from './contracts.js';
import type { CallsignAcknowledgementSource } from './httpTransport.js';
import { CallsignHttpTransport } from './httpTransport.js';
import { CallsignInspector } from './CallsignInspector.js';
import { CallsignOverlayPresentation } from './CallsignOverlayPresentation.js';
import { createSvelteSourceProvenanceAdapter } from './svelteSourceProvenance.js';
import {
	defaultCallsignShortcut,
	type CallsignActivationShortcut,
} from './shortcut.js';

interface CallsignAcknowledgeEvent {
	readonly targetId: string;
}

interface CallsignSourceIndexEvent {
	readonly addressBySourceKey: Readonly<Record<string, string>>;
}

export interface StartCallsignInspectorOptions {
	readonly shortcut?: Partial<CallsignActivationShortcut>;
}

function acknowledgementSource(): CallsignAcknowledgementSource {
	return {
		subscribe(
			listener: (acknowledgement: CallsignAcknowledgement) => void,
		): () => void {
			const receive = (event: CallsignAcknowledgeEvent): void => {
				listener({ targetId: event.targetId });
			};
			import.meta.hot?.on('callsign:acknowledge', receive);
			return () => import.meta.hot?.off('callsign:acknowledge', receive);
		},
	};
}

export function startCallsignInspector(
	options: StartCallsignInspectorOptions = {},
): () => void {
	const transport = new CallsignHttpTransport({
		bridge: {
			origin: window.location.origin,
			acknowledgeEndpoint: virtualConfig.acknowledgeEndpoint,
			sessionToken: virtualConfig.sessionToken,
		},
		sessionEndpoint: virtualConfig.sessionEndpoint,
		acknowledgementSource: acknowledgementSource(),
		fetch: (input, init) => window.fetch(input, init),
	});
	const inspector = new CallsignInspector({
		projectId: virtualConfig.projectId,
		buildRevision: virtualConfig.buildRevision,
		document,
		window,
		sourceAdapter: createSvelteSourceProvenanceAdapter(
			virtualConfig.projectRoot,
			virtualConfig.sourceRoot,
		),
		addressBySourceKey: virtualConfig.addressBySourceKey,
		activationShortcut: {
			...defaultCallsignShortcut,
			...options.shortcut,
		},
		presentation: new CallsignOverlayPresentation(document, window),
		transport,
	});
	const receiveSourceIndex = (event: CallsignSourceIndexEvent): void => {
		inspector.replaceSourceAddresses(event.addressBySourceKey);
	};
	const resetForHmr = (): void => inspector.reset('Build updated');
	import.meta.hot?.on('callsign:source-index', receiveSourceIndex);
	import.meta.hot?.on('vite:beforeUpdate', resetForHmr);
	inspector.start();

	return () => {
		import.meta.hot?.off('callsign:source-index', receiveSourceIndex);
		import.meta.hot?.off('vite:beforeUpdate', resetForHmr);
		inspector.stop();
	};
}
