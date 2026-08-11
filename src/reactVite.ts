import type { Plugin } from 'vite';
import {
	createReactSourceAddressIndexBuilder,
	instrumentReactSource,
	isReactSourceFile,
	type BuildReactSourceAddressIndexOptions,
} from './reactSourceAdapter.js';
import { isFileWithinRoot } from './sourceIndexBuilder.js';
import { callsignVitePlugin } from './vitePlugin.js';

export interface CallsignReactOptions extends BuildReactSourceAddressIndexOptions {
	readonly sourceIndexFile?: string;
	readonly runtimeFile?: string;
}

export function callsign(options: CallsignReactOptions): Plugin {
	const sourceIndex = createReactSourceAddressIndexBuilder(options);
	return callsignVitePlugin({
		projectId: options.projectId,
		projectRoot: options.projectRoot,
		sourceRoot: options.sourceRoot,
		clientModuleId: '@callsign-ui/callsign/react',
		handlesFile: (file) => (
			isReactSourceFile(file) && isFileWithinRoot(file, options.sourceRoot)
		),
		instrumentSource: (source, file) => instrumentReactSource(
			source,
			file,
			options.projectRoot,
		),
		...(options.sourceIndexFile ? { sourceIndexFile: options.sourceIndexFile } : {}),
		...(options.runtimeFile ? { runtimeFile: options.runtimeFile } : {}),
		buildSourceIndex: (changedFile) => sourceIndex.build(changedFile),
	});
}
