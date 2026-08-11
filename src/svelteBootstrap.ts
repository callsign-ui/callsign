import { startInspector, type StartCallsignInspectorOptions } from './startInspector.js';
import { createSvelteSourceProvenanceAdapter } from './svelteSourceProvenance.js';
import virtualConfig from 'virtual:callsign-config';

export type { StartCallsignInspectorOptions } from './startInspector.js';

export function startCallsignInspector(
	options: StartCallsignInspectorOptions = {},
): () => void {
	return startInspector(
		createSvelteSourceProvenanceAdapter(
			virtualConfig.projectRoot,
			virtualConfig.sourceRoot,
		),
		options,
	);
}
