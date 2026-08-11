import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import type { UiSourceAddressIndex } from './sourceAddresses.js';

const VIRTUAL_MODULE_ID = 'virtual:callsign-config';
const RESOLVED_VIRTUAL_MODULE_ID = '\0virtual:callsign-config';
const SESSION_ENDPOINT = '/__callsign/session';
const ACKNOWLEDGE_ENDPOINT = '/__callsign/acknowledge';
const MAX_SESSION_BYTES = 256 * 1024;
const MAX_TARGET_ID_BYTES = 2 * 1024;

export interface CallsignVitePluginOptions {
	readonly projectId: string;
	readonly projectRoot: string;
	readonly sourceRoot?: string;
	readonly sourceIndexFile?: string;
	readonly runtimeFile?: string;
	readonly buildSourceIndex?: (changedFile?: string) => Promise<UiSourceAddressIndex>;
	readonly clientModuleId?: string;
	readonly handlesFile?: (file: string) => boolean;
	readonly instrumentSource?: (source: string, file: string) => string | null;
}

function send(response: ServerResponse, status: number, body: string): void {
	response.statusCode = status;
	response.setHeader('content-type', 'text/plain; charset=utf-8');
	response.end(body);
}

function readBody(request: IncomingMessage, maximumBytes: number): Promise<string> {
	return new Promise((resolveBody, rejectBody) => {
		const chunks: Buffer[] = [];
		let size = 0;
		request.on('data', (chunk: Buffer) => {
			size += chunk.byteLength;
			if (size > maximumBytes) {
				rejectBody(new Error('payload-too-large'));
				request.destroy();
				return;
			}
			chunks.push(chunk);
		});
		request.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
		request.on('error', rejectBody);
	});
}

async function writeAtomic(file: string, body: string): Promise<void> {
	await mkdir(dirname(file), { recursive: true });
	const temporaryFile = `${file}.${randomUUID()}.tmp`;
	await writeFile(temporaryFile, body, 'utf8');
	await rename(temporaryFile, file);
}

function hasValidToken(request: IncomingMessage, token: string): boolean {
	return request.headers['x-callsign-token'] === token;
}

function configureMiddleware(
	server: ViteDevServer,
	runtimeFile: string,
	token: string,
): void {
	server.middlewares.use(async (request, response, next) => {
		const path = request.url?.split('?')[0];
		const isSession = path === SESSION_ENDPOINT;
		const isAcknowledgement = path === ACKNOWLEDGE_ENDPOINT;
		if (!isSession && !isAcknowledgement) {
			next();
			return;
		}
		if (request.method !== 'POST') {
			send(response, 405, 'method-not-allowed');
			return;
		}
		if (!hasValidToken(request, token)) {
			send(response, 403, 'invalid-session-token');
			return;
		}

		try {
			if (isSession) {
				if (!request.headers['content-type']?.startsWith('application/json')) {
					send(response, 415, 'application-json-required');
					return;
				}
				const body = await readBody(request, MAX_SESSION_BYTES);
				JSON.parse(body);
				await writeAtomic(runtimeFile, body);
				send(response, 204, '');
				return;
			}

			const targetId = await readBody(request, MAX_TARGET_ID_BYTES);
			if (targetId.length === 0) {
				send(response, 400, 'target-id-required');
				return;
			}
			server.ws.send({
				type: 'custom',
				event: 'callsign:acknowledge',
				data: { targetId },
			});
			send(response, 204, '');
		} catch (error) {
			const status = error instanceof Error && error.message === 'payload-too-large'
				? 413
				: 400;
			send(response, status, status === 413 ? 'payload-too-large' : 'invalid-payload');
		}
	});
}

export function callsignVitePlugin(
	options: CallsignVitePluginOptions,
): Plugin {
	const token = randomUUID();
	const buildRevision = randomUUID();
	let sourceIndex: UiSourceAddressIndex | null = null;
	let development = false;
	const runtimeFile = resolve(
		options.projectRoot,
		options.runtimeFile ?? '.callsign/runtime/active.json',
	);
	const sourceIndexFile = resolve(
		options.projectRoot,
		options.sourceIndexFile ?? '.callsign/source-index.json',
	);
	const clientConfig = (): string => JSON.stringify({
		projectId: options.projectId,
		projectRoot: options.projectRoot,
		sourceRoot: options.sourceRoot ?? options.projectRoot,
		buildRevision,
		sessionToken: token,
		sessionEndpoint: SESSION_ENDPOINT,
		acknowledgeEndpoint: ACKNOWLEDGE_ENDPOINT,
		addressBySourceKey: sourceIndex?.addressBySourceKey ?? {},
	});
	const rebuildSourceIndex = async (changedFile?: string): Promise<void> => {
		if (!options.buildSourceIndex) return;
		sourceIndex = await options.buildSourceIndex(changedFile);
		await writeAtomic(sourceIndexFile, JSON.stringify({
			schemaVersion: sourceIndex.schemaVersion,
			projectId: sourceIndex.projectId,
			addressVersion: sourceIndex.addressVersion,
			addressSalt: sourceIndex.addressSalt,
			sourceByAddress: sourceIndex.sourceByAddress,
		}, null, 2));
	};

	return {
		name: 'callsign-development-bridge',
		enforce: 'pre',
		config() {
			return {
				optimizeDeps: {
					exclude: options.clientModuleId ? [options.clientModuleId] : [],
				},
			};
		},
		async configResolved(config) {
			development = config.command === 'serve';
			if (development) await rebuildSourceIndex();
		},
		resolveId(id) {
			return id === VIRTUAL_MODULE_ID ? RESOLVED_VIRTUAL_MODULE_ID : null;
		},
		load(id) {
			return id === RESOLVED_VIRTUAL_MODULE_ID
				? `export default ${clientConfig()};`
				: null;
		},
		transform(source, id) {
			if (!development || !options.instrumentSource) return null;
			const file = id.split('?')[0] ?? id;
			if (options.handlesFile && !options.handlesFile(file)) return null;
			const code = options.instrumentSource(source, file);
			return code === null ? null : { code, map: null };
		},
		async handleHotUpdate(context) {
			if (!development || (options.handlesFile && !options.handlesFile(context.file))) return;
			await rebuildSourceIndex(context.file);
			context.server.ws.send({
				type: 'custom',
				event: 'callsign:source-index',
				data: { addressBySourceKey: sourceIndex?.addressBySourceKey ?? {} },
			});
		},
		configureServer(server) {
			configureMiddleware(server, runtimeFile, token);
			server.httpServer?.once('close', () => {
				void rm(runtimeFile, { force: true }).catch(() => undefined);
			});
		},
	};
}
