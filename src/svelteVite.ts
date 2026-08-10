import type { Plugin } from 'vite';
import {
	createSvelteSourceAddressIndexBuilder,
	type BuildSvelteSourceAddressIndexOptions,
} from './svelteSourceIndex.js';
import { uiReferenceVitePlugin } from './vitePlugin.js';

export interface UiReferenceOptions extends BuildSvelteSourceAddressIndexOptions {
	readonly sourceIndexFile?: string;
	readonly runtimeFile?: string;
}

export function uiReference(options: UiReferenceOptions): Plugin {
	const sourceIndex = createSvelteSourceAddressIndexBuilder(options);
	return uiReferenceVitePlugin({
		projectId: options.projectId,
		projectRoot: options.projectRoot,
		sourceRoot: options.sourceRoot,
		...(options.sourceIndexFile ? { sourceIndexFile: options.sourceIndexFile } : {}),
		...(options.runtimeFile ? { runtimeFile: options.runtimeFile } : {}),
		buildSourceIndex: (changedFile) => sourceIndex.build(changedFile),
	});
}
