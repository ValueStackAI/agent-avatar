import {
	AVATAR_CATALOG,
	AVATAR_STYLES,
	normalizeDescriptor,
	onboardAvatarImage,
	registerAvatarElement,
} from '../packages/web/src/index.js';

registerAvatarElement();

const KEY_STORAGE = 'agent_avatar_gemini_key';
const UPLOADS_STORAGE = 'agent_avatar_studio_uploads_v1';

const avatarStrip = document.getElementById('avatar-strip');
const uploadToggle = document.getElementById('upload-toggle');
const uploadPopover = document.getElementById('upload-popover');
const uploadClose = document.getElementById('upload-close');
const ingestNameInput = document.getElementById('ingest-name');
const dropZone = document.getElementById('drop-zone');
const imageFileInput = document.getElementById('image-file');
const ingestStatus = document.getElementById('ingest-status');

const tabRig = document.getElementById('tab-rig');
const tabFraming = document.getElementById('tab-framing');
const tabProcedural = document.getElementById('tab-procedural');
const pageRig = document.getElementById('page-rig');
const pageFraming = document.getElementById('page-framing');
const pageProcedural = document.getElementById('page-procedural');

const byoKeyBtn = document.getElementById('byo-key-btn');
const byoKeyDot = document.getElementById('byo-key-dot');
const byoKeyLabel = document.getElementById('byo-key-label');
const keyPopover = document.getElementById('key-popover');
const keyClose = document.getElementById('key-close');
const byoKeyInput = document.getElementById('byo-key-input');
const byoKeySave = document.getElementById('byo-key-save');
const byoKeyClear = document.getElementById('byo-key-clear');
const themeToggle = document.getElementById('theme-toggle');
const devToggle = document.getElementById('dev-toggle');
const devClose = document.getElementById('dev-close');
const devDrawer = document.getElementById('dev-drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');

const heroBd = document.getElementById('hero-bd');
const bdBubble = document.getElementById('bd-bubble');
const bdStatusMeta = document.getElementById('bd-status-meta');
const rigLiveTitle = document.getElementById('rig-live-title');
const bdInspectBtn = document.getElementById('bd-inspect-btn');
const behStripRig = document.getElementById('beh-strip-rig');
const behStripFraming = document.getElementById('beh-strip-framing');
const behStripProc = document.getElementById('beh-strip-proc');

const onboardBanner = document.getElementById('onboard-banner');
const onboardSpinner = document.getElementById('onboard-spinner');
const onboardStageText = document.getElementById('onboard-stage-text');
const onboardSub = document.getElementById('onboard-sub');
const bannerKeyBtn = document.getElementById('banner-key-btn');
const reanalyzeBtn = document.getElementById('reanalyze-btn');

const bdArchetypeTag = document.getElementById('bd-archetype-tag');
const bdSourceImg = document.getElementById('bd-source-img');
const bdSummary = document.getElementById('bd-summary');
const calloutLayer = document.getElementById('callout-layer');
const scanOverlay = document.getElementById('scan-overlay');
const toggleBoxesBtn = document.getElementById('toggle-boxes-btn');
const bdPartsList = document.getElementById('bd-parts-list');
const bdPartsCount = document.getElementById('bd-parts-count');
const bdArtifactsList = document.getElementById('bd-artifacts-list');
const bdArtifactsCount = document.getElementById('bd-artifacts-count');
const bdCol4Step = document.getElementById('bd-col4-step');
const bdCol4Title = document.getElementById('bd-col4-title');
const faceChooser = document.getElementById('face-chooser');
const planGrid = document.getElementById('plan-grid');

const framingEditor = document.getElementById('fr-editor');
const framingSlots = ['fr-slot-36', 'fr-sz-32', 'fr-sz-44', 'fr-sz-64', 'fr-sz-88', 'fr-chat-44', 'fr-chat-64'].map((id) =>
	document.getElementById(id)
);
const clippedAvatars = [framingEditor, ...framingSlots];
const frDragStage = document.getElementById('fr-drag-stage');
const frShapeRow = document.getElementById('fr-shape-row');
const frFitRow = document.getElementById('fr-fit-row');
const frTrimWrap = document.getElementById('fr-trim-wrap');
const frAutoTrim = document.getElementById('fr-autotrim');
const frZoom = document.getElementById('fr-zoom');
const frZoomVal = document.getElementById('fr-zoom-val');
const frOffsetVal = document.getElementById('fr-offset-val');
const frReset = document.getElementById('fr-reset');
const frMockName = document.getElementById('fr-mock-name');
const frMockRole = document.getElementById('fr-mock-role');

const heroProc = document.getElementById('hero-proc');
const procBubble = document.getElementById('proc-bubble');
const procLiveTitle = document.getElementById('proc-live-title');
const procStatusMeta = document.getElementById('proc-status-meta');
const procKindGrid = document.getElementById('proc-kind-grid');
const procStyleGrid = document.getElementById('proc-style-grid');
const procChecklist = document.getElementById('proc-checklist');

const eventLog = document.getElementById('event-log');
const descriptorJson = document.getElementById('descriptor-json');
const copyJsonBtn = document.getElementById('copy-json');
const pasteRigInput = document.getElementById('paste-rig-input');
const applyRigBtn = document.getElementById('apply-rig-btn');
const pasteRigStatus = document.getElementById('paste-rig-status');

const allCustomAvatars = [heroBd, ...clippedAvatars];
const checklistAvatars = [];

const BEHAVIOURS = [
	{ id: 'idle', label: 'Idle', kind: 'activity' },
	{ id: 'thinking', label: 'Thinking', kind: 'activity' },
	{ id: 'searching', label: 'Searching', kind: 'activity' },
	{ id: 'tools', label: 'Tools', kind: 'activity' },
	{ id: 'done', label: 'Done', kind: 'activity' },
	{ id: 'confused', label: 'Confused', kind: 'affect' },
	{ id: 'dormant', label: 'Sleep', kind: 'activity' },
	{ id: 'nudge', label: 'Nudge', kind: 'activity' },
	{ id: 'error', label: 'Error', kind: 'activity' },
];

const FRAMING_BEHAVIOURS = ['idle', 'thinking', 'tools', 'done', 'dormant'];

const FACE_MODES = [
	{ id: 'original', name: 'Original Artwork', tag: 'Faithful', desc: 'Preserves the real artwork face with subtle sheen & sleep dim.' },
	{ id: 'liquid', name: 'Liquid Core', tag: 'Living Orb', desc: 'Mounts the procedural Liquid orb inside the visor.' },
	{ id: 'glass', name: 'Glass Ball Core', tag: 'Living Orb', desc: 'Mounts the procedural Glass Ball orb inside the visor.' },
	{ id: 'eyes', name: 'Astro Pill Eyes', tag: 'Expressive', desc: 'Clean glowing pill eyes with blink & cursor tracking.' },
	{ id: 'hud', name: 'Minimal HUD', tag: 'Clean', desc: 'Hairline telemetry ring, voice bars & radar sweep.' },
];

const GEN_CHARACTER_PARTS = [
	{ id: 'head', toggleKey: 'body', role: 'head', label: 'Head & Helmet', animation: 'Gaze tilt, nod & breathing poise', thumb: './assets/gen/body.webp', bbox: { x: 0.23, y: 0.06, w: 0.42, h: 0.30 }, pivot: { x: 0.44, y: 0.34 } },
	{ id: 'face', toggleKey: 'face', role: 'visor', label: 'Visor / Face', animation: 'Animatable head aperture', thumb: './assets/gen/visor-aperture.webp', bbox: { x: 0.30, y: 0.16, w: 0.28, h: 0.18 }, pivot: { x: 0.44, y: 0.25 } },
	{ id: 'body', toggleKey: 'body', role: 'torso', label: 'Torso / Jacket', animation: 'Breathing chest & posture lean', thumb: './assets/gen/body.webp', bbox: { x: 0.24, y: 0.34, w: 0.40, h: 0.30 }, pivot: { x: 0.44, y: 0.49 } },
	{ id: 'rightArm', toggleKey: 'rightArm', role: 'arm_left', label: 'Right Arm & Hand', animation: 'Holds tablet, lifts on Think', thumb: './assets/gen/right-arm.webp', bbox: { x: 0.10, y: 0.35, w: 0.26, h: 0.26 }, pivot: { x: 0.30, y: 0.41 } },
	{ id: 'leftArm', toggleKey: 'leftArm', role: 'arm_right', label: 'Left Arm & Hand', animation: 'Taps screen & knocks bubble', thumb: './assets/gen/left-arm.webp', bbox: { x: 0.58, y: 0.33, w: 0.26, h: 0.24 }, pivot: { x: 0.62, y: 0.41 } },
	{ id: 'legs', toggleKey: 'body', role: 'leg_left', label: 'Legs & Boots', animation: 'Grounded stance & hop on Done', thumb: './assets/gen/body.webp', bbox: { x: 0.20, y: 0.63, w: 0.48, h: 0.32 }, pivot: { x: 0.44, y: 0.92 } },
];

const GEN_ARTIFACTS = [
	{ id: 'holo', toggleKey: 'holo', role: 'floating_prop', label: 'Floating Screen', animation: 'Projects on Tools, off on Sleep', thumb: './assets/gen/holo.webp', toggleable: true, bbox: { x: 0.69, y: 0.18, w: 0.30, h: 0.24 } },
	{ id: 'tablet', toggleKey: 'rightArm', role: 'held_prop', label: 'Tablet / Clipboard', animation: 'Held in right hand, lifts on Think', thumb: './assets/gen/right-arm.webp', toggleable: false, bbox: { x: 0.16, y: 0.36, w: 0.22, h: 0.22 } },
];

const WORKSHOP_SAMPLE = [
	{ name: 'Aela', role: 'AI Search (AEO)', desc: 'Glass orb with crisp specular dome', kind: 'glass' },
	{ name: 'Sera', role: 'Search (SEO)', desc: 'Pod chassis with live waveform visor', kind: 'pod' },
	{ name: 'Farah', role: 'Fact-Checking', desc: '3D geometric mesh at 2× SSAA', kind: 'mesh' },
	{ name: 'Aiden', role: 'Human Voice', desc: 'Luminous core energy filaments', kind: 'core' },
	{ name: 'Gideon', role: 'Executive Challenge', desc: 'Clean colour ring with crisp contrast', kind: 'face' },
];

const DEFAULT_FRAMING = () => ({ shape: 'circle', fit: 'contain', autoTrim: true, zoom: 1, offsetX: 0, offsetY: 0 });

const roleGroupClass = (role, isArtifact) => {
	if (isArtifact) return 'artifact';
	if (role === 'torso') return 'grp-torso';
	if (['arm_left', 'arm_right', 'hand_left', 'hand_right', 'hands_typing'].includes(role)) return 'grp-limb';
	if (['leg_left', 'leg_right', 'foot_left', 'foot_right'].includes(role)) return 'grp-lower';
	return '';
};

const shortRoleLabel = (role) => {
	const map = {
		head: 'head',
		face: 'face',
		visor: 'visor',
		hair: 'hair',
		torso: 'body',
		arm_left: 'arm',
		arm_right: 'arm',
		hand_left: 'hand',
		hand_right: 'hand',
		hands_typing: 'hands',
		leg_left: 'leg',
		leg_right: 'leg',
		foot_left: 'foot',
		foot_right: 'foot',
		monitor_screen: 'screen',
		held_prop: 'held',
		floating_prop: 'holo',
		coffee_steam: 'mug',
		desk_lamp: 'lamp',
		desk_surface: 'desk',
		chair: 'chair',
		plant: 'plant',
		desk_prop: 'prop',
	};
	return map[role] || 'part';
};

const getStoredKey = () => {
	try {
		return localStorage.getItem(KEY_STORAGE) || '';
	} catch {
		return '';
	}
};

const setStoredKey = (val) => {
	try {
		if (val) localStorage.setItem(KEY_STORAGE, val);
		else localStorage.removeItem(KEY_STORAGE);
	} catch {
		return;
	}
};

const syncKeyBadge = () => {
	const hasKey = Boolean(getStoredKey().trim());
	byoKeyDot.classList.toggle('ok', hasKey);
	byoKeyLabel.textContent = hasKey ? 'BYO Key ✓' : 'BYO Key';
	byoKeyInput.value = getStoredKey();
};
syncKeyBadge();

const customAvatars = [];
const state = {
	tab: 'rig',
	selectedCustomId: 'gen',
	proceduralKind: 'glass',
	style: 'live',
	activeBehaviour: 'idle',
	inspectLayers: false,
	showBoxes: true,
	highlightedBoxId: null,
	dark: false,
};
let activeStream = null;

const currentCustom = () => customAvatars.find((c) => c.id === state.selectedCustomId) || customAvatars[0] || null;
const activeFraming = () => {
	const item = currentCustom();
	if (!item) return DEFAULT_FRAMING();
	if (!item.framing) item.framing = DEFAULT_FRAMING();
	return item.framing;
};

const persistUploads = () => {
	try {
		const saved = customAvatars
			.filter((c) => c.id !== 'gen' && c.kind === 'image')
			.slice(-6)
			.map((c) => ({
				id: c.id,
				name: c.name,
				kind: c.kind,
				archetype: c.archetype,
				summary: c.summary,
				planSource: c.planSource,
				hasVisorScreen: c.hasVisorScreen,
				behaviorPlan: c.behaviorPlan,
				imageUrl: c.imageUrl,
				thumbUrl: c.thumbUrl,
				sourceUrl: c.sourceUrl,
				imageRig: c.imageRig,
				parts: c.parts,
				artifacts: c.artifacts,
				enabledParts: c.enabledParts,
				faceMode: c.faceMode || 'original',
				framing: c.framing || DEFAULT_FRAMING(),
			}));
		localStorage.setItem(UPLOADS_STORAGE, JSON.stringify(saved));
	} catch {
		return;
	}
};

const loadStoredUploads = () => {
	try {
		const raw = localStorage.getItem(UPLOADS_STORAGE);
		if (!raw) return [];
		const list = JSON.parse(raw);
		return Array.isArray(list) ? list : [];
	} catch {
		return [];
	}
};

const cropThumbFromImage = (img, bbox) => {
	if (!img || !bbox) return '';
	const natW = img.naturalWidth || img.width || 1;
	const natH = img.naturalHeight || img.height || 1;
	const sx = Math.max(0, Math.floor(bbox.x * natW));
	const sy = Math.max(0, Math.floor(bbox.y * natH));
	const sw = Math.max(8, Math.min(natW - sx, Math.ceil(bbox.w * natW)));
	const sh = Math.max(8, Math.min(natH - sy, Math.ceil(bbox.h * natH)));
	const cv = document.createElement('canvas');
	cv.width = 88;
	cv.height = 88;
	const ctx = cv.getContext('2d');
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	const scale = Math.min(88 / sw, 88 / sh);
	const dw = sw * scale;
	const dh = sh * scale;
	ctx.drawImage(img, sx, sy, sw, sh, (88 - dw) * 0.5, (88 - dh) * 0.5, dw, dh);
	return cv.toDataURL('image/webp', 0.86);
};

const compressForStorage = (dataUrl, maxDim = 768) =>
	new Promise((resolve) => {
		const img = new Image();
		img.onload = () => {
			const w0 = img.naturalWidth || img.width || 1;
			const h0 = img.naturalHeight || img.height || 1;
			const sc = Math.min(1, maxDim / Math.max(w0, h0));
			const w = Math.max(32, Math.round(w0 * sc));
			const h = Math.max(32, Math.round(h0 * sc));
			const cv = document.createElement('canvas');
			cv.width = w;
			cv.height = h;
			const ctx = cv.getContext('2d');
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = 'high';
			ctx.drawImage(img, 0, 0, w, h);
			try {
				resolve(cv.toDataURL('image/webp', 0.88));
			} catch {
				resolve(dataUrl);
			}
		};
		img.onerror = () => resolve(dataUrl);
		img.src = dataUrl;
	});

const setTab = (next) => {
	state.tab = next;
	tabRig.classList.toggle('active', next === 'rig');
	tabFraming.classList.toggle('active', next === 'framing');
	tabProcedural.classList.toggle('active', next === 'procedural');
	pageRig.classList.toggle('hidden', next !== 'rig');
	pageFraming.classList.toggle('hidden', next !== 'framing');
	pageProcedural.classList.toggle('hidden', next !== 'procedural');
	requestAnimationFrame(() => {
		for (const av of [...allCustomAvatars, heroProc, ...checklistAvatars]) av.syncStage?.();
	});
};
tabRig.onclick = () => setTab('rig');
tabFraming.onclick = () => setTab('framing');
tabProcedural.onclick = () => setTab('procedural');

const openDrawer = (open) => {
	devDrawer.classList.toggle('open', open);
	drawerBackdrop.classList.toggle('open', open);
};
devToggle.onclick = () => openDrawer(!devDrawer.classList.contains('open'));
devClose.onclick = () => openDrawer(false);
drawerBackdrop.onclick = () => openDrawer(false);

uploadToggle.onclick = () => {
	keyPopover.classList.remove('open');
	uploadPopover.classList.toggle('open');
	if (uploadPopover.classList.contains('open')) ingestNameInput.focus();
};
uploadClose.onclick = () => uploadPopover.classList.remove('open');

byoKeyBtn.onclick = () => {
	uploadPopover.classList.remove('open');
	keyPopover.classList.toggle('open');
	if (keyPopover.classList.contains('open')) byoKeyInput.focus();
};
bannerKeyBtn.onclick = () => {
	uploadPopover.classList.remove('open');
	keyPopover.classList.add('open');
	byoKeyInput.focus();
};
keyClose.onclick = () => keyPopover.classList.remove('open');
byoKeySave.onclick = () => {
	setStoredKey(byoKeyInput.value.trim());
	syncKeyBadge();
	keyPopover.classList.remove('open');
	renderRigPanel();
};
byoKeyClear.onclick = () => {
	setStoredKey('');
	syncKeyBadge();
	keyPopover.classList.remove('open');
	renderRigPanel();
};

const applyTheme = (isDark) => {
	state.dark = isDark;
	document.body.classList.toggle('dark-theme', isDark);
	themeToggle.textContent = isDark ? 'Light' : 'Dark';
	for (const av of [...allCustomAvatars, heroProc, ...checklistAvatars]) {
		av.setAttribute('theme', isDark ? 'dark' : 'light');
	}
};
themeToggle.onclick = () => applyTheme(!state.dark);

toggleBoxesBtn.onclick = () => {
	state.showBoxes = !state.showBoxes;
	toggleBoxesBtn.textContent = state.showBoxes ? 'Boxes: On' : 'Boxes: Off';
	calloutLayer.classList.toggle('hidden-boxes', !state.showBoxes);
};

const buildCurrentDescriptor = () => {
	if (state.tab === 'procedural') {
		return normalizeDescriptor({ kind: state.proceduralKind, style: state.style });
	}
	const item = currentCustom();
	const fr = activeFraming();
	const framingPayload = {
		fit: fr.fit,
		autoTrim: fr.autoTrim,
		zoom: fr.zoom,
		offsetX: fr.offsetX,
		offsetY: fr.offsetY,
	};
	if (!item) return normalizeDescriptor({ kind: 'glass' });
	if (item.kind === 'puppet') {
		return normalizeDescriptor({
			kind: 'puppet',
			framing: framingPayload,
			puppet: {
				...item.puppet,
				faceMode: item.faceMode || 'original',
				enabledParts: { ...(item.enabledParts || {}) },
			},
		});
	}
	return normalizeDescriptor({
		kind: 'image',
		imageUrl: item.imageUrl,
		framing: framingPayload,
		imageRig: item.imageRig
			? {
					...item.imageRig,
					faceMode: item.faceMode || 'original',
					enabledParts: { ...(item.enabledParts || {}) },
				}
			: { faceMode: item.faceMode || 'original' },
	});
};

const updateDescriptorCode = () => {
	const desc = buildCurrentDescriptor();
	const previewDesc = desc.imageUrl?.startsWith('data:')
		? { ...desc, imageUrl: '<uploaded-data-url>' }
		: desc;
	descriptorJson.textContent = JSON.stringify(previewDesc, null, 2);
};

const renderCallouts = (item) => {
	calloutLayer.innerHTML = '';
	calloutLayer.classList.toggle('hidden-boxes', !state.showBoxes);
	if (!item || item.isOnboarding) return;
	const entries = [
		...(item.parts || []).map((p) => ({ ...p, isArtifact: false })),
		...(item.artifacts || []).map((a) => ({ ...a, isArtifact: true })),
	];
	for (const entry of entries) {
		if (!entry.bbox) continue;
		const grp = roleGroupClass(entry.role, entry.isArtifact);
		const box = document.createElement('div');
		box.className = `callout-box${grp ? ` ${grp}` : ''}${state.highlightedBoxId === entry.id ? ' highlight' : ''}`;
		box.dataset.id = entry.id;
		box.style.left = `${(entry.bbox.x * 100).toFixed(2)}%`;
		box.style.top = `${(entry.bbox.y * 100).toFixed(2)}%`;
		box.style.width = `${(entry.bbox.w * 100).toFixed(2)}%`;
		box.style.height = `${(entry.bbox.h * 100).toFixed(2)}%`;
		const tag = document.createElement('span');
		tag.className = 'callout-tag';
		tag.textContent = entry.label;
		box.appendChild(tag);
		calloutLayer.appendChild(box);
		if (entry.pivot && !entry.isArtifact) {
			const dot = document.createElement('div');
			dot.className = `pivot-dot${state.highlightedBoxId === entry.id ? ' highlight' : ''}`;
			dot.dataset.id = entry.id;
			dot.style.left = `${(entry.pivot.x * 100).toFixed(2)}%`;
			dot.style.top = `${(entry.pivot.y * 100).toFixed(2)}%`;
			calloutLayer.appendChild(dot);
		}
	}
};

const highlightCallout = (id) => {
	state.highlightedBoxId = id;
	for (const el of calloutLayer.querySelectorAll('.callout-box')) {
		const isMatch = el.dataset.id === id;
		el.classList.toggle('highlight', isMatch);
		el.classList.toggle('dimmed', Boolean(id) && !isMatch);
	}
	for (const el of calloutLayer.querySelectorAll('.pivot-dot')) {
		el.classList.toggle('highlight', el.dataset.id === id);
	}
};

const applyLiveOptions = () => {
	const item = currentCustom();
	if (!item) return;
	const opts = {
		faceMode: item.faceMode || 'original',
		enabledParts: { ...(item.enabledParts || {}) },
		inspectLayers: state.inspectLayers,
	};
	for (const av of allCustomAvatars) av.setPuppetOptions?.(opts);
	updateDescriptorCode();
	persistUploads();
};

const renderAvatarStrip = () => {
	avatarStrip.innerHTML = '';
	for (const item of customAvatars) {
		const pill = document.createElement('button');
		pill.type = 'button';
		pill.className = `av-pill${state.selectedCustomId === item.id && state.tab !== 'procedural' ? ' active' : ''}`;
		const img = document.createElement('img');
		img.src = item.thumbUrl;
		img.alt = item.name;
		const label = document.createElement('span');
		label.textContent = item.isOnboarding ? `${item.name}…` : item.name;
		pill.appendChild(img);
		pill.appendChild(label);
		if (item.id !== 'gen') {
			const del = document.createElement('span');
			del.className = 'av-pill-del';
			del.textContent = '×';
			del.title = `Remove ${item.name}`;
			del.onclick = (ev) => {
				ev.stopPropagation();
				const idx = customAvatars.findIndex((c) => c.id === item.id);
				if (idx >= 0) customAvatars.splice(idx, 1);
				if (state.selectedCustomId === item.id) {
					state.selectedCustomId = customAvatars[0]?.id || 'gen';
				}
				persistUploads();
				renderAll();
			};
			pill.appendChild(del);
		}
		pill.onclick = () => {
			state.selectedCustomId = item.id;
			if (state.tab === 'procedural') setTab('rig');
			renderAll();
		};
		avatarStrip.appendChild(pill);
	}
};

const renderRigPanel = () => {
	const item = currentCustom();
	if (!item) return;

	bdArchetypeTag.textContent = item.archetype || '';
	bdArchetypeTag.style.display = item.archetype ? 'inline-block' : 'none';
	bdSourceImg.src = item.sourceUrl || item.thumbUrl;
	bdSummary.textContent = item.summary || '';
	scanOverlay.classList.toggle('active', !!item.isOnboarding);

	if (item.isOnboarding) {
		onboardBanner.classList.add('visible');
		onboardSpinner.style.display = 'block';
		onboardStageText.textContent = item.onboardMessage || 'Scanning image...';
		onboardSub.textContent = 'Delineating head, face, torso, arms, hands, legs, feet & props';
		bannerKeyBtn.style.display = 'none';
		reanalyzeBtn.style.display = 'none';
		bdPartsList.innerHTML = '<div class="shimmer-card"></div><div class="shimmer-card"></div><div class="shimmer-card"></div><div class="shimmer-card"></div>';
		bdArtifactsList.innerHTML = '<div class="shimmer-card"></div><div class="shimmer-card"></div>';
		faceChooser.innerHTML = '';
		planGrid.innerHTML = '';
		calloutLayer.innerHTML = '';
		return;
	}

	if (item.kind === 'image') {
		onboardBanner.classList.add('visible');
		onboardSpinner.style.display = 'none';
		const hasKey = Boolean(getStoredKey().trim());
		const isGemini = item.planSource === 'gemini-vision';
		const isManual = item.planSource === 'custom-json';
		onboardStageText.textContent = item.onboardError
			? `Vision scan error: ${item.onboardError}`
			: isGemini
				? `Onboarded with Gemini Vision (${item.archetype})`
				: isManual
					? `Custom AI rig loaded (${item.archetype})`
					: 'Local silhouette estimate — add a BYO Gemini key or paste AI rig JSON in Dev / JSON for pixel-accurate parts';
		onboardSub.textContent = isGemini || isManual
			? item.summary
			: 'You can toggle any part below or re-run Vision anytime.';
		bannerKeyBtn.style.display = hasKey ? 'none' : 'inline-block';
		reanalyzeBtn.style.display = 'inline-block';
		reanalyzeBtn.textContent = hasKey ? 'Re-analyze with Gemini' : 'Re-run Local Scan';
		reanalyzeBtn.onclick = () => runImageOnboarding(item);
	} else {
		onboardBanner.classList.remove('visible');
	}

	renderCallouts(item);

	const partsArr = item.parts || [];
	bdPartsCount.textContent = `${partsArr.length} parts`;
	bdPartsList.innerHTML = '';
	for (const p of partsArr) {
		const tKey = p.toggleKey || p.id;
		const active = item.enabledParts?.[tKey] !== false;
		const grp = roleGroupClass(p.role, false);
		const tile = document.createElement('div');
		tile.className = `part-tile${active ? '' : ' off'}`;
		tile.innerHTML = `
			<img class="part-thumb${item.kind === 'puppet' ? ' contain' : ''}" src="${p.thumb || item.thumbUrl}" alt="${p.label}">
			<div class="part-meta">
				<div class="part-name"><span>${p.label}</span><span class="role-tag${grp ? ` ${grp}` : ''}">${shortRoleLabel(p.role)}</span></div>
				<div class="part-desc">${p.animation || p.role}</div>
			</div>
			<span class="state-pill">${active ? 'ON' : 'OFF'}</span>
		`;
		tile.onmouseenter = () => highlightCallout(p.id);
		tile.onmouseleave = () => highlightCallout(null);
		tile.onclick = () => {
			item.enabledParts = { ...(item.enabledParts || {}), [tKey]: !active };
			applyLiveOptions();
			renderRigPanel();
		};
		bdPartsList.appendChild(tile);
	}

	const arts = item.artifacts || [];
	bdArtifactsCount.textContent = `${arts.length} props`;
	bdArtifactsList.innerHTML = '';
	if (!arts.length) {
		bdArtifactsList.innerHTML = '<div class="empty-note" style="grid-column:1/-1">No separate artifacts detected yet. Use a BYO Gemini key (or paste a rig JSON in Dev / JSON) to delineate desks, chairs, monitors, lamps, mugs, or held props.</div>';
	} else {
		for (const a of arts) {
			const toggleable = a.toggleable !== false;
			const tKey = a.toggleKey || a.id;
			const active = item.enabledParts?.[tKey] !== false;
			const tile = document.createElement('div');
			tile.className = `part-tile${active ? '' : ' off'}`;
			tile.innerHTML = `
				<img class="part-thumb${item.kind === 'puppet' ? ' contain' : ''}" src="${a.thumb || item.thumbUrl}" alt="${a.label}">
				<div class="part-meta">
					<div class="part-name"><span>${a.label}</span><span class="role-tag artifact">${shortRoleLabel(a.role)}</span></div>
					<div class="part-desc">${a.animation || a.role}</div>
				</div>
				<span class="state-pill">${toggleable ? (active ? 'ON' : 'OFF') : 'HELD'}</span>
			`;
			tile.onmouseenter = () => highlightCallout(a.id);
			tile.onmouseleave = () => highlightCallout(null);
			if (toggleable) {
				tile.onclick = () => {
					item.enabledParts = { ...(item.enabledParts || {}), [tKey]: !active };
					applyLiveOptions();
					renderRigPanel();
				};
			}
			bdArtifactsList.appendChild(tile);
		}
	}

	faceChooser.innerHTML = '';
	planGrid.innerHTML = '';
	const hasVisorChoice = item.kind === 'puppet' || Boolean(item.imageRig?.visor);
	const curFace = item.faceMode || 'original';

	if (hasVisorChoice) {
		bdCol4Step.textContent = 'Face Inside Visor';
		bdCol4Title.textContent = 'Choose how the head aperture animates';
		for (const fm of FACE_MODES) {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = `face-opt${curFace === fm.id ? ' active' : ''}`;
			b.innerHTML = `
				<div class="face-opt-top"><span>${fm.name}</span><span class="pill">${fm.tag}</span></div>
				<div class="face-opt-desc">${fm.desc}</div>
			`;
			b.onclick = () => {
				item.faceMode = fm.id;
				applyLiveOptions();
				renderRigPanel();
			};
			faceChooser.appendChild(b);
		}
	} else {
		bdCol4Step.textContent = 'Behaviour Plan';
		bdCol4Title.textContent = 'Original face preserved · motion tailored to scene';
	}

	if (item.kind === 'image' && item.behaviorPlan) {
		const plan = item.behaviorPlan;
		for (const [k, label] of [
			['idle', 'Idle'],
			['thinking', 'Thinking'],
			['tools', 'Tools / Work'],
			['done', 'Done'],
			['sleep', 'Sleep'],
			['nudge', 'Nudge'],
		]) {
			if (!plan[k]) continue;
			const row = document.createElement('div');
			row.className = 'plan-item';
			row.innerHTML = `<b>${label}:</b> ${plan[k]}`;
			planGrid.appendChild(row);
		}
	}

	const faceMeta = FACE_MODES.find((f) => f.id === curFace);
	if (item.kind === 'puppet') {
		rigLiveTitle.textContent = `${item.name} · ${faceMeta?.name || curFace} face`;
		bdStatusMeta.textContent = `Face: ${faceMeta?.name || curFace} · Articulated 5-layer puppet`;
		bdInspectBtn.style.display = 'inline-flex';
		bdInspectBtn.classList.toggle('active', state.inspectLayers);
	} else {
		rigLiveTitle.textContent = `${item.name} · ${item.archetype || 'Scene rig'}`;
		const activeCount = [...partsArr, ...arts].filter((x) => item.enabledParts?.[x.toggleKey || x.id] !== false).length;
		const totalCount = partsArr.length + arts.length;
		bdStatusMeta.textContent = `${activeCount}/${totalCount} regions animated · Face: ${hasVisorChoice ? faceMeta?.name || curFace : 'Original preserved'}`;
		bdInspectBtn.style.display = 'none';
	}
};

bdInspectBtn.onclick = () => {
	state.inspectLayers = !state.inspectLayers;
	applyLiveOptions();
	renderRigPanel();
};

const syncFramingUi = () => {
	const fr = activeFraming();
	const item = currentCustom();
	frMockName.textContent = item?.name || 'Gen';
	frMockRole.textContent = item?.archetype || 'Agent';
	frTrimWrap.style.display = item && item.kind === 'image' ? 'flex' : 'none';

	for (const b of frShapeRow.querySelectorAll('button')) b.classList.toggle('active', b.dataset.val === fr.shape);
	for (const b of frFitRow.querySelectorAll('button')) b.classList.toggle('active', b.dataset.val === fr.fit);
	frAutoTrim.checked = fr.autoTrim !== false;
	frZoom.value = String(fr.zoom);
	frZoomVal.textContent = `${Math.round(fr.zoom * 100)}%`;
	frOffsetVal.textContent = `${Math.round(fr.offsetX * 100)}%, ${Math.round(fr.offsetY * 100)}%`;

	const shapeCls = `shape-${fr.shape}`;
	frDragStage.classList.remove('shape-circle', 'shape-square', 'shape-full');
	frDragStage.classList.add(shapeCls);
	for (const el of document.querySelectorAll('[data-slot-shape]')) {
		el.classList.remove('shape-circle', 'shape-square', 'shape-full');
		el.classList.add(shapeCls);
	}

	const patch = { fit: fr.fit, autoTrim: fr.autoTrim, zoom: fr.zoom, offsetX: fr.offsetX, offsetY: fr.offsetY };
	for (const av of clippedAvatars) av.setFraming?.(patch);
	updateDescriptorCode();
};

const renderProcedural = () => {
	for (const b of procKindGrid.querySelectorAll('button')) b.classList.toggle('active', b.dataset.id === state.proceduralKind);
	for (const b of procStyleGrid.querySelectorAll('button')) b.classList.toggle('active', b.dataset.id === state.style);
	const desc = normalizeDescriptor({ kind: state.proceduralKind, style: state.style });
	const meta = AVATAR_CATALOG.find((a) => a.id === state.proceduralKind);
	procLiveTitle.textContent = `${meta?.name || state.proceduralKind} · ${state.style}`;
	procStatusMeta.textContent = `${meta?.name || state.proceduralKind} · ${state.style} (@agent-avatar/web)`;
	heroProc.setDescriptor(desc);
	heroProc.setActivity(state.activeBehaviour);
	heroProc.setAnchors({ message: procBubble });
	updateDescriptorCode();
};

const triggerBehaviour = (id) => {
	const item = BEHAVIOURS.find((b) => b.id === id);
	if (!item) return;
	activeStream?.abort();
	state.activeBehaviour = item.id;
	for (const wrap of [behStripRig, behStripFraming, behStripProc]) {
		for (const b of wrap.querySelectorAll('button')) {
			b.classList.toggle('active', b.dataset.id === item.id);
		}
	}
	const targets = [...allCustomAvatars, heroProc, ...checklistAvatars];
	if (item.kind === 'affect') {
		for (const av of targets) av.triggerAffect(item.id);
	} else {
		for (const av of targets) av.setActivity(item.id);
	}
};

const renderAll = () => {
	renderAvatarStrip();
	renderRigPanel();
	const item = currentCustom();
	if (item) {
		const desc = buildCurrentDescriptor();
		const heroDesc = { ...desc, framing: { fit: 'contain', autoTrim: true, zoom: 1, offsetX: 0, offsetY: 0 } };
		const slotDesc = { ...desc, behavior: { ...desc.behavior, spatialStage: false, bubbleInteraction: false } };
		heroBd.setDescriptor(heroDesc);
		heroBd.setPuppetOptions?.({
			faceMode: item.faceMode || 'original',
			enabledParts: { ...(item.enabledParts || {}) },
			inspectLayers: state.inspectLayers,
		});
		heroBd.setActivity(state.activeBehaviour);
		heroBd.setAnchors({ message: bdBubble });

		for (const av of clippedAvatars) {
			av.setDescriptor(slotDesc);
			av.setPuppetOptions?.({
				faceMode: item.faceMode || 'original',
				enabledParts: { ...(item.enabledParts || {}) },
				inspectLayers: false,
			});
			av.setActivity(state.activeBehaviour);
		}
	}
	syncFramingUi();
	renderProcedural();
};

const runImageOnboarding = async (item) => {
	item.isOnboarding = true;
	item.onboardError = '';
	item.onboardMessage = 'Starting image onboarding...';
	renderAvatarStrip();
	renderRigPanel();

	try {
		const imgEl = new Image();
		await new Promise((resolve, reject) => {
			imgEl.onload = resolve;
			imgEl.onerror = reject;
			imgEl.src = item.imageUrl;
		});

		const plan = await onboardAvatarImage(imgEl, {
			apiKey: getStoredKey(),
			onStage: ({ label }) => {
				item.onboardMessage = label;
				if (state.selectedCustomId === item.id) onboardStageText.textContent = label;
			},
		});

		item.planSource = plan.source;
		item.archetype = plan.archetype;
		item.summary = plan.summary;
		item.hasVisorScreen = plan.hasVisorScreen;
		item.behaviorPlan = plan.behaviorPlan;
		item.imageRig = { ...plan.imageRig, faceMode: item.faceMode || 'original' };
		item.parts = plan.parts.map((p) => ({ ...p, thumb: cropThumbFromImage(imgEl, p.bbox) }));
		item.artifacts = plan.artifacts.map((a) => ({ ...a, thumb: cropThumbFromImage(imgEl, a.bbox) }));
		item.enabledParts = {};
		for (const p of [...item.parts, ...item.artifacts]) item.enabledParts[p.id] = true;
	} catch (err) {
		item.onboardError = err?.message || String(err);
		item.planSource = 'local-heuristic';
	} finally {
		item.isOnboarding = false;
		persistUploads();
		renderAll();
	}
};

applyRigBtn.onclick = async () => {
	const item = currentCustom();
	if (!item || item.kind !== 'image') {
		pasteRigStatus.textContent = 'Select an uploaded image first.';
		return;
	}
	try {
		const parsed = JSON.parse(pasteRigInput.value.trim());
		const imgEl = new Image();
		await new Promise((resolve, reject) => {
			imgEl.onload = resolve;
			imgEl.onerror = reject;
			imgEl.src = item.imageUrl;
		});
		const parts = (parsed.parts || []).map((p) => ({ ...p, thumb: cropThumbFromImage(imgEl, p.bbox) }));
		const artifacts = (parsed.artifacts || []).map((a) => ({ ...a, thumb: cropThumbFromImage(imgEl, a.bbox) }));
		item.planSource = 'custom-json';
		item.archetype = parsed.archetype || item.archetype || 'standing-character';
		item.summary = parsed.summary || item.summary || 'Custom anatomical rig applied.';
		item.behaviorPlan = parsed.behaviorPlan || item.behaviorPlan;
		item.parts = parts;
		item.artifacts = artifacts;
		const visorPart = parts.find((p) => p.role === 'visor');
		const holoArt = artifacts.find((a) => a.role === 'floating_prop');
		item.imageRig = {
			...(item.imageRig || {}),
			groundY: parsed.groundY ?? item.imageRig?.groundY ?? 0.92,
			accent: parsed.accent || item.imageRig?.accent || '#22d3ee',
			archetype: item.archetype,
			parts,
			artifacts,
			faceMode: item.faceMode || 'original',
			...(visorPart
				? {
						visor: {
							cx: visorPart.bbox.x + visorPart.bbox.w * 0.5,
							cy: visorPart.bbox.y + visorPart.bbox.h * 0.5,
							rx: visorPart.bbox.w * 0.44,
							ry: visorPart.bbox.h * 0.44,
							shape: 'circle',
						},
					}
				: {}),
			...(holoArt ? { holo: holoArt.bbox } : {}),
		};
		item.enabledParts = Object.fromEntries([...parts, ...artifacts].map((x) => [x.id, true]));
		persistUploads();
		renderAll();
		pasteRigStatus.textContent = `Applied ${parts.length} parts & ${artifacts.length} artifacts.`;
	} catch (err) {
		pasteRigStatus.textContent = `Invalid JSON: ${err?.message || err}`;
	}
};

for (const item of BEHAVIOURS) {
	for (const wrap of [behStripRig, behStripProc]) {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = item.id === 'nudge' ? 'btn primary sm' : 'btn sm';
		b.dataset.id = item.id;
		b.textContent = item.label;
		b.onclick = () => triggerBehaviour(item.id);
		wrap.appendChild(b);
	}
}
for (const id of FRAMING_BEHAVIOURS) {
	const item = BEHAVIOURS.find((x) => x.id === id);
	if (!item) continue;
	const b = document.createElement('button');
	b.type = 'button';
	b.className = 'btn sm';
	b.dataset.id = item.id;
	b.textContent = item.label;
	b.onclick = () => triggerBehaviour(item.id);
	behStripFraming.appendChild(b);
}

for (const item of AVATAR_CATALOG) {
	const b = document.createElement('button');
	b.type = 'button';
	b.className = 'btn sm';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.proceduralKind = item.id;
		renderProcedural();
	};
	procKindGrid.appendChild(b);
}
for (const item of AVATAR_STYLES) {
	const b = document.createElement('button');
	b.type = 'button';
	b.className = 'btn sm';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.style = item.id;
		renderProcedural();
	};
	procStyleGrid.appendChild(b);
}

for (const w of WORKSHOP_SAMPLE) {
	const row = document.createElement('div');
	row.className = 'mock-row';
	row.innerHTML = `<span class="mock-check"></span><div class="slot-frame shape-circle" style="width:36px;height:36px"></div><div><div class="mock-name"><span>${w.name}</span><span class="mock-pill">${w.role}</span></div><div class="mock-desc">${w.desc}</div></div>`;
	const slot = row.querySelector('.slot-frame');
	const av = document.createElement('agent-avatar');
	av.setAttribute('kind', w.kind);
	av.setAttribute('size', '36');
	av.setAttribute('theme', 'light');
	slot.appendChild(av);
	procChecklist.appendChild(row);
	av.setDescriptor(normalizeDescriptor({ kind: w.kind, behavior: { spatialStage: false, bubbleInteraction: false } }));
	checklistAvatars.push(av);
}

for (const btn of frShapeRow.querySelectorAll('button')) {
	btn.onclick = () => {
		activeFraming().shape = btn.dataset.val;
		syncFramingUi();
		persistUploads();
	};
}
for (const btn of frFitRow.querySelectorAll('button')) {
	btn.onclick = () => {
		activeFraming().fit = btn.dataset.val;
		syncFramingUi();
		persistUploads();
	};
}
frAutoTrim.onchange = () => {
	activeFraming().autoTrim = frAutoTrim.checked;
	syncFramingUi();
	persistUploads();
};
frZoom.oninput = () => {
	activeFraming().zoom = Number(frZoom.value);
	syncFramingUi();
};
frZoom.onchange = () => persistUploads();
frReset.onclick = () => {
	Object.assign(activeFraming(), DEFAULT_FRAMING());
	syncFramingUi();
	persistUploads();
};

let dragStart = null;
frDragStage.addEventListener('pointerdown', (ev) => {
	frDragStage.setPointerCapture(ev.pointerId);
	frDragStage.classList.add('dragging');
	const fr = activeFraming();
	dragStart = { x: ev.clientX, y: ev.clientY, ox: fr.offsetX, oy: fr.offsetY };
});
frDragStage.addEventListener('pointermove', (ev) => {
	if (!dragStart) return;
	const fr = activeFraming();
	fr.offsetX = Math.max(-0.5, Math.min(0.5, dragStart.ox + (ev.clientX - dragStart.x) / 140));
	fr.offsetY = Math.max(-0.5, Math.min(0.5, dragStart.oy + (ev.clientY - dragStart.y) / 140));
	syncFramingUi();
});
const endDrag = () => {
	if (!dragStart) return;
	dragStart = null;
	frDragStage.classList.remove('dragging');
	persistUploads();
};
frDragStage.addEventListener('pointerup', endDrag);
frDragStage.addEventListener('pointercancel', endDrag);

copyJsonBtn.onclick = async () => {
	try {
		await navigator.clipboard.writeText(descriptorJson.textContent || '');
		copyJsonBtn.textContent = 'Copied ✓';
		setTimeout(() => {
			copyJsonBtn.textContent = 'Copy';
		}, 1400);
	} catch {
		return;
	}
};

const ingestFile = async (file) => {
	if (!file) return;
	const fallbackName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Uploaded';
	const name = ingestNameInput.value.trim() || fallbackName;
	ingestStatus.textContent = `Loading ${name}...`;
	const reader = new FileReader();
	reader.onload = async () => {
		const rawUrl = String(reader.result);
		const dataUrl = await compressForStorage(rawUrl, 768);
		const id = `upload-${Date.now()}`;
		const newAvatar = {
			id,
			name,
			kind: 'image',
			thumbUrl: dataUrl,
			sourceUrl: dataUrl,
			imageUrl: dataUrl,
			faceMode: 'original',
			framing: DEFAULT_FRAMING(),
			isOnboarding: true,
			onboardMessage: 'Starting onboarding...',
			parts: [],
			artifacts: [],
			enabledParts: {},
		};
		customAvatars.push(newAvatar);
		ingestNameInput.value = '';
		imageFileInput.value = '';
		ingestStatus.textContent = '';
		uploadPopover.classList.remove('open');
		state.selectedCustomId = id;
		setTab('rig');
		renderAll();
		await runImageOnboarding(newAvatar);
	};
	reader.readAsDataURL(file);
};

imageFileInput.addEventListener('change', (ev) => ingestFile(ev.target.files?.[0]));
dropZone.addEventListener('dragover', (ev) => {
	ev.preventDefault();
	dropZone.style.filter = 'brightness(1.1)';
});
dropZone.addEventListener('dragleave', () => {
	dropZone.style.filter = '';
});
dropZone.addEventListener('drop', (ev) => {
	ev.preventDefault();
	dropZone.style.filter = '';
	ingestFile(ev.dataTransfer?.files?.[0]);
});

const appendLog = (ev) => {
	const row = document.createElement('div');
	const t = String(ev.type || '');
	row.className = `log-row${t === 'CUSTOM' ? ' custom' : t === 'RUN_ERROR' ? ' err' : ''}`;
	row.textContent = JSON.stringify(ev);
	eventLog.prepend(row);
	while (eventLog.children.length > 30) eventLog.lastChild.remove();
};

const DEMO_SCENARIOS = {
	turn: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-1', runId: 'run-1' }],
		[450, { type: 'REASONING_START' }],
		[1400, { type: 'TOOL_CALL_START', toolCallId: 'tc_1', toolCallName: 'web_search' }],
		[1700, { type: 'TOOL_CALL_END', toolCallId: 'tc_1' }],
		[1800, { type: 'TOOL_CALL_START', toolCallId: 'tc_2', toolCallName: 'run_sql_query' }],
		[1600, { type: 'TOOL_CALL_END', toolCallId: 'tc_2' }],
		[400, { type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'surprised', intensity: 0.9, ttlMs: 1400 } }],
		[1000, { type: 'RUN_FINISHED', threadId: 'demo-1', runId: 'run-1' }],
	],
	waiting: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-2', runId: 'run-2' }],
		[1000, { type: 'TOOL_CALL_START', toolCallId: 'tc_3', toolCallName: 'prepare_deployment' }],
		[1200, { type: 'TOOL_CALL_END', toolCallId: 'tc_3' }],
		[500, { type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'confused', intensity: 0.8, ttlMs: 1500 } }],
		[1200, { type: 'RUN_FINISHED', threadId: 'demo-2', runId: 'run-2', result: { awaitingUserInput: true } }],
		[1800, { type: 'CUSTOM', name: 'avatar.activity', value: { activity: 'nudge', reason: 'awaiting_reply' } }],
	],
	error: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-3', runId: 'run-3' }],
		[900, { type: 'TOOL_CALL_START', toolCallId: 'tc_4', toolCallName: 'fetch_records' }],
		[1200, { type: 'RUN_ERROR', message: 'Upstream API timed out after 30s' }],
	],
};

const runScenario = async (scenario) => {
	activeStream?.abort();
	eventLog.innerHTML = '';
	const ctrl = new AbortController();
	activeStream = ctrl;
	for (const [delayMs, ev] of DEMO_SCENARIOS[scenario] || DEMO_SCENARIOS.turn) {
		if (ctrl.signal.aborted) return;
		if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
		if (ctrl.signal.aborted) return;
		appendLog(ev);
		for (const av of [...allCustomAvatars, heroProc]) av.handleAgUiEvent(ev);
	}
};

document.getElementById('play-turn').onclick = () => runScenario('turn');
document.getElementById('play-wait').onclick = () => runScenario('waiting');
document.getElementById('play-error').onclick = () => runScenario('error');

triggerBehaviour('idle');

fetch('./assets/gen/rig.json')
	.then((r) => r.json())
	.then((rig) => {
		customAvatars.push({
			id: 'gen',
			name: 'Gen',
			kind: 'puppet',
			archetype: 'standing-character',
			summary: '3D vinyl robot mascot with circular glass visor, held tablet & floating holographic screen.',
			thumbUrl: './assets/gen/source.webp',
			sourceUrl: './assets/gen/source.webp',
			puppet: rig,
			faceMode: 'original',
			framing: DEFAULT_FRAMING(),
			parts: GEN_CHARACTER_PARTS,
			artifacts: GEN_ARTIFACTS,
			enabledParts: { body: true, face: true, rightArm: true, leftArm: true, holo: true },
		});
		for (const saved of loadStoredUploads()) customAvatars.push(saved);
		const selParam = new URLSearchParams(location.search).get('avatar');
		if (selParam && customAvatars.some((c) => c.id === selParam)) {
			state.selectedCustomId = selParam;
		}
		renderAll();
		const h = (location.hash || '').replace('#', '');
		if (h === 'framing' || h === 'procedural' || h === 'rig') setTab(h);
	});
