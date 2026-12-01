import {
	AVATAR_CATALOG,
	AVATAR_STYLES,
	analyzeAvatarImage,
	normalizeDescriptor,
	registerAvatarElement,
} from '../packages/web/src/index.js';

registerAvatarElement();

const heroBd = document.getElementById('hero-bd');
const hero = document.getElementById('hero');
const mirrors = ['sz-80', 'sz-64', 'sz-40'].map((id) => document.getElementById(id));
const allAvatars = [heroBd, hero, ...mirrors];
const bdBubble = document.getElementById('bd-bubble');
const bubble = document.getElementById('message-bubble');
const composer = document.getElementById('composer-input');
const statusMeta = document.getElementById('status-meta');
const bdStatusMeta = document.getElementById('bd-status-meta');
const bdLiveTitle = document.getElementById('bd-live-title');
const bdSourceTitle = document.getElementById('bd-source-title');
const bdSourceImg = document.getElementById('bd-source-img');
const bdPartsList = document.getElementById('bd-parts-list');
const bdArtifactsList = document.getElementById('bd-artifacts-list');
const faceChooser = document.getElementById('face-chooser');
const bdQuickBtns = document.getElementById('bd-quick-btns');
const bdInspectBtn = document.getElementById('bd-inspect-btn');
const tabBreakdown = document.getElementById('tab-breakdown');
const tabStage = document.getElementById('tab-stage');
const viewBreakdown = document.getElementById('view-breakdown');
const viewStage = document.getElementById('view-stage');
const eventLog = document.getElementById('event-log');
const descriptorJson = document.getElementById('descriptor-json');
const customGrid = document.getElementById('custom-grid');
const customDetails = document.getElementById('custom-details');
const avatarGrid = document.getElementById('avatar-grid');
const styleSection = document.getElementById('style-section');
const styleGrid = document.getElementById('style-grid');
const behaviourGrid = document.getElementById('behaviour-grid');
const toggleIngestBtn = document.getElementById('toggle-ingest');
const ingestBox = document.getElementById('ingest-box');
const ingestNameInput = document.getElementById('ingest-name');
const ingestStatus = document.getElementById('ingest-status');
const dropZone = document.getElementById('drop-zone');
const imageFileInput = document.getElementById('image-file');
const themeLightBtn = document.getElementById('theme-light');
const themeDarkBtn = document.getElementById('theme-dark');

heroBd.setAnchors({ message: bdBubble, composer });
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

const QUICK_BEHAVIOURS = ['idle', 'thinking', 'searching', 'tools', 'done', 'confused', 'dormant', 'nudge'];

const FACE_MODES = [
	{
		id: 'original',
		name: 'Original Artwork',
		tag: 'Faithful',
		desc: 'Preserves Gen’s real 3D visor art with parallax, scan sheen, sleep dim & done glow.',
	},
	{
		id: 'liquid',
		name: 'Liquid Core',
		tag: 'Living Orb',
		desc: 'Mounts the procedural Liquid living orb directly inside Gen’s curved glass visor.',
	},
	{
		id: 'glass',
		name: 'Glass Ball Core',
		tag: 'Living Orb',
		desc: 'Mounts the procedural Glass Ball avatar live inside Gen’s visor bezel.',
	},
	{
		id: 'eyes',
		name: 'Astro Pill Eyes',
		tag: 'Expressive',
		desc: 'Sleek glowing pill eyes with smooth lid expressions, blink & cursor tracking.',
	},
	{
		id: 'hud',
		name: 'Minimal HUD',
		tag: 'Clean',
		desc: 'Hairline telemetry ring, voice bars & radar sweep — zero cartoon icons.',
	},
];

const GEN_CHARACTER_PARTS = [
	{ key: 'body', name: 'Torso & Legs', role: 'Breathing, lean, posture', thumb: './assets/gen/body.webp' },
	{ key: 'face', name: 'Visor / Face', role: 'Animatable head aperture', thumb: './assets/gen/visor-aperture.webp' },
	{ key: 'rightArm', name: 'Right Arm', role: 'Holds clipboard / tablet', thumb: './assets/gen/right-arm.webp' },
	{ key: 'leftArm', name: 'Left Arm', role: 'Taps screen & knocks bubble', thumb: './assets/gen/left-arm.webp' },
];

const GEN_ARTIFACTS = [
	{ key: 'holo', name: 'Floating Screen', role: 'Projects on Tools, off on Sleep', thumb: './assets/gen/holo.webp', toggleable: true },
	{ key: 'rightArm', name: 'Tablet / Clipboard', role: 'Held in right hand, lifts on Think', thumb: './assets/gen/right-arm.webp', toggleable: false },
];

const customAvatars = [];
const state = {
	view: 'breakdown',
	selectedType: 'custom',
	selectedCustomId: 'gen',
	proceduralKind: 'glass',
	style: 'live',
	activeBehaviour: 'idle',
	inspectLayers: false,
	faceMode: 'original',
	enabledParts: {
		body: true,
		face: true,
		rightArm: true,
		leftArm: true,
		holo: true,
	},
};
let activeStream = null;
let typingTimer = 0;

const currentCustom = () => customAvatars.find((c) => c.id === state.selectedCustomId) || null;

const setActiveBtn = (container, id) => {
	for (const b of container.querySelectorAll('button')) {
		b.classList.toggle('active', b.dataset.id === id);
	}
};

const setView = (next) => {
	state.view = next;
	const isBd = next === 'breakdown';
	tabBreakdown.classList.toggle('active', isBd);
	tabStage.classList.toggle('active', !isBd);
	viewBreakdown.classList.toggle('hidden', !isBd);
	viewStage.classList.toggle('hidden', isBd);
	requestAnimationFrame(() => {
		for (const av of allAvatars) av.syncStage?.();
	});
};
tabBreakdown.onclick = () => setView('breakdown');
tabStage.onclick = () => setView('stage');

const triggerBehaviour = (id) => {
	const item = BEHAVIOURS.find((b) => b.id === id);
	if (!item) return;
	activeStream?.abort();
	state.activeBehaviour = item.id;
	setActiveBtn(behaviourGrid, item.id);
	setActiveBtn(bdQuickBtns, item.id);
	if (item.kind === 'affect') {
		for (const av of allAvatars) av.triggerAffect(item.id);
		statusMeta.textContent = `Affect overlay: ${item.label}`;
	} else {
		for (const av of allAvatars) av.setActivity(item.id);
		statusMeta.textContent = `Activity: ${item.label}`;
	}
};

const renderBreakdownPanel = () => {
	const item = state.selectedType === 'custom' ? currentCustom() : null;
	if (!item || item.kind !== 'puppet') return;

	bdSourceTitle.textContent = `${item.name} (Original PNG)`;
	bdSourceImg.src = item.sourceUrl || item.thumbUrl;

	bdPartsList.innerHTML = '';
	for (const p of GEN_CHARACTER_PARTS) {
		const active = state.enabledParts[p.key] !== false;
		const tile = document.createElement('div');
		tile.className = `part-tile${active ? '' : ' off'}`;
		tile.innerHTML = `
			<img class="part-thumb" src="${p.thumb}" alt="${p.name}">
			<div class="part-meta">
				<div class="part-name">${p.name}</div>
				<div class="part-role">${p.role}</div>
			</div>
			<span class="pill-toggle">${active ? 'ON' : 'OFF'}</span>
		`;
		tile.onclick = () => {
			state.enabledParts = { ...state.enabledParts, [p.key]: !active };
			applyPuppetLiveOptions();
			renderBreakdownPanel();
		};
		bdPartsList.appendChild(tile);
	}

	bdArtifactsList.innerHTML = '';
	for (const a of GEN_ARTIFACTS) {
		const active = state.enabledParts[a.key] !== false;
		const tile = document.createElement('div');
		tile.className = `part-tile${active ? '' : ' off'}`;
		tile.innerHTML = `
			<img class="part-thumb" src="${a.thumb}" alt="${a.name}">
			<div class="part-meta">
				<div class="part-name">${a.name}</div>
				<div class="part-role">${a.role}</div>
			</div>
			<span class="pill-toggle">${a.toggleable ? (active ? 'ON' : 'OFF') : 'HELD'}</span>
		`;
		if (a.toggleable) {
			tile.onclick = () => {
				state.enabledParts = { ...state.enabledParts, [a.key]: !active };
				applyPuppetLiveOptions();
				renderBreakdownPanel();
			};
		}
		bdArtifactsList.appendChild(tile);
	}

	faceChooser.innerHTML = '';
	for (const fm of FACE_MODES) {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = `face-opt${state.faceMode === fm.id ? ' active' : ''}`;
		b.innerHTML = `
			<div class="face-opt-name"><span>${fm.name}</span><span class="face-tag">${fm.tag}</span></div>
			<div class="face-opt-desc">${fm.desc}</div>
		`;
		b.onclick = () => {
			state.faceMode = fm.id;
			applyPuppetLiveOptions();
			renderBreakdownPanel();
		};
		faceChooser.appendChild(b);
	}

	const faceMeta = FACE_MODES.find((f) => f.id === state.faceMode);
	const onCount = Object.values(state.enabledParts).filter(Boolean).length;
	bdLiveTitle.textContent = `${item.name} · ${faceMeta?.name || state.faceMode} face`;
	bdStatusMeta.textContent = `Face: ${faceMeta?.name || state.faceMode} · ${onCount}/5 animated parts enabled`;
	bdInspectBtn.classList.toggle('active', state.inspectLayers);
};

const applyPuppetLiveOptions = () => {
	const opts = {
		faceMode: state.faceMode,
		enabledParts: { ...state.enabledParts },
		inspectLayers: state.inspectLayers,
	};
	for (const av of allAvatars) av.setPuppetOptions?.(opts);
};

bdInspectBtn.onclick = () => {
	state.inspectLayers = !state.inspectLayers;
	applyPuppetLiveOptions();
	renderBreakdownPanel();
};

const renderCustomList = () => {
	customGrid.innerHTML = '';
	for (const item of customAvatars) {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'btn custom-chip';
		b.dataset.id = item.id;
		const thumb = document.createElement('img');
		thumb.className = 'custom-thumb';
		thumb.src = item.thumbUrl;
		thumb.alt = item.name;
		const nameWrap = document.createElement('div');
		nameWrap.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column';
		const nameEl = document.createElement('span');
		nameEl.className = 'custom-name';
		nameEl.textContent = item.name;
		const tagEl = document.createElement('span');
		tagEl.className = 'custom-tag';
		tagEl.textContent = item.kind === 'puppet' ? 'Decomposed' : 'Single layer';
		nameWrap.appendChild(nameEl);
		nameWrap.appendChild(tagEl);
		b.appendChild(thumb);
		b.appendChild(nameWrap);
		b.onclick = () => {
			state.selectedType = 'custom';
			state.selectedCustomId = item.id;
			if (item.kind === 'puppet') setView('breakdown');
			else setView('stage');
			renderAll();
		};
		customGrid.appendChild(b);
	}
};

const renderCustomDetails = () => {
	const item = state.selectedType === 'custom' ? currentCustom() : null;
	if (!item || item.kind === 'puppet') {
		customDetails.style.display = 'none';
		customDetails.innerHTML = '';
		return;
	}
	customDetails.style.display = 'flex';
	customDetails.innerHTML = '';

	const row = document.createElement('div');
	row.className = 'grid-2';
	const smartBtn = document.createElement('button');
	smartBtn.type = 'button';
	smartBtn.className = `btn${item.useSmartRig ? ' active' : ''}`;
	smartBtn.textContent = 'Auto-rig';
	smartBtn.onclick = () => {
		item.useSmartRig = true;
		renderAll();
	};
	const meshBtn = document.createElement('button');
	meshBtn.type = 'button';
	meshBtn.className = `btn${!item.useSmartRig ? ' active' : ''}`;
	meshBtn.textContent = 'Mesh only';
	meshBtn.onclick = () => {
		item.useSmartRig = false;
		renderAll();
	};
	row.appendChild(smartBtn);
	row.appendChild(meshBtn);
	customDetails.appendChild(row);

	if (item.reportHtml) {
		const card = document.createElement('div');
		card.className = 'report-card';
		card.innerHTML = item.reportHtml;
		customDetails.appendChild(card);
	}
};

const renderAll = () => {
	const isCustom = state.selectedType === 'custom' && !!currentCustom();
	const isPuppet = isCustom && currentCustom().kind === 'puppet';
	styleSection.style.display = isCustom ? 'none' : 'block';
	tabBreakdown.style.display = isPuppet ? 'inline-block' : 'none';
	if (!isPuppet && state.view === 'breakdown') setView('stage');

	setActiveBtn(customGrid, isCustom ? state.selectedCustomId : '');
	setActiveBtn(avatarGrid, isCustom ? '' : state.proceduralKind);
	setActiveBtn(styleGrid, state.style);
	renderCustomDetails();
	renderBreakdownPanel();

	let desc;
	if (isCustom) {
		const item = currentCustom();
		if (item.kind === 'puppet') {
			desc = normalizeDescriptor({
				kind: 'puppet',
				puppet: {
					...item.puppet,
					faceMode: state.faceMode,
					enabledParts: { ...state.enabledParts },
				},
			});
			statusMeta.textContent = `${item.name} · decomposed puppet (${state.faceMode} face)`;
		} else {
			const rig = item.detectedRig
				? item.useSmartRig
					? item.detectedRig
					: { groundY: item.detectedRig.groundY, accent: item.detectedRig.accent }
				: null;
			desc = normalizeDescriptor({ kind: 'image', imageUrl: item.imageUrl, imageRig: rig });
			statusMeta.textContent = `${item.name} · uploaded image (${item.useSmartRig ? 'auto-rig' : 'mesh only'})`;
		}
	} else {
		desc = normalizeDescriptor({ kind: state.proceduralKind, style: state.style });
		const meta = AVATAR_CATALOG.find((a) => a.id === state.proceduralKind);
		statusMeta.textContent = `${meta?.name || state.proceduralKind} · ${state.style} (@agent-avatar/web)`;
	}

	const previewDesc = desc.imageUrl?.startsWith('data:')
		? { ...desc, imageUrl: '<uploaded-data-url>' }
		: desc;
	descriptorJson.textContent = JSON.stringify(previewDesc, null, 2);

	for (const av of allAvatars) {
		av.setDescriptor(desc);
		av.setPuppetOptions?.({
			faceMode: state.faceMode,
			enabledParts: { ...state.enabledParts },
			inspectLayers: state.inspectLayers,
		});
		av.setActivity(state.activeBehaviour);
	}
	heroBd.setAnchors({ message: bdBubble, composer });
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

for (const item of AVATAR_CATALOG) {
	const b = document.createElement('button');
	b.type = 'button';
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.selectedType = 'procedural';
		state.proceduralKind = item.id;
		setView('stage');
		renderAll();
	};
	avatarGrid.appendChild(b);
}

for (const item of AVATAR_STYLES) {
	const b = document.createElement('button');
	b.type = 'button';
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.style = item.id;
		renderAll();
	};
	styleGrid.appendChild(b);
}

for (const item of BEHAVIOURS) {
	const b = document.createElement('button');
	b.type = 'button';
	b.className = item.id === 'nudge' ? 'btn accent' : 'btn';
	b.dataset.id = item.id;
	b.textContent = item.label;
	b.onclick = () => triggerBehaviour(item.id);
	behaviourGrid.appendChild(b);
}

for (const id of QUICK_BEHAVIOURS) {
	const item = BEHAVIOURS.find((b) => b.id === id);
	if (!item) continue;
	const b = document.createElement('button');
	b.type = 'button';
	b.className = id === 'nudge' ? 'qbtn accent' : 'qbtn';
	b.dataset.id = id;
	b.textContent = item.label;
	b.onclick = () => triggerBehaviour(id);
	bdQuickBtns.appendChild(b);
}

toggleIngestBtn.onclick = () => {
	const open = !ingestBox.classList.contains('open');
	ingestBox.classList.toggle('open', open);
	toggleIngestBtn.textContent = open ? 'Close' : '+ Upload';
};

const ingestFile = async (file) => {
	if (!file) return;
	const fallbackName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Uploaded';
	const name = ingestNameInput.value.trim() || fallbackName;
	ingestStatus.textContent = `Ingesting ${name}...`;
	const reader = new FileReader();
	reader.onload = async () => {
		const dataUrl = String(reader.result);
		const img = new Image();
		await new Promise((resolve) => {
			img.onload = resolve;
			img.src = dataUrl;
		});
		const rig = await analyzeAvatarImage(img);

		const cv = document.createElement('canvas');
		cv.width = 64;
		cv.height = 64;
		const c2 = cv.getContext('2d', { willReadFrequently: true });
		c2.drawImage(img, 0, 0, 64, 64);
		const d = c2.getImageData(0, 0, 64, 64).data;
		const cornerAlphas = [d[3], d[63 * 4 + 3], d[63 * 64 * 4 + 3], d[(64 * 64 - 1) * 4 + 3]];
		const hasAlphaCutout = cornerAlphas.some((a) => a < 200);

		const id = `upload-${Date.now()}`;
		const reportHtml = [
			`<b>${name}</b> (${img.naturalWidth} × ${img.naturalHeight}px)`,
			`<b>Cutout:</b> ${hasAlphaCutout ? 'Transparent ✓' : 'Solid bg (needs server cutout)'}`,
			`<b>Ground:</b> y = ${Math.round((rig.groundY ?? 0.88) * 100)}% · <b>Accent:</b> <span style="display:inline-block;width:9px;height:9px;border-radius:99px;background:${rig.accent || '#22d3ee'};vertical-align:middle;margin-right:4px"></span>${rig.accent || '#22d3ee'}`,
			`<b>Visor:</b> ${rig.visor ? 'Detected ✓' : 'None'} · <b>Prop:</b> ${rig.holo ? 'Detected ✓' : 'None'}`,
		].join('<br>');

		customAvatars.push({
			id,
			name,
			kind: 'image',
			thumbUrl: dataUrl,
			imageUrl: dataUrl,
			detectedRig: rig,
			useSmartRig: true,
			reportHtml,
		});
		ingestNameInput.value = '';
		imageFileInput.value = '';
		ingestStatus.textContent = `Added "${name}" to Uploaded Avatars.`;
		ingestBox.classList.remove('open');
		toggleIngestBtn.textContent = '+ Upload';
		state.selectedType = 'custom';
		state.selectedCustomId = id;
		setView('stage');
		renderCustomList();
		renderAll();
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

setActiveBtn(behaviourGrid, state.activeBehaviour);
setActiveBtn(bdQuickBtns, state.activeBehaviour);

fetch('./assets/gen/rig.json')
	.then((r) => r.json())
	.then((rig) => {
		customAvatars.push({
			id: 'gen',
			name: 'Gen',
			kind: 'puppet',
			thumbUrl: './assets/gen/source.webp',
			sourceUrl: './assets/gen/source.webp',
			puppet: rig,
		});
		renderCustomList();
		renderAll();
	});
