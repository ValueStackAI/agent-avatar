import {
	AVATAR_CATALOG,
	AVATAR_STYLES,
	analyzeAvatarImage,
	normalizeDescriptor,
	registerAvatarElement,
} from '/packages/web/src/index.js';

registerAvatarElement();

const hero = document.getElementById('hero');
const mirrors = ['sz-80', 'sz-64', 'sz-40'].map((id) => document.getElementById(id));
const allAvatars = [hero, ...mirrors];
const statusLine = document.getElementById('status-line');
const statusMeta = document.getElementById('status-meta');
const eventLog = document.getElementById('event-log');
const descriptorJson = document.getElementById('descriptor-json');
const bubble = document.getElementById('message-bubble');
const composer = document.getElementById('composer-input');
const puppetControls = document.getElementById('puppet-controls');
const inspectLayersBtn = document.getElementById('inspect-layers');
const imageControls = document.getElementById('image-controls');
const imageFileInput = document.getElementById('image-file');
const rigSmartBtn = document.getElementById('rig-smart');
const rigMeshBtn = document.getElementById('rig-mesh');
const rigStatus = document.getElementById('rig-status');
const themeLightBtn = document.getElementById('theme-light');
const themeDarkBtn = document.getElementById('theme-dark');

hero.setAnchors({ message: bubble, composer });

const BEHAVIOURS = [
	{ id: 'idle', label: 'Idle', kind: 'activity' },
	{ id: 'reading', label: 'Reading', kind: 'activity' },
	{ id: 'thinking', label: 'Thinking', kind: 'activity' },
	{ id: 'searching', label: 'Searching', kind: 'activity' },
	{ id: 'tools', label: 'Tools', kind: 'activity' },
	{ id: 'waiting', label: 'Waiting', kind: 'activity' },
	{ id: 'done', label: 'Done', kind: 'activity' },
	{ id: 'nudge', label: 'Nudge', kind: 'activity' },
	{ id: 'dormant', label: 'Sleep', kind: 'activity' },
	{ id: 'error', label: 'Error', kind: 'activity' },
	{ id: 'happy', label: 'Happy', kind: 'affect' },
	{ id: 'surprised', label: 'Surprised', kind: 'affect' },
	{ id: 'confused', label: 'Confused', kind: 'affect' },
];

const state = {
	kind: 'puppet',
	style: 'live',
	activeBehaviour: 'tools',
	imageUrl: null,
	detectedRig: null,
	useSmartRig: true,
	puppetRig: null,
	inspectLayers: false,
};
let activeStream = null;
let typingTimer = 0;

const renderDescriptor = () => {
	puppetControls.style.display = state.kind === 'puppet' ? 'flex' : 'none';
	imageControls.style.display = state.kind === 'image' ? 'flex' : 'none';
	const rig =
		state.kind === 'image' && state.detectedRig
			? state.useSmartRig
				? state.detectedRig
				: { groundY: state.detectedRig.groundY, accent: state.detectedRig.accent }
			: null;
	const desc = normalizeDescriptor({
		kind: state.kind,
		style: state.style,
		imageUrl: state.kind === 'image' ? state.imageUrl : null,
		imageRig: rig,
		puppet: state.kind === 'puppet' ? state.puppetRig : null,
	});
	const previewDesc = desc.imageUrl?.startsWith('data:')
		? { ...desc, imageUrl: '<uploaded-data-url>' }
		: desc;
	descriptorJson.textContent = JSON.stringify(previewDesc, null, 2);
	for (const av of allAvatars) {
		av.setDescriptor(desc);
		av.setInspectLayers?.(state.inspectLayers);
	}
	hero.setAnchors({ message: bubble, composer });
};

const appendLog = (ev) => {
	const row = document.createElement('div');
	const t = String(ev.type || '');
	row.className = `log-row${t === 'CUSTOM' ? ' custom' : t === 'RUN_ERROR' ? ' err' : ''}`;
	row.textContent = JSON.stringify(ev);
	eventLog.prepend(row);
	while (eventLog.children.length > 30) eventLog.lastChild.remove();
};

const setActiveBtn = (container, id) => {
	for (const b of container.querySelectorAll('button')) {
		b.classList.toggle('active', b.dataset.id === id);
	}
};

const avatarGrid = document.getElementById('avatar-grid');
for (const item of AVATAR_CATALOG) {
	const b = document.createElement('button');
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.kind = item.id;
		setActiveBtn(avatarGrid, item.id);
		renderDescriptor();
	};
	avatarGrid.appendChild(b);
}

const styleGrid = document.getElementById('style-grid');
for (const item of AVATAR_STYLES) {
	const b = document.createElement('button');
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.style = item.id;
		setActiveBtn(styleGrid, item.id);
		renderDescriptor();
	};
	styleGrid.appendChild(b);
}

const behaviourGrid = document.getElementById('behaviour-grid');
for (const item of BEHAVIOURS) {
	const b = document.createElement('button');
	b.className = item.id === 'nudge' ? 'btn accent' : 'btn';
	b.dataset.id = item.id;
	b.textContent = item.label;
	b.onclick = () => {
		activeStream?.abort();
		state.activeBehaviour = item.id;
		setActiveBtn(behaviourGrid, item.id);
		if (item.kind === 'affect') {
			for (const av of allAvatars) av.triggerAffect(item.id);
			statusMeta.textContent = `Affect overlay: ${item.label}`;
		} else {
			for (const av of allAvatars) av.setActivity(item.id);
			statusMeta.textContent = `Activity: ${item.label}`;
		}
	};
	behaviourGrid.appendChild(b);
}

inspectLayersBtn.onclick = () => {
	state.inspectLayers = !state.inspectLayers;
	inspectLayersBtn.classList.toggle('active', state.inspectLayers);
	for (const av of allAvatars) av.setInspectLayers?.(state.inspectLayers);
};

imageFileInput.addEventListener('change', async (ev) => {
	const file = ev.target.files?.[0];
	if (!file) return;
	rigStatus.textContent = 'Analyzing feet, visor, and props...';
	const reader = new FileReader();
	reader.onload = async () => {
		state.imageUrl = String(reader.result);
		state.detectedRig = await analyzeAvatarImage(state.imageUrl);
		const parts = ['grounded mesh'];
		if (state.detectedRig.visor) parts.push('live visor');
		if (state.detectedRig.holo) parts.push('floating prop');
		rigStatus.textContent = `Detected: ${parts.join(' · ')} (${state.detectedRig.accent || '#22d3ee'})`;
		renderDescriptor();
	};
	reader.readAsDataURL(file);
});

rigSmartBtn.onclick = () => {
	state.useSmartRig = true;
	rigSmartBtn.classList.add('active');
	rigMeshBtn.classList.remove('active');
	renderDescriptor();
};

rigMeshBtn.onclick = () => {
	state.useSmartRig = false;
	rigMeshBtn.classList.add('active');
	rigSmartBtn.classList.remove('active');
	renderDescriptor();
};

const applyStageTheme = (isLight) => {
	document.body.classList.toggle('light-stage', isLight);
	themeLightBtn.classList.toggle('active', isLight);
	themeDarkBtn.classList.toggle('active', !isLight);
	for (const av of allAvatars) av.setAttribute('theme', isLight ? 'light' : 'dark');
};
themeLightBtn.onclick = () => applyStageTheme(true);
themeDarkBtn.onclick = () => applyStageTheme(false);

const runScenario = async (scenario) => {
	activeStream?.abort();
	eventLog.innerHTML = '';
	statusMeta.textContent = `Streaming AG-UI scenario: ${scenario}...`;
	const ctrl = new AbortController();
	activeStream = ctrl;
	try {
		const res = await fetch(`/api/demo-agui?scenario=${encodeURIComponent(scenario)}`, {
			headers: { Accept: 'text/event-stream' },
			signal: ctrl.signal,
		});
		const reader = res.body.getReader();
		const dec = new TextDecoder();
		let buf = '';
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			buf += dec.decode(value, { stream: true });
			const parts = buf.split(/\r?\n\r?\n/);
			buf = parts.pop() || '';
			for (const block of parts) {
				const raw = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
				if (!raw || raw === '[DONE]') continue;
				const ev = JSON.parse(raw);
				appendLog(ev);
				for (const av of allAvatars) av.handleAgUiEvent(ev);
				statusMeta.textContent = `Live AG-UI event: ${ev.type}${ev.toolCallName ? ` (${ev.toolCallName})` : ev.name ? ` (${ev.name})` : ''}`;
			}
		}
	} catch (err) {
		if (err?.name !== 'AbortError') statusMeta.textContent = `Stream error: ${err.message}`;
	}
};

document.getElementById('play-turn').onclick = () => runScenario('turn');
document.getElementById('play-wait').onclick = () => runScenario('waiting');
document.getElementById('play-error').onclick = () => runScenario('error');

composer.addEventListener('input', () => {
	for (const av of allAvatars) {
		av.setActivity('reading');
		av.setAttention('composer');
		av.pulse('typing');
	}
	statusMeta.textContent = 'Reading user input (attention -> composer)';
	clearTimeout(typingTimer);
	typingTimer = setTimeout(() => {
		for (const av of allAvatars) {
			av.setActivity('idle');
			av.setAttention(null);
		}
		statusMeta.textContent = 'Idle';
	}, 1100);
});

setActiveBtn(avatarGrid, state.kind);
setActiveBtn(styleGrid, state.style);
setActiveBtn(behaviourGrid, state.activeBehaviour);

fetch('/studio/assets/gen/rig.json')
	.then((r) => r.json())
	.then((rig) => {
		state.puppetRig = rig;
		renderDescriptor();
		for (const av of allAvatars) av.setActivity(state.activeBehaviour);
	});
