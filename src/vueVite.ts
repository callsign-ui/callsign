import type { Plugin } from 'vite';
import {
	createVueSourceAddressIndexBuilder,
	instrumentVueSource,
	isVueSourceFile,
	type BuildVueSourceAddressIndexOptions,
} from './vueSourceAdapter.js';
import { isFileWithinRoot } from './sourceIndexBuilder.js';
import { callsignVitePlugin } from './vitePlugin.js';

export interface CallsignVueOptions extends BuildVueSourceAddressIndexOptions {
	readonly sourceIndexFile?: string;
	readonly runtimeFile?: string;
}

export function callsign(options: CallsignVueOptions): Plugin {
	const sourceIndex = createVueSourceAddressIndexBuilder(options);
	return callsignVitePlugin({
		projectId: options.projectId,
		projectRoot: options.projectRoot,
		sourceRoot: options.sourceRoot,
		clientModuleId: '@callsign-ui/callsign/vue',
		handlesFile: (file) => (
			isVueSourceFile(file) && isFileWithinRoot(file, options.sourceRoot)
		),
		instrumentSource: (source, file) => instrumentVueSource(
			source,
			file,
			options.projectRoot,
		),
		...(options.sourceIndexFile ? { sourceIndexFile: options.sourceIndexFile } : {}),
		...(options.runtimeFile ? { runtimeFile: options.runtimeFile } : {}),
		buildSourceIndex: (changedFile) => sourceIndex.build(changedFile),
	});
}
