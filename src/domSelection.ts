import type {
	SourceAnchor,
	SourceProvenanceAdapter,
	UiReferenceBoundary,
	UiReferenceLayer,
	UiReferenceRect,
} from './contracts.js';

const SEMANTIC_TAGS = new Set([
	'a',
	'button',
	'input',
	'select',
	'summary',
	'textarea',
]);

export interface UiReferencePoint {
	readonly x: number;
	readonly y: number;
}

export interface UiReferenceDomSelection {
	readonly element: Element;
	readonly paintStack: readonly Element[];
	readonly paintIndex: number;
	readonly structureStack: readonly Element[];
	readonly structureIndex: number;
	readonly layer: UiReferenceLayer;
	readonly source: SourceAnchor | null;
}

function isSemantic(element: Element): boolean {
	const tagName = element.tagName.toLowerCase();
	const role = element.getAttribute('role');
	const tabIndex = element.getAttribute('tabindex')?.trim();
	const contentEditable = element.getAttribute('contenteditable');
	return (
		SEMANTIC_TAGS.has(tagName) ||
		(role !== null && role !== 'none' && role !== 'presentation') ||
		(tabIndex !== undefined && tabIndex !== '-1') ||
		(contentEditable !== null && contentEditable !== 'false')
	);
}

function structureStackFrom(element: Element): readonly Element[] {
	const stack: Element[] = [];
	let cursor: Element | null = element;
	while (cursor && stack.length < 24) {
		stack.push(cursor);
		cursor = cursor.parentElement;
	}
	return stack;
}

function defaultStructureIndex(
	stack: readonly Element[],
	adapter: SourceProvenanceAdapter,
): number {
	const semantic = stack.findIndex(isSemantic);
	if (semantic >= 0) return semantic;
	const sourceBacked = stack.findIndex((element) => adapter.read(element) !== null);
	return sourceBacked < 0 ? 0 : sourceBacked;
}

function clampIndex(index: number, length: number): number {
	return Math.max(0, Math.min(index, Math.max(0, length - 1)));
}

function layerFor(
	stack: readonly Element[],
	index: number,
	adapter: SourceProvenanceAdapter,
): UiReferenceLayer {
	const element = stack[index];
	if (!element) return 'raw';
	if (index === 0 && !isSemantic(element)) return 'raw';
	if (isSemantic(element)) return 'semantic';

	const source = adapter.read(element);
	const child = stack[index - 1];
	const childSource = child ? adapter.read(child) : null;
	if (
		source &&
		(!childSource ||
			source.projectRelativeFile !== childSource.projectRelativeFile ||
			source.line !== childSource.line ||
			source.column !== childSource.column)
	) {
		return 'source-boundary';
	}
	return 'structural';
}

export function selectDomTarget(
	document: Document,
	point: UiReferencePoint,
	paintIndex: number,
	structureIndex: number | null,
	adapter: SourceProvenanceAdapter,
	ignore: (element: Element) => boolean,
): UiReferenceDomSelection | null {
	const paintStack = document
		.elementsFromPoint(point.x, point.y)
		.filter((element) => !ignore(element));
	if (paintStack.length === 0) return null;

	const boundedPaintIndex = clampIndex(paintIndex, paintStack.length);
	const paintElement = paintStack[boundedPaintIndex];
	if (!paintElement) return null;

	const structureStack = structureStackFrom(paintElement).filter(
		(element) => !ignore(element),
	);
	if (structureStack.length === 0) return null;

	const defaultIndex = defaultStructureIndex(structureStack, adapter);
	const boundedStructureIndex = clampIndex(
		structureIndex ?? defaultIndex,
		structureStack.length,
	);
	const element = structureStack[boundedStructureIndex];
	if (!element) return null;

	return {
		element,
		paintStack,
		paintIndex: boundedPaintIndex,
		structureStack,
		structureIndex: boundedStructureIndex,
		layer: layerFor(structureStack, boundedStructureIndex, adapter),
		source: adapter.read(element),
	};
}

export function rectFor(element: Element): UiReferenceRect {
	const rect = element.getBoundingClientRect();
	return {
		x: Math.round(rect.x * 100) / 100,
		y: Math.round(rect.y * 100) / 100,
		width: Math.round(rect.width * 100) / 100,
		height: Math.round(rect.height * 100) / 100,
	};
}

export function boundaryFor(element: Element): UiReferenceBoundary {
	const root = element.getRootNode();
	return root instanceof ShadowRoot ? 'open-shadow' : 'document';
}

export function routeFor(window: Window): string {
	return window.location.pathname;
}

export function isEditableEventTarget(target: EventTarget | null): boolean {
	if (!(target instanceof Element)) return false;
	const tagName = target.tagName.toLowerCase();
	return (
		tagName === 'input' ||
		tagName === 'textarea' ||
		tagName === 'select' ||
		target.hasAttribute('contenteditable')
	);
}
