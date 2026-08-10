#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { dirname, join, parse, resolve } from 'node:path';
import {
	matchSourceAddress,
	normalizeSourceAddress,
	sourceKeyFor,
} from '../dist/sourceAddresses.js';
import { installCallsignSkill } from '../scripts/install-skill.mjs';

const CONFIG_PATH = join('.callsign', 'config.json');

async function findProject(start) {
	let current = resolve(start);
	const root = parse(current).root;
	while (true) {
		try {
			const configFile = join(current, CONFIG_PATH);
			const config = JSON.parse(await readFile(configFile, 'utf8'));
			return { projectRoot: current, config };
		} catch (error) {
			if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
				throw error;
			}
		}
		if (current === root) break;
		current = dirname(current);
	}
	throw new Error('No .callsign/config.json found from the current directory.');
}

function validateSession(session) {
	if (!session || typeof session !== 'object') throw new Error('Invalid Callsign session.');
	if (session.schemaVersion !== 2) throw new Error('Unsupported Callsign session schema.');
	if (!Array.isArray(session.targets)) throw new Error('Callsign targets are missing.');
	if (!session.bridge || typeof session.bridge !== 'object') {
		throw new Error('Callsign bridge descriptor is missing.');
	}
	return session;
}

function validateSourceIndex(index) {
	if (!index || typeof index !== 'object') throw new Error('Invalid UI source address index.');
	if (index.schemaVersion !== 1) throw new Error('Unsupported UI source index schema.');
	if (!index.sourceByAddress || typeof index.sourceByAddress !== 'object') {
		throw new Error('UI source address reverse index is missing.');
	}
	return index;
}

async function readRuntime(projectRoot, config) {
	if (typeof config.runtimeFile !== 'string') return null;
	const sessionFile = resolve(projectRoot, config.runtimeFile);
	try {
		const session = validateSession(JSON.parse(await readFile(sessionFile, 'utf8')));
		return { sessionFile, session };
	} catch (error) {
		if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
		throw error;
	}

}

async function readProjectState() {
	const { projectRoot, config } = await findProject(process.cwd());
	if (typeof config.sourceIndexFile !== 'string') {
		throw new Error('Callsign sourceIndexFile configuration is missing.');
	}
	const sourceIndexFile = resolve(projectRoot, config.sourceIndexFile);
	const sourceIndex = validateSourceIndex(
		JSON.parse(await readFile(sourceIndexFile, 'utf8')),
	);
	const runtime = await readRuntime(projectRoot, config);
	return { projectRoot, sourceIndexFile, sourceIndex, runtime };
}

function handleArgument(args) {
	return args.filter((value) => value !== '--json').join(' ').trim();
}

function resolveSource(sourceIndex, phrase) {
	const normalized = normalizeSourceAddress(phrase);
	const exact = sourceIndex.sourceByAddress[normalized];
	if (exact) {
		return { status: 'resolved', address: normalized, source: exact, recovered: false };
	}
	const match = matchSourceAddress(phrase, Object.keys(sourceIndex.sourceByAddress));
	if (match.status !== 'resolved') return match;
	const source = sourceIndex.sourceByAddress[match.address];
	if (!source) return { status: 'not-found' };
	return { status: 'resolved', address: match.address, source, recovered: match.recovered };
}

async function acknowledge(session, targetId) {
	const bridge = session.bridge;
	if (
		typeof bridge.origin !== 'string' ||
		typeof bridge.acknowledgeEndpoint !== 'string' ||
		typeof bridge.sessionToken !== 'string'
	) {
		return false;
	}
	const endpoint = new URL(bridge.acknowledgeEndpoint, bridge.origin);
	const request = endpoint.protocol === 'https:'
		? (await import('node:https')).request
		: httpRequest;
	return new Promise((resolveAcknowledgement) => {
		const operation = request(endpoint, {
			method: 'POST',
			headers: {
				'content-type': 'text/plain; charset=utf-8',
				'content-length': Buffer.byteLength(targetId),
				'x-callsign-token': bridge.sessionToken,
			},
		}, (response) => {
			response.resume();
			response.once('end', () => {
				resolveAcknowledgement(
					response.statusCode !== undefined && response.statusCode >= 200
						&& response.statusCode < 300,
				);
			});
		});
		operation.once('error', () => resolveAcknowledgement(false));
		operation.end(targetId);
	});
}

function print(value) {
	process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

async function main() {
	const [command = 'status', ...args] = process.argv.slice(2);
	if (command === 'install-skill') {
		print(await installCallsignSkill(process.cwd(), {
			force: args.includes('--force'),
		}));
		return;
	}
	const { projectRoot, sourceIndexFile, sourceIndex, runtime } = await readProjectState();
	const session = runtime?.session ?? null;

	if (command === 'status') {
		print({
			status: session?.active ? 'active' : 'offline',
			projectRoot,
			sourceIndexFile,
			addressVersion: sourceIndex.addressVersion,
			sourceCount: Object.keys(sourceIndex.sourceByAddress).length,
			reviewSessionId: session?.reviewSessionId ?? null,
			route: session?.route ?? null,
			liveTargetCount: session?.targets.length ?? 0,
			updatedAt: session?.updatedAt ?? null,
		});
		return;
	}

	if (command === 'recent') {
		const byId = new Map(session?.targets.map((target) => [target.targetId, target]) ?? []);
		print({
			status: 'resolved',
			targets: session?.recentTargetIds
				.map((targetId) => byId.get(targetId)).filter(Boolean) ?? [],
		});
		return;
	}

	if (command !== 'resolve' && command !== 'acknowledge') {
		throw new Error(`Unknown callsign command: ${command}`);
	}
	const phrase = handleArgument(args);
	if (!phrase) throw new Error(`${command} requires a three-word handle.`);
	const result = resolveSource(sourceIndex, phrase);
	if (result.status !== 'resolved') {
		print(result);
		process.exitCode = 2;
		return;
	}

	const liveTargets = session?.targets.filter(
		(target) => target.source?.address === result.address,
	) ?? [];
	const recentTarget = session?.recentTargetIds
		.map((targetId) => liveTargets.find((target) => target.targetId === targetId))
		.find(Boolean);
	const acknowledged = session && recentTarget
		? await acknowledge(session, recentTarget.targetId)
		: false;
	print({
		status: 'resolved',
		recovered: result.recovered,
		acknowledged,
		address: result.address,
		source: {
			sourceKey: sourceKeyFor(result.source),
			address: result.address,
			source: result.source,
		},
		liveTargets,
	});
}

main().catch((error) => {
	const message = error instanceof Error ? error.message : 'Callsign command failed.';
	print({ status: 'error', message });
	process.exitCode = 1;
});
