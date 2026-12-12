import { analyzeAvatarImage } from './image-player.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_VISION_MODEL = 'gemini-2.5-flash';

const ONBOARD_PROMPT = `You are an expert 2D character rigging director analyzing an uploaded AI agent avatar image so a live animation engine can delineate and animate every visible anatomical part and surrounding prop accurately.

Inspect the image carefully and return ONLY valid JSON matching this exact schema:
{
  "archetype": "seated-desk" | "standing-character" | "portrait-bust" | "mascot-object",
  "summary": "One concise sentence describing the character, pose, clothing, and setting.",
  "accent": "#rrggbb dominant vibrant glow/brand color from the artwork",
  "groundY": 0.92,
  "hasVisorScreen": false,
  "recommendedFaceMode": "preserve" | "visor",
  "parts": [
    {
      "id": "unique-kebab-id",
      "label": "Specific anatomical label (e.g. Head, Face & Expression, Hair, Torso, Left Arm, Right Arm, Left Hand, Right Hand, Left Leg, Right Leg, Left Foot, Right Foot)",
      "role": "head" | "face" | "visor" | "hair" | "torso" | "arm_left" | "arm_right" | "hand_left" | "hand_right" | "hands_typing" | "leg_left" | "leg_right" | "foot_left" | "foot_right",
      "bbox": { "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0 },
      "pivot": { "x": 0.0, "y": 0.0 },
      "animation": "Short 4-8 word note of how this part moves"
    }
  ],
  "artifacts": [
    {
      "id": "unique-kebab-id",
      "label": "Specific prop label (e.g. Laptop Screen, Clipboard, Desk Lamp, Coffee Mug, Potted Plant, Office Chair, Desk, Floating HUD, Glasses, Pen)",
      "role": "monitor_screen" | "held_prop" | "floating_prop" | "coffee_steam" | "desk_lamp" | "desk_surface" | "chair" | "plant" | "desk_prop",
      "bbox": { "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0 },
      "animation": "Short 4-8 word note of how this artifact animates or anchors"
    }
  ],
  "behaviorPlan": {
    "idle": "Short phrase for idle animation",
    "thinking": "Short phrase for thinking animation",
    "tools": "Short phrase for tools/working animation",
    "done": "Short phrase for done animation",
    "sleep": "Short phrase for sleep animation",
    "nudge": "Short phrase for nudge animation"
  }
}

Strict delineation rules:
- Delineate EVERY visible anatomical part separately rather than lumping the whole body into 2 coarse boxes.
- For any standing or full-body character, break down ALL visible parts individually: head, face (or visor for a robot screen), hair (if distinct hair/hat/ears exist), torso, arm_left, arm_right, hand_left, hand_right, leg_left, leg_right, foot_left, foot_right.
- For a seated-desk character, delineate head, face (or visor), hair (if visible), torso, arm_left, arm_right, hand_left/hand_right (or hands_typing if resting on keyboard), any visible legs/feet under desk, plus separate artifacts for desk_surface, chair, monitor_screen, desk_lamp, coffee_steam, plant, desk_prop.
- For a portrait bust, delineate head, face (or visor), hair, torso/shoulders, and any visible hands or held props.
- Use image-viewer orientation consistently: *_left means the side closer to the left edge of the image (smaller x), *_right means the side closer to the right edge of the image (larger x).
- All bbox (x, y, w, h) and pivot (x, y) coordinates MUST be normalized 0.0 to 1.0 relative to full image width and height, tightly fitting the actual visible pixels.
- Set pivot to the natural anatomical joint (neck base for head, shoulder for arms, wrist for hands, hip for legs, ankle for feet, center for face/torso).
- Only include parts and artifacts that are ACTUALLY visible in the image. Never invent feet, mugs, or holograms if they are cropped out or absent.
- Set hasVisorScreen=true and recommendedFaceMode="visor" ONLY for robots/helmets with a dark screen/visor face; for humans, illustrated characters, or animals with real faces, set hasVisorScreen=false and recommendedFaceMode="preserve" and include a "face" part instead of "visor".
- Return between 4 and 12 anatomical parts when visible, and 0 to 8 distinct artifacts.`;

const clamp01 = (n) => Math.max(0, Math.min(1, Number.isFinite(Number(n)) ? Number(n) : 0));

const sanitizeBox = (b) => {
	if (!b || typeof b !== 'object') return null;
	const x = clamp01(b.x);
	const y = clamp01(b.y);
	const w = Math.max(0.025, Math.min(1 - x, clamp01(b.w)));
	const h = Math.max(0.025, Math.min(1 - y, clamp01(b.h)));
	return {
		x: Number(x.toFixed(4)),
		y: Number(y.toFixed(4)),
		w: Number(w.toFixed(4)),
		h: Number(h.toFixed(4)),
	};
};

const defaultPivotForRole = (role, bbox) => {
	const cx = bbox.x + bbox.w * 0.5;
	const cy = bbox.y + bbox.h * 0.5;
	if (role === 'head') return { x: Number(cx.toFixed(4)), y: Number((bbox.y + bbox.h * 0.9).toFixed(4)) };
	if (role === 'arm_left')
		return { x: Number((bbox.x + bbox.w * 0.8).toFixed(4)), y: Number((bbox.y + bbox.h * 0.2).toFixed(4)) };
	if (role === 'arm_right')
		return { x: Number((bbox.x + bbox.w * 0.2).toFixed(4)), y: Number((bbox.y + bbox.h * 0.2).toFixed(4)) };
	if (role === 'hand_left')
		return { x: Number((bbox.x + bbox.w * 0.75).toFixed(4)), y: Number((bbox.y + bbox.h * 0.25).toFixed(4)) };
	if (role === 'hand_right')
		return { x: Number((bbox.x + bbox.w * 0.25).toFixed(4)), y: Number((bbox.y + bbox.h * 0.25).toFixed(4)) };
	if (role === 'leg_left' || role === 'leg_right')
		return { x: Number(cx.toFixed(4)), y: Number((bbox.y + bbox.h * 0.1).toFixed(4)) };
	if (role === 'foot_left' || role === 'foot_right')
		return { x: Number(cx.toFixed(4)), y: Number((bbox.y + bbox.h * 0.25).toFixed(4)) };
	return { x: Number(cx.toFixed(4)), y: Number(cy.toFixed(4)) };
};

const sanitizePivot = (p, role, bbox) => {
	if (p && typeof p === 'object' && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
		return {
			x: Number(clamp01(p.x).toFixed(4)),
			y: Number(clamp01(p.y).toFixed(4)),
		};
	}
	return defaultPivotForRole(role, bbox);
};

const VALID_PART_ROLES = new Set([
	'head',
	'face',
	'visor',
	'hair',
	'torso',
	'arm_left',
	'arm_right',
	'hand_left',
	'hand_right',
	'hands_typing',
	'leg_left',
	'leg_right',
	'foot_left',
	'foot_right',
]);

const VALID_ARTIFACT_ROLES = new Set([
	'monitor_screen',
	'held_prop',
	'floating_prop',
	'coffee_steam',
	'desk_lamp',
	'desk_surface',
	'chair',
	'plant',
	'desk_prop',
]);

const loadImageElement = (source) =>
	new Promise((resolve, reject) => {
		if (typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement && source.complete) {
			resolve(source);
			return;
		}
		const el = new Image();
		el.crossOrigin = 'anonymous';
		el.onload = () => resolve(el);
		el.onerror = reject;
		el.src = String(source);
	});

const toDownscaledDataUrl = async (source, maxDim = 896) => {
	const img = await loadImageElement(source);
	const natW = img.naturalWidth || img.width || 1;
	const natH = img.naturalHeight || img.height || 1;
	const scale = Math.min(1, maxDim / Math.max(natW, natH));
	const w = Math.max(32, Math.round(natW * scale));
	const h = Math.max(32, Math.round(natH * scale));
	const cv = document.createElement('canvas');
	cv.width = w;
	cv.height = h;
	const ctx = cv.getContext('2d');
	ctx.fillStyle = '#e2e8f0';
	ctx.fillRect(0, 0, w, h);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(img, 0, 0, w, h);
	const dataUrl = cv.toDataURL('image/jpeg', 0.9);
	const comma = dataUrl.indexOf(',');
	return {
		mimeType: 'image/jpeg',
		base64: dataUrl.slice(comma + 1),
		width: natW,
		height: natH,
	};
};

const measureSilhouette = async (source) => {
	const fallback = {
		minX: 0.16,
		maxX: 0.84,
		minY: 0.06,
		maxY: 0.94,
		rowLeft: null,
		rowRight: null,
		h: 0,
		w: 0,
	};
	try {
		const img = await loadImageElement(source);
		const natW = img.naturalWidth || img.width || 1;
		const natH = img.naturalHeight || img.height || 1;
		const sc = Math.min(1, 160 / Math.max(natW, natH));
		const w = Math.max(24, Math.round(natW * sc));
		const h = Math.max(24, Math.round(natH * sc));
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = h;
		const ctx = cv.getContext('2d', { willReadFrequently: true });
		if (!ctx) return fallback;
		ctx.drawImage(img, 0, 0, w, h);
		const d = ctx.getImageData(0, 0, w, h).data;
		const rowLeft = new Float32Array(h);
		const rowRight = new Float32Array(h);
		let minX = w;
		let maxX = -1;
		let minY = h;
		let maxY = -1;
		for (let y = 0; y < h; y++) {
			let rl = w;
			let rr = -1;
			for (let x = 0; x < w; x++) {
				if (d[(y * w + x) * 4 + 3] > 24) {
					if (x < rl) rl = x;
					if (x > rr) rr = x;
				}
			}
			rowLeft[y] = rl < w ? rl / w : -1;
			rowRight[y] = rr >= 0 ? (rr + 1) / w : -1;
			if (rr >= 0) {
				if (rl < minX) minX = rl;
				if (rr > maxX) maxX = rr;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
		if (maxX <= minX || maxY <= minY) return fallback;
		return {
			minX: minX / w,
			maxX: (maxX + 1) / w,
			minY: minY / h,
			maxY: (maxY + 1) / h,
			pixels: d,
			rowLeft,
			rowRight,
			h,
			w,
		};
	} catch {
		return fallback;
	}
};

const sliceSpan = (sil, y0Frac, y1Frac) => {
	const bx0 = sil.minX;
	const bx1 = sil.maxX;
	const by0 = sil.minY;
	const by1 = sil.maxY;
	const bh = Math.max(0.05, by1 - by0);
	const absY0 = by0 + y0Frac * bh;
	const absY1 = by0 + y1Frac * bh;
	if (!sil.rowLeft || !sil.h) {
		return { x0: bx0, x1: bx1, y0: absY0, y1: absY1 };
	}
	const r0 = Math.max(0, Math.floor(absY0 * sil.h));
	const r1 = Math.min(sil.h - 1, Math.ceil(absY1 * sil.h));
	let lx = 1;
	let rx = 0;
	for (let r = r0; r <= r1; r++) {
		if (sil.rowLeft[r] >= 0 && sil.rowLeft[r] < lx) lx = sil.rowLeft[r];
		if (sil.rowRight[r] >= 0 && sil.rowRight[r] > rx) rx = sil.rowRight[r];
	}
	if (rx <= lx) return { x0: bx0, x1: bx1, y0: absY0, y1: absY1 };
	return { x0: lx, x1: rx, y0: absY0, y1: absY1 };
};

const headSpan = (sil, span, anchor) => {
	if (!sil.pixels) return span;
	const { w, h, pixels } = sil;
	const center = Math.floor(anchor * w);
	const rows = [];
	for (let y = Math.floor(h * span.y0); y < Math.min(h, Math.ceil(h * span.y1)); y++) {
		const opaque = (x) => x >= 0 && x < w && pixels[(y * w + x) * 4 + 3] > 140;
		if (!opaque(center)) continue;
		let l = center,
			r = center;
		while (opaque(l - 1)) l--;
		while (opaque(r + 1)) r++;
		rows.push({ x0: l / w, x1: (r + 1) / w });
	}
	if (rows.length < 4) return span;
	const edge = Math.floor(rows.length * 0.12);
	const x0 = rows.sort((a, b) => a.x0 - b.x0)[edge].x0;
	const x1 = rows.sort((a, b) => b.x1 - a.x1)[edge].x1;
	return x1 - x0 > 0.12 ? { ...span, x0, x1 } : span;
};

const mkPart = (id, label, role, x, y, w, h, animation) => {
	const bbox = sanitizeBox({ x, y, w, h });
	return {
		id,
		label,
		role,
		bbox,
		pivot: defaultPivotForRole(role, bbox),
		animation,
	};
};

export const buildLocalFallbackPlan = async (source) => {
	const [basic, sil] = await Promise.all([analyzeAvatarImage(source), measureSilhouette(source)]);
	const bw = Math.max(0.16, sil.maxX - sil.minX);
	const bh = Math.max(0.16, sil.maxY - sil.minY);
	const aspect = bw / bh;
	const isFullBody = bh > 0.62 && aspect < 1.12;
	const isSeatedWide = aspect >= 1.05;

	const headS = headSpan(
		sil,
		sliceSpan(sil, 0, isFullBody ? 0.3 : 0.4),
		basic.visor?.cx ?? (sil.maxX + sil.minX) / 2,
	);
	if (basic.visor) {
		const { cx, cy, ry } = basic.visor;
		const radius = Math.min(cx - headS.x0, headS.x1 - cx);
		if (radius > 0.06) {
			headS.x0 = cx - radius;
			headS.x1 = cx + radius;
			headS.y1 = Math.min(sil.maxY, Math.max(headS.y1, cy + ry * 1.55));
		}
	}
	const torsoS = sliceSpan(sil, isFullBody ? 0.28 : 0.38, isFullBody ? 0.66 : 0.88);
	const armS = sliceSpan(sil, isFullBody ? 0.3 : 0.42, isFullBody ? 0.64 : 0.82);

	const hW = Math.max(0.14, headS.x1 - headS.x0);
	const hCx = (headS.x0 + headS.x1) * 0.5;
	const tW = Math.max(0.18, torsoS.x1 - torsoS.x0);
	const tCx = (torsoS.x0 + torsoS.x1) * 0.5;

	const parts = [
		mkPart(
			'head',
			'Head',
			'head',
			hCx - hW * 0.5,
			headS.y0,
			hW,
			headS.y1 - headS.y0,
			'Gaze tilt, subtle nod & sleep droop',
		),
	];

	if (basic.visor) {
		parts.push(
			mkPart(
				'visor',
				'Visor / Face',
				'visor',
				basic.visor.cx - basic.visor.rx,
				basic.visor.cy - basic.visor.ry,
				basic.visor.rx * 2,
				basic.visor.ry * 2,
				'Selectable visor optics & expression',
			),
		);
	} else {
		parts.push(
			mkPart(
				'face',
				'Face',
				'face',
				hCx - hW * 0.3,
				headS.y0 + (headS.y1 - headS.y0) * 0.26,
				hW * 0.6,
				(headS.y1 - headS.y0) * 0.54,
				'Preserved expression with subtle gaze turn',
			),
		);
	}

	parts.push(
		mkPart(
			'torso',
			'Torso / Body',
			'torso',
			tCx - tW * 0.3,
			torsoS.y0,
			tW * 0.6,
			torsoS.y1 - torsoS.y0,
			'Breathing chest expansion & lean',
		),
	);

	const armSpanW = Math.max(0.12, armS.x1 - armS.x0);
	const armH = Math.max(0.12, armS.y1 - armS.y0);
	const lArmW = Math.max(0.1, armSpanW * 0.28);
	const rArmW = Math.max(0.1, armSpanW * 0.28);

	parts.push(
		mkPart(
			'arm-left',
			'Left Arm',
			'arm_left',
			armS.x0,
			armS.y0,
			lArmW,
			armH * 0.72,
			'Shoulder sway & thinking gesture',
		),
		mkPart(
			'arm-right',
			'Right Arm',
			'arm_right',
			armS.x1 - rArmW,
			armS.y0,
			rArmW,
			armH * 0.72,
			'Gesture reach & bubble knock on nudge',
		),
		mkPart(
			'hand-left',
			'Left Hand',
			'hand_left',
			armS.x0,
			armS.y0 + armH * 0.58,
			Math.max(0.08, lArmW * 0.85),
			Math.max(0.08, armH * 0.42),
			'Subtle wrist lift & active gesture',
		),
		mkPart(
			'hand-right',
			'Right Hand',
			'hand_right',
			armS.x1 - Math.max(0.08, rArmW * 0.85),
			armS.y0 + armH * 0.58,
			Math.max(0.08, rArmW * 0.85),
			Math.max(0.08, armH * 0.42),
			'Taps, points & reacts on tools',
		),
	);

	if (isFullBody) {
		const legS = sliceSpan(sil, 0.62, 0.88);
		const footS = sliceSpan(sil, 0.84, 1.0);
		const lCx = (legS.x0 + legS.x1) * 0.5;
		const halfLegW = Math.max(0.08, (legS.x1 - legS.x0) * 0.46);
		const fCx = (footS.x0 + footS.x1) * 0.5;
		const halfFootW = Math.max(0.08, (footS.x1 - footS.x0) * 0.46);

		parts.push(
			mkPart(
				'leg-left',
				'Left Leg',
				'leg_left',
				lCx - halfLegW,
				legS.y0,
				halfLegW * 0.92,
				legS.y1 - legS.y0,
				'Grounded stance & weight shift',
			),
			mkPart(
				'leg-right',
				'Right Leg',
				'leg_right',
				lCx + halfLegW * 0.08,
				legS.y0,
				halfLegW * 0.92,
				legS.y1 - legS.y0,
				'Grounded stance & bounce on done',
			),
			mkPart(
				'foot-left',
				'Left Foot',
				'foot_left',
				fCx - halfFootW,
				footS.y0,
				halfFootW * 0.92,
				footS.y1 - footS.y0,
				'Floor contact anchor & subtle tap',
			),
			mkPart(
				'foot-right',
				'Right Foot',
				'foot_right',
				fCx + halfFootW * 0.08,
				footS.y0,
				halfFootW * 0.92,
				footS.y1 - footS.y0,
				'Floor contact anchor & hop lift',
			),
		);
	}

	const artifacts = [];
	if (basic.holo) {
		artifacts.push({
			id: 'floating-prop',
			label: 'Floating Prop',
			role: 'floating_prop',
			bbox: basic.holo,
			animation: 'Levitates on tools, dims on sleep',
		});
	}

	const archetype = isSeatedWide ? 'seated-desk' : isFullBody ? 'standing-character' : 'portrait-bust';

	return {
		source: 'local-heuristic',
		archetype,
		summary: 'Parts estimated from the image outline. Check each region before use.',
		accent: basic.accent || '#22d3ee',
		groundY: basic.groundY ?? Number(sil.maxY.toFixed(3)),
		hasVisorScreen: !!basic.visor,
		recommendedFaceMode: basic.visor ? 'visor' : 'preserve',
		parts,
		artifacts,
		behaviorPlan: {
			idle: 'Grounded breathing, head sway & subtle arm poise',
			thinking: 'Thoughtful head tilt & arm lift toward chin',
			tools: 'Active hand gestures & upper-body focus',
			done: 'Upward spring hop, arm lift & emerald burst',
			sleep: 'Forward head droop, relaxed arms & drifting z Z Z',
			nudge: 'Leans across with right arm reach to knock bubble',
		},
		imageRig: {
			...basic,
			archetype,
			parts,
			artifacts,
		},
	};
};

export const onboardAvatarImage = async (source, options = {}) => {
	const { apiKey = '', model = DEFAULT_VISION_MODEL, onStage } = options;
	const emit = (stage, label) => {
		if (typeof onStage === 'function') onStage({ stage, label });
	};

	emit('prepare', 'Inspecting dimensions & alpha silhouette...');
	const basic = await analyzeAvatarImage(source);

	if (!apiKey || !String(apiKey).trim()) {
		emit('heuristic', 'Estimating anatomical regions from silhouette (no BYO key)...');
		const fallback = await buildLocalFallbackPlan(source);
		emit('done', 'Local anatomical estimate ready');
		return fallback;
	}

	emit('vision', 'Delineating head, face, arms, hands, legs, feet & props with Gemini...');
	const encoded = await toDownscaledDataUrl(source, 896);
	const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

	const res = await fetch(endpoint, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'x-goog-api-key': String(apiKey).trim(),
		},
		body: JSON.stringify({
			contents: [
				{
					parts: [
						{ text: ONBOARD_PROMPT },
						{
							inlineData: {
								mimeType: encoded.mimeType,
								data: encoded.base64,
							},
						},
					],
				},
			],
			generationConfig: {
				temperature: 0.15,
				responseMimeType: 'application/json',
			},
		}),
	});

	if (!res.ok) {
		const errText = await res.text().catch(() => '');
		throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 220) || res.statusText}`);
	}

	const json = await res.json();
	const rawText = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
	const cleaned = rawText
		.replace(/^```json\s*/i, '')
		.replace(/```\s*$/i, '')
		.trim();
	const parsed = JSON.parse(cleaned);

	emit('rig', 'Mapping anatomical joints, limbs, face & scene artifacts...');

	const parts = (Array.isArray(parsed.parts) ? parsed.parts : [])
		.map((p, idx) => {
			const bbox = sanitizeBox(p?.bbox);
			if (!bbox) return null;
			const role = VALID_PART_ROLES.has(p.role) ? p.role : 'torso';
			return {
				id: String(p.id || `${role}-${idx + 1}`),
				label: String(p.label || role),
				role,
				bbox,
				pivot: sanitizePivot(p?.pivot, role, bbox),
				animation: String(p.animation || 'Subtle organic motion'),
			};
		})
		.filter(Boolean);

	const artifacts = (Array.isArray(parsed.artifacts) ? parsed.artifacts : [])
		.map((a, idx) => {
			const bbox = sanitizeBox(a?.bbox);
			if (!bbox) return null;
			const role = VALID_ARTIFACT_ROLES.has(a.role) ? a.role : 'desk_prop';
			return {
				id: String(a.id || `${role}-${idx + 1}`),
				label: String(a.label || role),
				role,
				bbox,
				animation: String(a.animation || 'Subtle reactive accent'),
			};
		})
		.filter(Boolean);

	const accent =
		typeof parsed.accent === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.accent.trim())
			? parsed.accent.trim()
			: basic.accent || '#22d3ee';
	const groundY = Number(clamp01(parsed.groundY ?? basic.groundY ?? 0.92).toFixed(3));
	const visorPart = parsed.hasVisorScreen ? parts.find((p) => p.role === 'visor') : null;
	const holoArtifact = artifacts.find((a) => a.role === 'floating_prop');

	const imageRig = {
		groundY,
		accent,
		archetype: String(parsed.archetype || 'standing-character'),
		parts,
		artifacts,
		...(visorPart
			? {
					visor: {
						cx: Number((visorPart.bbox.x + visorPart.bbox.w * 0.5).toFixed(4)),
						cy: Number((visorPart.bbox.y + visorPart.bbox.h * 0.5).toFixed(4)),
						rx: Number((visorPart.bbox.w * 0.44).toFixed(4)),
						ry: Number((visorPart.bbox.h * 0.44).toFixed(4)),
						shape: 'circle',
					},
				}
			: {}),
		...(holoArtifact ? { holo: holoArtifact.bbox } : {}),
	};

	const plan = {
		source: 'gemini-vision',
		model,
		archetype: imageRig.archetype,
		summary: String(parsed.summary || 'Character delineated for live animation.'),
		accent,
		groundY,
		hasVisorScreen: !!visorPart,
		recommendedFaceMode: visorPart ? 'visor' : 'preserve',
		parts,
		artifacts,
		behaviorPlan: {
			idle: parsed.behaviorPlan?.idle || 'Calm breathing, head poise & subtle limb idle',
			thinking: parsed.behaviorPlan?.thinking || 'Focused head tilt & thoughtful gesture',
			tools: parsed.behaviorPlan?.tools || 'Active hand & arm working motion',
			done: parsed.behaviorPlan?.done || 'Upward completion beat & celebratory lift',
			sleep: parsed.behaviorPlan?.sleep || 'Resting droop, relaxed limbs & floating z Z Z',
			nudge: parsed.behaviorPlan?.nudge || 'Leans in with arm gesture to knock on bubble',
		},
		imageRig,
	};

	emit('done', 'Anatomical onboarding complete');
	return plan;
};
