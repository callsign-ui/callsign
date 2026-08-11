import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { createServer } from 'vite';
import { callsign as callsignReact } from '@callsign-ui/callsign/react/vite';
import { callsign as callsignSvelte } from '@callsign-ui/callsign/svelte/vite';
import { callsign as callsignVue } from '@callsign-ui/callsign/vue/vite';

const root = dirname(fileURLToPath(import.meta.url));
const basePort = Number(process.env['CALLSIGN_EXAMPLE_BASE_PORT'] ?? '4300');
if (!Number.isInteger(basePort) || basePort < 1024 || basePort > 65532) {
	throw new Error('CALLSIGN_EXAMPLE_BASE_PORT must reserve four valid consecutive ports.');
}
const ports = {
	shell: basePort,
	svelte: basePort + 1,
	react: basePort + 2,
	vue: basePort + 3,
};

async function configFor(framework) {
	const projectRoot = join(root, framework);
	const config = JSON.parse(await readFile(join(projectRoot, '.callsign/config.json'), 'utf8'));
	return {
		...config,
		projectRoot,
		sourceRoot: join(projectRoot, 'src'),
		...(framework === 'svelte' ? { runtimeSourceRoot: join(root, '../..') } : {}),
	};
}

async function frameworkServer(framework, port, callsign, frameworkPlugin) {
	const options = await configFor(framework);
	const server = await createServer({
		root: options.projectRoot,
		cacheDir: join(options.projectRoot, '.callsign/vite-cache'),
		plugins: [callsign(options), frameworkPlugin()],
		server: { host: '127.0.0.1', port, strictPort: true },
	});
	await server.listen();
	return server;
}

const servers = await Promise.all([
	createServer({
		root,
		define: { __CALLSIGN_FRAMEWORK_PORTS__: JSON.stringify(ports) },
		server: { host: '127.0.0.1', port: ports.shell, strictPort: true },
	}),
	frameworkServer('svelte', ports.svelte, callsignSvelte, svelte),
	frameworkServer('react', ports.react, callsignReact, react),
	frameworkServer('vue', ports.vue, callsignVue, vue),
]);
await servers[0].listen();

process.stdout.write(`Callsign framework example: http://127.0.0.1:${ports.shell}/\n`);

await new Promise((resolveShutdown) => {
	process.once('SIGINT', resolveShutdown);
	process.once('SIGTERM', resolveShutdown);
});
await Promise.all(servers.map((server) => server.close()));
