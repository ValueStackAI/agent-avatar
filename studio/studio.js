import {
	AVATAR_CATALOG,
	AVATAR_STYLES,
	analyzeAvatarImage,
	normalizeDescriptor,
	registerAvatarElement,
} from '../packages/web/src/index.js';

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
const ingestReport = document.getElementById('ingest-report');
const dropZone = document.getElementById('drop-zone');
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

const ingestFile = async (file) => {
	if (!file) return;
	state.kind = 'image';
	setActiveBtn(avatarGrid, 'image');
	rigStatus.textContent = 'Ingesting image: checking alpha, ground line, visor, and props...';
	ingestReport.style.display = 'none';
	const reader = new FileReader();
	reader.onload = async () => {
		const dataUrl = String(reader.result);
		state.imageUrl = dataUrl;
		const img = new Image();
		await new Promise((resolve) => {
			img.onload = resolve;
			img.src = dataUrl;
		});
		const rig = await analyzeAvatarImage(img);
		state.detectedRig = rig;

		const cv = document.createElement('canvas');
		cv.width = 64;
		cv.height = 64;
		const c2 = cv.getContext('2d', { willReadFrequently: true });
		c2.drawImage(img, 0, 0, 64, 64);
		const d = c2.getImageData(0, 0, 64, 64).data;
		const cornerAlphas = [d[3], d[(63) * 4 + 3], d[(63 * 64) * 4 + 3], d[(64 * 64 - 1) * 4 + 3]];
		const hasAlphaCutout = cornerAlphas.some((a) => a < 200);

		const lines = [
			`<b>Dimensions:</b> ${img.naturalWidth} × ${img.naturalHeight}px`,
			`<b>Cutout:</b> ${hasAlphaCutout ? 'Transparent PNG/WebP ✓' : 'Solid background (needs cutout in backend ingest)'}`,
			`<b>Ground anchor:</b> y = ${Math.round((rig.groundY ?? 0.88) * 100)}%`,
			`<b>Accent color:</b> <span style="display:inline-block;width:9px;height:9px;border-radius:99px;background:${rig.accent || '#22d3ee'};vertical-align:middle;margin-right:4px"></span>${rig.accent || '#22d3ee'}`,
			`<b>Visor / screen:</b> ${rig.visor ? `Detected (${Math.round(rig.visor.cx * 100)}%, ${Math.round(rig.visor.cy * 100)}%) ✓` : 'None detected (mesh-only face)'}`,
			`<b>Floating prop:</b> ${rig.holo ? 'Detected ✓' : 'None detected'}`,
			`<b>Limb separation:</b> Single-layer right now — backend AI decomposition splits arms &amp; held props into a puppet rig (see Articulated puppet).`,
		];
		ingestReport.innerHTML = lines.join('<br>');
		ingestReport.style.display = 'block';
		rigStatus.textContent = 'Assessment complete — live preview active.';
		renderDescriptor();
	};
	reader.readAsDataURL(file);
};

imageFileInput.addEventListener('change', (ev) => ingestFile(ev.target.files?.[0]));
dropZone.addEventListener('dragover', (ev) => {
	ev.preventDefault();
	dropZone.style.filter = 'brightness(1.12)';
});
dropZone.addEventListener('dragleave', () => {
	dropZone.style.filter = '';
});
dropZone.addEventListener('drop', (ev) => {
	ev.preventDefault();
	dropZone.style.filter = '';
	ingestFile(ev.dataTransfer?.files?.[0]);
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

const DEMO_SCENARIOS = {
	turn: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-1', runId: 'run-1' }],
		[450, { type: 'REASONING_START' }],
		[1500, { type: 'TOOL_CALL_START', toolCallId: 'tc_1', toolCallName: 'web_search' }],
		[1900, { type: 'TOOL_CALL_END', toolCallId: 'tc_1' }],
		[2200, { type: 'TOOL_CALL_START', toolCallId: 'tc_2', toolCallName: 'run_sql_query' }],
		[1800, { type: 'TOOL_CALL_END', toolCallId: 'tc_2' }],
		[400, { type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'surprised', intensity: 0.9, ttlMs: 1400 } }],
		[1200, { type: 'TEXT_MESSAGE_CONTENT', delta: 'Found a 38% drop in latency after indexing.' }],
		[650, { type: 'RUN_FINISHED', threadId: 'demo-1', runId: 'run-1' }],
	],
	waiting: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-2', runId: 'run-2' }],
		[1100, { type: 'TOOL_CALL_START', toolCallId: 'tc_3', toolCallName: 'prepare_deployment' }],
		[1300, { type: 'TOOL_CALL_END', toolCallId: 'tc_3' }],
		[500, { type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'confused', intensity: 0.8, ttlMs: 1600 } }],
		[1300, { type: 'RUN_FINISHED', threadId: 'demo-2', runId: 'run-2', result: { awaitingUserInput: true } }],
		[2200, { type: 'CUSTOM', name: 'avatar.activity', value: { activity: 'nudge', reason: 'awaiting_reply' } }],
	],
	error: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-3', runId: 'run-3' }],
		[1000, { type: 'TOOL_CALL_START', toolCallId: 'tc_4', toolCallName: 'fetch_records' }],
		[1300, { type: 'RUN_ERROR', message: 'Upstream API timed out after 30s' }],
	],
};

const runScenario = async (scenario) => {
	activeStream?.abort();
	eventLog.innerHTML = '';
	statusMeta.textContent = `Streaming AG-UI scenario: ${scenario}...`;
	const ctrl = new AbortController();
	activeStream = ctrl;
	const steps = DEMO_SCENARIOS[scenario] || DEMO_SCENARIOS.turn;
	for (const [delayMs, ev] of steps) {
		if (ctrl.signal.aborted) return;
		if (delayMs > 0) {
			await new Promise((resolve) => setTimeout(resolve, delayMs));
		}
		if (ctrl.signal.aborted) return;
		appendLog(ev);
		for (const av of allAvatars) av.handleAgUiEvent(ev);
		statusMeta.textContent = `Live AG-UI event: ${ev.type}${ev.toolCallName ? ` (${ev.toolCallName})` : ev.name ? ` (${ev.name})` : ''}`;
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

fetch('./assets/gen/rig.json')
	.then((r) => r.json())
	.then((rig) => {
		state.puppetRig = rig;
		renderDescriptor();
		for (const av of allAvatars) av.setActivity(state.activeBehaviour);
	});
