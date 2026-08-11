import { extname } from 'node:path';
import { parse } from 'vue/compiler-sfc';
import type { SourceAnchor } from './contracts.js';
import {
	createFrameworkSourceAddressIndexBuilder,
	type BuildFrameworkSourceAddressIndexOptions,
	type FrameworkSourceAddressIndexBuilder,
	type FrameworkSourceFileAdapter,
} from './sourceIndexBuilder.js';
import {
	applySourceInsertions,
	assertAttributeAvailable,
	sourceAttribute,
	sourceKey,
	type SourceInsertion,
} from './sourceInstrumentation.js';
import type { UiSourceAddressIndex } from './sourceAddresses.js';

export type BuildVueSourceAddressIndexOptions = BuildFrameworkSourceAddressIndexOptions;
export type VueSourceAddressIndexBuilder = FrameworkSourceAddressIndexBuilder;

const VUE_EXTENSIONS = new Set(['.vue']);
const ELEMENT_NODE = 1;
const NATIVE_ELEMENT = 0;
const ATTRIBUTE_NODE = 6;

type VueRoot = NonNullable<
	NonNullable<ReturnType<typeof parse>['descriptor']['template']>['ast']
>;
type VueTemplateNode = VueRoot['children'][number];

interface VueElementLocation {
	readonly line: number;
	readonly column: number;
	readonly insertionOffset: number;
	readonly hasReservedAttribute: boolean;
}

function parseVueTemplate(source: string, file: string): VueRoot | null {
	const parsed = parse(source, { filename: file });
	if (parsed.errors.length > 0) {
		throw new Error(`Unable to parse ${file}: ${parsed.errors.map(String).join('; ')}`);
	}
	return parsed.descriptor.template?.ast ?? null;
}

function collectVueElements(source: string, file: string): readonly VueElementLocation[] {
	const root = parseVueTemplate(source, file);
	if (!root) return [];
	const locations: VueElementLocation[] = [];
	const visit = (nodes: readonly VueTemplateNode[]): void => {
		for (const node of nodes) {
			if (node.type !== ELEMENT_NODE) continue;
			if (node.tagType === NATIVE_ELEMENT) {
				locations.push({
					line: node.loc.start.line,
					column: node.loc.start.column - 1,
					insertionOffset: node.loc.start.offset + node.tag.length + 1,
					hasReservedAttribute: node.props.some((property) => (
						property.type === ATTRIBUTE_NODE
						&& property.name === 'data-callsign-source'
					)),
				});
			}
			visit(node.children);
		}
	};
	visit(root.children);
	return locations;
}

const vueSourceFileAdapter: FrameworkSourceFileAdapter = {
	extensions: VUE_EXTENSIONS,
	read(source, projectRelativeFile): readonly SourceAnchor[] {
		return collectVueElements(source, projectRelativeFile).map((location) => ({
			projectRelativeFile,
			line: location.line,
			column: location.column,
			componentName: null,
			confidence: 'exact',
		}));
	},
};

export function isVueSourceFile(file: string): boolean {
	return VUE_EXTENSIONS.has(extname(file));
}

export function instrumentVueSource(
	source: string,
	file: string,
	projectRoot: string,
): string | null {
	const insertions: SourceInsertion[] = collectVueElements(source, file).map((location) => {
		assertAttributeAvailable(location.hasReservedAttribute, file, location.line);
		return {
			offset: location.insertionOffset,
			value: sourceAttribute(sourceKey(
				projectRoot,
				file,
				location.line,
				location.column,
			)),
		};
	});
	return applySourceInsertions(source, insertions);
}

export function createVueSourceAddressIndexBuilder(
	options: BuildVueSourceAddressIndexOptions,
): VueSourceAddressIndexBuilder {
	return createFrameworkSourceAddressIndexBuilder(options, vueSourceFileAdapter);
}

export async function buildVueSourceAddressIndex(
	options: BuildVueSourceAddressIndexOptions,
): Promise<UiSourceAddressIndex> {
	return createVueSourceAddressIndexBuilder(options).build();
}
