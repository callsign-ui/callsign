declare module 'virtual:callsign-config' {
	interface CallsignVirtualConfig {
		readonly projectId: string;
		readonly projectRoot: string;
		readonly sourceRoot: string;
		readonly buildRevision: string;
		readonly sessionToken: string;
		readonly sessionEndpoint: string;
		readonly acknowledgeEndpoint: string;
		readonly addressBySourceKey: Readonly<Record<string, string>>;
	}

	const config: CallsignVirtualConfig;
	export default config;
}
