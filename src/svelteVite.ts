import type { Plugin } from 'vite';
import {
	createSvelteSourceAddressIndexBuilder,
	type BuildSvelteSourceAddressIndexOptions,
} from './svelteSourceIndex.js';
import { callsignVitePlugin } from './vitePlugin.js';

export interface CallsignOptions extends BuildSvelteSourceAddressIndexOptions {
	readonly runtimeSourceRoot?: string;
	readonly sourceIndexFile?: string;
	readonly runtimeFile?: string;
}

export function callsign(options: CallsignOptions): Plugin {
	const sourceIndex = createSvelteSourceAddressIndexBuilder(options);
	return callsignVitePlugin({
		projectId: options.projectId,
		projectRoot: options.projectRoot,
		sourceRoot: options.runtimeSourceRoot ?? options.sourceRoot,
		clientModuleId: '@callsign-ui/callsign/svelte',
		handlesFile: (file) => file.endsWith('.svelte'),
		...(options.sourceIndexFile ? { sourceIndexFile: options.sourceIndexFile } : {}),
		...(options.runtimeFile ? { runtimeFile: options.runtimeFile } : {}),
		buildSourceIndex: (changedFile) => sourceIndex.build(changedFile),
	});
}
