import virtualConfig from 'virtual:ui-ref-config';
import type { UiReferenceAcknowledgement } from './contracts.js';
import type { UiReferenceAcknowledgementSource } from './httpTransport.js';
import { UiReferenceHttpTransport } from './httpTransport.js';
import { UiReferenceInspector } from './UiReferenceInspector.js';
import { UiReferenceOverlayPresentation } from './UiReferenceOverlayPresentation.js';
import { createSvelteSourceProvenanceAdapter } from './svelteSourceProvenance.js';

interface UiReferenceAcknowledgeEvent {
	readonly targetId: string;
}

interface UiReferenceSourceIndexEvent {
	readonly addressBySourceKey: Readonly<Record<string, string>>;
}

function acknowledgementSource(): UiReferenceAcknowledgementSource {
	return {
		subscribe(
			listener: (acknowledgement: UiReferenceAcknowledgement) => void,
		): () => void {
			const receive = (event: UiReferenceAcknowledgeEvent): void => {
				listener({ targetId: event.targetId });
			};
			import.meta.hot?.on('ui-ref:acknowledge', receive);
			return () => import.meta.hot?.off('ui-ref:acknowledge', receive);
		},
	};
}

export function startUiReferenceInspector(): () => void {
	const transport = new UiReferenceHttpTransport({
		bridge: {
			origin: window.location.origin,
			acknowledgeEndpoint: virtualConfig.acknowledgeEndpoint,
			sessionToken: virtualConfig.sessionToken,
		},
		sessionEndpoint: virtualConfig.sessionEndpoint,
		acknowledgementSource: acknowledgementSource(),
		fetch: (input, init) => window.fetch(input, init),
	});
	const inspector = new UiReferenceInspector({
		projectId: virtualConfig.projectId,
		buildRevision: virtualConfig.buildRevision,
		document,
		window,
		sourceAdapter: createSvelteSourceProvenanceAdapter(
			virtualConfig.projectRoot,
			virtualConfig.sourceRoot,
		),
		addressBySourceKey: virtualConfig.addressBySourceKey,
		presentation: new UiReferenceOverlayPresentation(document, window),
		transport,
	});
	const receiveSourceIndex = (event: UiReferenceSourceIndexEvent): void => {
		inspector.replaceSourceAddresses(event.addressBySourceKey);
	};
	const resetForHmr = (): void => inspector.reset('Build updated');
	import.meta.hot?.on('ui-ref:source-index', receiveSourceIndex);
	import.meta.hot?.on('vite:beforeUpdate', resetForHmr);
	inspector.start();

	return () => {
		import.meta.hot?.off('ui-ref:source-index', receiveSourceIndex);
		import.meta.hot?.off('vite:beforeUpdate', resetForHmr);
		inspector.stop();
	};
}
