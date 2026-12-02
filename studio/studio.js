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

const heroBd = document.getElementById('hero-bd');
const hero = document.getElementById('hero');
const stageMirrors = ['sz-80', 'sz-64', 'sz-40'].map((id) => document.getElementById(id));
const framingEditor = document.getElementById('fr-editor');
const framingSlots = ['fr-slot-36', 'fr-sz-32', 'fr-sz-44', 'fr-sz-64', 'fr-sz-88', 'fr-chat-44', 'fr-chat-64'].map((id) =>
	document.getElementById(id)
);
const clippedAvatars = [framingEditor, ...framingSlots, ...stageMirrors];
const allAvatars = [heroBd, hero, ...clippedAvatars];

const bdBubble = document.getElementById('bd-bubble');
const bubble = document.getElementById('message-bubble');
const composer = document.getElementById('composer-input');
const statusMeta = document.getElementById('status-meta');
const bdStatusMeta = document.getElementById('bd-status-meta');
const bdLiveTitle = document.getElementById('bd-live-title');
const bdSourceTitle = document.getElementById('bd-source-title');
const bdArchetypeTag = document.getElementById('bd-archetype-tag');
const bdSourceImg = document.getElementById('bd-source-img');
const bdSummary = document.getElementById('bd-summary');
const calloutLayer = document.getElementById('callout-layer');
const scanOverlay = document.getElementById('scan-overlay');
const onboardBanner = document.getElementById('onboard-banner');
const onboardSpinner = document.getElementById('onboard-spinner');
const onboardStageText = document.getElementById('onboard-stage-text');
const onboardSub = document.getElementById('onboard-sub');
const bannerKeyBtn = document.getElementById('banner-key-btn');
const reanalyzeBtn = document.getElementById('reanalyze-btn');
const bdPartsList = document.getElementById('bd-parts-list');
const bdPartsCount = document.getElementById('bd-parts-count');
const bdArtifactsList = document.getElementById('bd-artifacts-list');
const bdArtifactsCount = document.getElementById('bd-artifacts-count');
const toggleBoxesBtn = document.getElementById('toggle-boxes-btn');
const bdCol4Step = document.getElementById('bd-col4-step');
const bdCol4Title = document.getElementById('bd-col4-title');
const faceChooser = document.getElementById('face-chooser');
const bdQuickBtns = document.getElementById('bd-quick-btns');
const bdInspectBtn = document.getElementById('bd-inspect-btn');
const tabBreakdown = document.getElementById('tab-breakdown');
const tabFraming = document.getElementById('tab-framing');
const tabStage = document.getElementById('tab-stage');
const viewBreakdown = document.getElementById('view-breakdown');
const viewFraming = document.getElementById('view-framing');
const viewStage = document.getElementById('view-stage');
const eventLog = document.getElementById('event-log');
const descriptorJson = document.getElementById('descriptor-json');
const copyJsonBtn = document.getElementById('copy-json');
const customGrid = document.getElementById('custom-grid');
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
const byoKeyBtn = document.getElementById('byo-key-btn');
const byoKeyDot = document.getElementById('byo-key-dot');
const byoKeyLabel = document.getElementById('byo-key-label');
const keyPopover = document.getElementById('key-popover');
const byoKeyInput = document.getElementById('byo-key-input');
const byoKeySave = document.getElementById('byo-key-save');
const byoKeyClear = document.getElementById('byo-key-clear');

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
		desc: 'Preserves the real artwork face cleanly with subtle glass sheen & sleep dim.',
	},
	{
		id: 'liquid',
		name: 'Liquid Core',
		tag: 'Living Orb',
		desc: 'Mounts the procedural Liquid living orb directly inside the curved visor.',
	},
	{
		id: 'glass',
		name: 'Glass Ball Core',
		tag: 'Living Orb',
		desc: 'Mounts the procedural Glass Ball avatar live inside the visor bezel.',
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

const roleGroupClass = (role, isArtifact) => {
	if (isArtifact) return 'artifact';
	if (role === 'torso') return 'grp-torso';
	if (role === 'arm_left' || role === 'arm_right' || role === 'hand_left' || role === 'hand_right' || role === 'hands_typing') {
		return 'grp-limb';
	}
	if (role === 'leg_left' || role === 'leg_right' || role === 'foot_left' || role === 'foot_right') {
		return 'grp-lower';
	}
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

const DEFAULT_FRAMING = () => ({
	shape: 'circle',
	fit: 'contain',
	autoTrim: true,
	zoom: 1,
	offsetX: 0,
	offsetY: 0,
});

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
	byoKeyLabel.textContent = hasKey ? 'BYO Gemini Key ✓' : 'Add BYO Gemini Key';
	byoKeyInput.value = getStoredKey();
};
syncKeyBadge();

byoKeyBtn.onclick = () => keyPopover.classList.toggle('open');
bannerKeyBtn.onclick = () => {
	keyPopover.classList.add('open');
	byoKeyInput.focus();
};
byoKeySave.onclick = () => {
	setStoredKey(byoKeyInput.value.trim());
	syncKeyBadge();
	keyPopover.classList.remove('open');
	const cur = currentCustom();
	if (cur && cur.kind === 'image') renderBreakdownPanel();
};
byoKeyClear.onclick = () => {
	setStoredKey('');
	syncKeyBadge();
	keyPopover.classList.remove('open');
	const cur = currentCustom();
	if (cur && cur.kind === 'image') renderBreakdownPanel();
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
	cv.width = 84;
	cv.height = 84;
	const ctx = cv.getContext('2d');
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	const scale = Math.min(84 / sw, 84 / sh);
	const dw = sw * scale;
	const dh = sh * scale;
	ctx.drawImage(img, sx, sy, sw, sh, (84 - dw) * 0.5, (84 - dh) * 0.5, dw, dh);
	return cv.toDataURL('image/webp', 0.86);
};

const compressForStorage = (dataUrl, maxDim = 640) =>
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

const customAvatars = [];
const state = {
	view: 'breakdown',
	selectedType: 'custom',
	selectedCustomId: 'gen',
	proceduralKind: 'glass',
	style: 'live',
	activeBehaviour: 'idle',
	inspectLayers: false,
	showBoxes: true,
	highlightedBoxId: null,
	proceduralFraming: DEFAULT_FRAMING(),
};
let activeStream = null;
let typingTimer = 0;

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

const currentCustom = () => customAvatars.find((c) => c.id === state.selectedCustomId) || null;

const activeFraming = () => {
	if (state.selectedType === 'custom') {
		const item = currentCustom();
		if (item) {
			if (!item.framing) item.framing = DEFAULT_FRAMING();
			return item.framing;
		}
	}
	return state.proceduralFraming;
};

const activeFaceMode = () => {
	const item = currentCustom();
	return item?.faceMode || 'original';
};

const setActiveBtn = (container, id) => {
	for (const b of container.querySelectorAll('button')) {
		b.classList.toggle('active', b.dataset.id === id);
	}
};

const setView = (next) => {
	state.view = next;
	const isBd = next === 'breakdown';
	const isFr = next === 'framing';
	const isSt = next === 'stage';
	tabBreakdown.classList.toggle('active', isBd);
	tabFraming.classList.toggle('active', isFr);
	tabStage.classList.toggle('active', isSt);
	viewBreakdown.classList.toggle('hidden', !isBd);
	viewFraming.classList.toggle('hidden', !isFr);
	viewStage.classList.toggle('hidden', !isSt);
	requestAnimationFrame(() => {
		for (const av of allAvatars) av.syncStage?.();
	});
};
tabBreakdown.onclick = () => setView('breakdown');
tabFraming.onclick = () => setView('framing');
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

toggleBoxesBtn.onclick = () => {
	state.showBoxes = !state.showBoxes;
	toggleBoxesBtn.textContent = state.showBoxes ? 'Boxes: On' : 'Boxes: Off';
	calloutLayer.classList.toggle('hidden-boxes', !state.showBoxes);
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

const buildCurrentDescriptor = () => {
	const isCustom = state.selectedType === 'custom' && !!currentCustom();
	const fr = activeFraming();
	const framingPayload = {
		fit: fr.fit,
		autoTrim: fr.autoTrim,
		zoom: fr.zoom,
		offsetX: fr.offsetX,
		offsetY: fr.offsetY,
	};
	if (isCustom) {
		const item = currentCustom();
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
	}
	return normalizeDescriptor({
		kind: state.proceduralKind,
		style: state.style,
		framing: framingPayload,
	});
};

const updateDescriptorCode = () => {
	const desc = buildCurrentDescriptor();
	const previewDesc = desc.imageUrl?.startsWith('data:')
		? { ...desc, imageUrl: '<uploaded-data-url>' }
		: desc;
	descriptorJson.textContent = JSON.stringify(previewDesc, null, 2);
};

const applyLiveOptions = () => {
	const item = currentCustom();
	if (!item) return;
	const opts = {
		faceMode: item.faceMode || 'original',
		enabledParts: { ...(item.enabledParts || {}) },
		inspectLayers: state.inspectLayers,
	};
	for (const av of allAvatars) av.setPuppetOptions?.(opts);
	updateDescriptorCode();
	persistUploads();
};

const syncFramingUi = () => {
	const fr = activeFraming();
	const isCustom = state.selectedType === 'custom' && !!currentCustom();
	const item = isCustom ? currentCustom() : null;
	const procMeta = AVATAR_CATALOG.find((a) => a.id === state.proceduralKind);

	frMockName.textContent = item ? item.name : procMeta?.name || state.proceduralKind;
	frMockRole.textContent = item ? item.archetype || 'Uploaded' : 'Procedural';
	frTrimWrap.style.display = item && item.kind === 'image' ? 'flex' : 'none';

	for (const b of frShapeRow.querySelectorAll('button')) {
		b.classList.toggle('active', b.dataset.val === fr.shape);
	}
	for (const b of frFitRow.querySelectorAll('button')) {
		b.classList.toggle('active', b.dataset.val === fr.fit);
	}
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

	const framingPatch = {
		fit: fr.fit,
		autoTrim: fr.autoTrim,
		zoom: fr.zoom,
		offsetX: fr.offsetX,
		offsetY: fr.offsetY,
	};
	for (const av of clippedAvatars) {
		av.setFraming?.(framingPatch);
	}
	updateDescriptorCode();
};

const renderBreakdownPanel = () => {
	const item = state.selectedType === 'custom' ? currentCustom() : null;
	if (!item) return;

	bdSourceTitle.textContent = item.name;
	bdArchetypeTag.textContent = item.archetype || '';
	bdArchetypeTag.style.display = item.archetype ? 'inline-block' : 'none';
	bdSourceImg.src = item.sourceUrl || item.thumbUrl;
	bdSummary.textContent = item.summary || '';
	scanOverlay.classList.toggle('active', !!item.isOnboarding);

	if (item.isOnboarding) {
		onboardBanner.classList.add('visible');
		onboardSpinner.style.display = 'block';
		onboardStageText.textContent = item.onboardMessage || 'Scanning image...';
		onboardSub.textContent = 'Analyzing composition, character parts, scene artifacts & animations';
		bannerKeyBtn.style.display = 'none';
		reanalyzeBtn.style.display = 'none';
		bdPartsList.innerHTML = '<div class="shimmer-card"></div><div class="shimmer-card"></div><div class="shimmer-card"></div><div class="shimmer-card"></div>';
		bdArtifactsList.innerHTML = '<div class="shimmer-card"></div><div class="shimmer-card"></div>';
		faceChooser.innerHTML = '<div class="shimmer-card"></div><div class="shimmer-card"></div>';
		calloutLayer.innerHTML = '';
		return;
	}

	if (item.kind === 'image') {
		onboardBanner.classList.add('visible');
		onboardSpinner.style.display = 'none';
		const hasKey = Boolean(getStoredKey().trim());
		const isGemini = item.planSource === 'gemini-vision';
		onboardStageText.textContent = item.onboardError
			? `Vision scan error: ${item.onboardError}`
			: isGemini
				? `Onboarded with Gemini Vision (${item.archetype})`
				: 'Local geometry scan only — add a BYO Gemini key to detect desks, hands, monitors & props';
		onboardSub.textContent = isGemini
			? item.summary
			: hasKey
				? 'Key saved — click Re-analyze with Gemini to run full Vision onboarding.'
				: 'Paste your Gemini API key once (stored locally in your browser) to enable Vision onboarding.';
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
				<div class="part-name">${p.label}<span class="part-role-tag${grp ? ` ${grp}` : ''}">${shortRoleLabel(p.role)}</span></div>
				<div class="part-role">${p.animation || p.role}</div>
			</div>
			<span class="pill-toggle">${active ? 'ON' : 'OFF'}</span>
		`;
		tile.onmouseenter = () => highlightCallout(p.id);
		tile.onmouseleave = () => highlightCallout(null);
		tile.onclick = () => {
			item.enabledParts = { ...(item.enabledParts || {}), [tKey]: !active };
			applyLiveOptions();
			renderBreakdownPanel();
		};
		bdPartsList.appendChild(tile);
	}

	bdArtifactsList.innerHTML = '';
	const arts = item.artifacts || [];
	bdArtifactsCount.textContent = `${arts.length} props`;
	if (!arts.length) {
		bdArtifactsList.innerHTML = '<div class="empty-note">No separate artifacts detected yet. Add a BYO Gemini key and click <b>Re-analyze with Gemini</b> to detect desks, chairs, screens, coffee mugs, lamps, plants, or held props.</div>';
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
					<div class="part-name">${a.label}<span class="part-role-tag artifact">${shortRoleLabel(a.role)}</span></div>
					<div class="part-role">${a.animation || a.role}</div>
				</div>
				<span class="pill-toggle">${toggleable ? (active ? 'ON' : 'OFF') : 'HELD'}</span>
			`;
			tile.onmouseenter = () => highlightCallout(a.id);
			tile.onmouseleave = () => highlightCallout(null);
			if (toggleable) {
				tile.onclick = () => {
					item.enabledParts = { ...(item.enabledParts || {}), [tKey]: !active };
					applyLiveOptions();
					renderBreakdownPanel();
				};
			}
			bdArtifactsList.appendChild(tile);
		}
	}

	faceChooser.innerHTML = '';
	const hasVisorChoice = item.kind === 'puppet' || Boolean(item.imageRig?.visor);
	const curFace = item.faceMode || 'original';

	if (hasVisorChoice) {
		bdCol4Step.textContent = '4 · Choose Face Inside Visor';
		bdCol4Title.textContent = 'Pick how the head aperture animates';
		for (const fm of FACE_MODES) {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = `face-opt${curFace === fm.id ? ' active' : ''}`;
			b.innerHTML = `
				<div class="face-opt-name"><span>${fm.name}</span><span class="face-tag">${fm.tag}</span></div>
				<div class="face-opt-desc">${fm.desc}</div>
			`;
			b.onclick = () => {
				item.faceMode = fm.id;
				applyLiveOptions();
				renderBreakdownPanel();
			};
			faceChooser.appendChild(b);
		}
	} else {
		bdCol4Step.textContent = '4 · Tailored Behaviour Plan';
		bdCol4Title.textContent = 'Preserving original face + scene motion';
	}

	if (item.kind === 'image' && item.behaviorPlan) {
		const plan = item.behaviorPlan;
		const wrap = document.createElement('div');
		wrap.className = 'plan-row';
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
			wrap.appendChild(row);
		}
		faceChooser.appendChild(wrap);
	}

	const faceMeta = FACE_MODES.find((f) => f.id === curFace);
	if (item.kind === 'puppet') {
		bdLiveTitle.textContent = `${item.name} · ${faceMeta?.name || curFace} face`;
		bdStatusMeta.textContent = `Face: ${faceMeta?.name || curFace} · Articulated 5-layer puppet`;
		bdInspectBtn.style.display = 'inline-block';
		bdInspectBtn.classList.toggle('active', state.inspectLayers);
	} else {
		bdLiveTitle.textContent = `${item.name} · ${item.archetype || 'Scene rig'}`;
		const activeCount = [...(item.parts || []), ...(item.artifacts || [])].filter((x) => item.enabledParts?.[x.id] !== false).length;
		const totalCount = (item.parts || []).length + (item.artifacts || []).length;
		bdStatusMeta.textContent = `${activeCount}/${totalCount} regions animated · Face: ${hasVisorChoice ? faceMeta?.name || curFace : 'Original preserved'}`;
		bdInspectBtn.style.display = 'none';
	}
};

bdInspectBtn.onclick = () => {
	state.inspectLayers = !state.inspectLayers;
	applyLiveOptions();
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
		tagEl.textContent = item.isOnboarding
			? 'Scanning...'
			: item.kind === 'puppet'
				? '5-layer rig'
				: item.planSource === 'gemini-vision'
					? item.archetype || 'Vision rig'
					: 'Local scan';
		nameWrap.appendChild(nameEl);
		nameWrap.appendChild(tagEl);
		b.appendChild(thumb);
		b.appendChild(nameWrap);

		if (item.id !== 'gen') {
			const del = document.createElement('span');
			del.className = 'custom-del';
			del.title = `Remove ${item.name}`;
			del.textContent = '×';
			del.onclick = (ev) => {
				ev.stopPropagation();
				const idx = customAvatars.findIndex((c) => c.id === item.id);
				if (idx >= 0) customAvatars.splice(idx, 1);
				if (state.selectedCustomId === item.id) {
					state.selectedCustomId = customAvatars[0]?.id || 'gen';
				}
				persistUploads();
				renderCustomList();
				renderAll();
			};
			b.appendChild(del);
		}

		b.onclick = () => {
			state.selectedType = 'custom';
			state.selectedCustomId = item.id;
			if (state.view === 'stage') setView('breakdown');
			renderAll();
		};
		customGrid.appendChild(b);
	}
};

const renderAll = () => {
	const isCustom = state.selectedType === 'custom' && !!currentCustom();
	styleSection.style.display = isCustom ? 'none' : 'block';
	tabBreakdown.style.display = isCustom ? 'inline-block' : 'none';
	if (!isCustom && state.view === 'breakdown') setView('framing');

	setActiveBtn(customGrid, isCustom ? state.selectedCustomId : '');
	setActiveBtn(avatarGrid, isCustom ? '' : state.proceduralKind);
	setActiveBtn(styleGrid, state.style);
	renderBreakdownPanel();

	const desc = buildCurrentDescriptor();
	if (isCustom) {
		const item = currentCustom();
		statusMeta.textContent =
			item.kind === 'puppet'
				? `${item.name} · decomposed puppet (${item.faceMode || 'original'} face)`
				: `${item.name} · ${item.archetype || 'uploaded image'}`;
	} else {
		const meta = AVATAR_CATALOG.find((a) => a.id === state.proceduralKind);
		statusMeta.textContent = `${meta?.name || state.proceduralKind} · ${state.style} (@agent-avatar/web)`;
	}

	const heroDesc = {
		...desc,
		framing: { fit: 'contain', autoTrim: true, zoom: 1, offsetX: 0, offsetY: 0 },
	};
	const slotDesc = {
		...desc,
		behavior: { ...desc.behavior, spatialStage: false, bubbleInteraction: false },
	};

	for (const av of [heroBd, hero]) {
		av.setDescriptor(heroDesc);
		if (isCustom) {
			const item = currentCustom();
			av.setPuppetOptions?.({
				faceMode: item.faceMode || 'original',
				enabledParts: { ...(item.enabledParts || {}) },
				inspectLayers: state.inspectLayers,
			});
		}
		av.setActivity(state.activeBehaviour);
	}

	for (const av of clippedAvatars) {
		av.setDescriptor(slotDesc);
		if (isCustom) {
			const item = currentCustom();
			av.setPuppetOptions?.({
				faceMode: item.faceMode || 'original',
				enabledParts: { ...(item.enabledParts || {}) },
				inspectLayers: false,
			});
		}
		av.setActivity(state.activeBehaviour);
	}

	heroBd.setAnchors({ message: bdBubble, composer });
	hero.setAnchors({ message: bubble, composer });
	syncFramingUi();
};

const runImageOnboarding = async (item) => {
	item.isOnboarding = true;
	item.onboardError = '';
	item.onboardMessage = 'Starting image onboarding...';
	renderCustomList();
	renderBreakdownPanel();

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
				if (state.selectedCustomId === item.id) {
					onboardStageText.textContent = label;
				}
			},
		});

		item.planSource = plan.source;
		item.archetype = plan.archetype;
		item.summary = plan.summary;
		item.hasVisorScreen = plan.hasVisorScreen;
		item.behaviorPlan = plan.behaviorPlan;
		item.imageRig = { ...plan.imageRig, faceMode: item.faceMode || 'original' };
		item.parts = plan.parts.map((p) => ({
			...p,
			thumb: cropThumbFromImage(imgEl, p.bbox),
		}));
		item.artifacts = plan.artifacts.map((a) => ({
			...a,
			thumb: cropThumbFromImage(imgEl, a.bbox),
		}));
		item.enabledParts = {};
		for (const p of [...item.parts, ...item.artifacts]) {
			item.enabledParts[p.id] = true;
		}
	} catch (err) {
		item.onboardError = err?.message || String(err);
		item.planSource = 'local-heuristic';
	} finally {
		item.isOnboarding = false;
		persistUploads();
		renderCustomList();
		renderAll();
	}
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
		if (state.view === 'breakdown') setView('framing');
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
	const fr = activeFraming();
	Object.assign(fr, DEFAULT_FRAMING());
	syncFramingUi();
	persistUploads();
};

let dragStart = null;
frDragStage.addEventListener('pointerdown', (ev) => {
	frDragStage.setPointerCapture(ev.pointerId);
	frDragStage.classList.add('dragging');
	const fr = activeFraming();
	dragStart = {
		x: ev.clientX,
		y: ev.clientY,
		ox: fr.offsetX,
		oy: fr.offsetY,
	};
});
frDragStage.addEventListener('pointermove', (ev) => {
	if (!dragStart) return;
	const fr = activeFraming();
	fr.offsetX = Math.max(-0.5, Math.min(0.5, dragStart.ox + (ev.clientX - dragStart.x) / 128));
	fr.offsetY = Math.max(-0.5, Math.min(0.5, dragStart.oy + (ev.clientY - dragStart.y) / 128));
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

toggleIngestBtn.onclick = () => {
	const open = !ingestBox.classList.contains('open');
	ingestBox.classList.toggle('open', open);
	toggleIngestBtn.textContent = open ? 'Close' : '+ Upload';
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
			onboardMessage: 'Starting Vision onboarding...',
			parts: [],
			artifacts: [],
			enabledParts: {},
		};
		customAvatars.push(newAvatar);
		ingestNameInput.value = '';
		imageFileInput.value = '';
		ingestStatus.textContent = `Added "${name}" — onboarding in progress.`;
		ingestBox.classList.remove('open');
		toggleIngestBtn.textContent = '+ Upload';
		state.selectedType = 'custom';
		state.selectedCustomId = id;
		setView('breakdown');
		renderCustomList();
		renderAll();
		await runImageOnboarding(newAvatar);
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
			archetype: 'standing-character',
			summary: '3D vinyl robot mascot with circular glass visor, held tablet & floating holographic screen.',
			thumbUrl: './assets/gen/source.webp',
			sourceUrl: './assets/gen/source.webp',
			puppet: rig,
			faceMode: 'original',
			framing: DEFAULT_FRAMING(),
			parts: GEN_CHARACTER_PARTS,
			artifacts: GEN_ARTIFACTS,
			enabledParts: {
				body: true,
				face: true,
				rightArm: true,
				leftArm: true,
				holo: true,
			},
		});
		for (const saved of loadStoredUploads()) {
			customAvatars.push(saved);
		}
		const selParam = new URLSearchParams(location.search).get('avatar');
		if (selParam && customAvatars.some((c) => c.id === selParam)) {
			state.selectedType = 'custom';
			state.selectedCustomId = selParam;
		}
		renderCustomList();
		renderAll();
		const h = (location.hash || '').replace('#', '');
		if (h === 'framing' || h === 'stage' || h === 'breakdown') setView(h);
	});
