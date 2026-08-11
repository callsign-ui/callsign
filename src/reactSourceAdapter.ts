import { extname } from 'node:path';
import ts from 'typescript';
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

export type BuildReactSourceAddressIndexOptions = BuildFrameworkSourceAddressIndexOptions;
export type ReactSourceAddressIndexBuilder = FrameworkSourceAddressIndexBuilder;

const REACT_EXTENSIONS = new Set(['.jsx', '.tsx']);

interface ReactElementLocation {
	readonly line: number;
	readonly column: number;
	readonly insertionOffset: number;
	readonly hasReservedAttribute: boolean;
}

function scriptKind(file: string): ts.ScriptKind {
	return extname(file) === '.tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.JSX;
}

function isIntrinsicTag(tagName: ts.JsxTagNameExpression): boolean {
	const text = tagName.getText();
	const firstCharacter = text[0];
	return firstCharacter !== undefined
		&& firstCharacter === firstCharacter.toLowerCase()
		&& !text.includes('.')
		&& !text.includes(':');
}

function hasReservedAttribute(attributes: ts.JsxAttributes): boolean {
	return attributes.properties.some((property) => (
		ts.isJsxAttribute(property)
		&& property.name.getText() === 'data-callsign-source'
	));
}

function collectReactElements(source: string, file: string): readonly ReactElementLocation[] {
	const sourceFile = ts.createSourceFile(
		file,
		source,
		ts.ScriptTarget.Latest,
		true,
		scriptKind(file),
	);
	const locations: ReactElementLocation[] = [];
	const collectOpening = (opening: ts.JsxOpeningLikeElement): void => {
		if (!isIntrinsicTag(opening.tagName)) return;
		const start = opening.getStart(sourceFile);
		const position = sourceFile.getLineAndCharacterOfPosition(start);
		locations.push({
			line: position.line + 1,
			column: position.character,
			insertionOffset: opening.tagName.end,
			hasReservedAttribute: hasReservedAttribute(opening.attributes),
		});
	};
	const visit = (node: ts.Node): void => {
		if (ts.isJsxElement(node)) collectOpening(node.openingElement);
		else if (ts.isJsxSelfClosingElement(node)) collectOpening(node);
		ts.forEachChild(node, visit);
	};
	visit(sourceFile);
	return locations;
}

const reactSourceFileAdapter: FrameworkSourceFileAdapter = {
	extensions: REACT_EXTENSIONS,
	read(source, projectRelativeFile): readonly SourceAnchor[] {
		return collectReactElements(source, projectRelativeFile).map((location) => ({
			projectRelativeFile,
			line: location.line,
			column: location.column,
			componentName: null,
			confidence: 'exact',
		}));
	},
};

export function isReactSourceFile(file: string): boolean {
	return REACT_EXTENSIONS.has(extname(file));
}

export function instrumentReactSource(
	source: string,
	file: string,
	projectRoot: string,
): string | null {
	const insertions: SourceInsertion[] = collectReactElements(source, file).map((location) => {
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

export function createReactSourceAddressIndexBuilder(
	options: BuildReactSourceAddressIndexOptions,
): ReactSourceAddressIndexBuilder {
	return createFrameworkSourceAddressIndexBuilder(options, reactSourceFileAdapter);
}

export async function buildReactSourceAddressIndex(
	options: BuildReactSourceAddressIndexOptions,
): Promise<UiSourceAddressIndex> {
	return createReactSourceAddressIndexBuilder(options).build();
}
