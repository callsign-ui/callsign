import { createApp } from 'vue';
import App from './App.vue';
import '../../shared.css';

createApp(App).mount('#app');

if (import.meta.env.DEV) {
	void import('@callsign-ui/callsign/vue').then(({ startCallsignInspector }) => {
		startCallsignInspector();
		document.documentElement.dataset.callsignReady = 'true';
	});
}
