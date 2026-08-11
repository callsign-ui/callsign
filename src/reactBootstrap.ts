import { createInstrumentedSourceProvenanceAdapter } from './instrumentedSourceProvenance.js';
import {
	startInspector,
	type StartCallsignInspectorOptions as InspectorOptions,
} from './startInspector.js';

export type StartCallsignInspectorOptions = InspectorOptions;

export function startCallsignInspector(
	options: StartCallsignInspectorOptions = {},
): () => void {
	return startInspector(
		createInstrumentedSourceProvenanceAdapter('react-vite-instrumentation-v1'),
		options,
	);
}
