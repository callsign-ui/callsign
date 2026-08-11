import { mount } from 'svelte';
import App from './App.svelte';
import '../../shared.css';

mount(App, { target: document.getElementById('app')! });

if (import.meta.env.DEV) {
	void import('@callsign-ui/callsign/svelte').then(({ startCallsignInspector }) => {
		startCallsignInspector();
		document.documentElement.dataset.callsignReady = 'true';
	});
}
