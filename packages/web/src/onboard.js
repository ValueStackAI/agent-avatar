import { analyzeAvatarImage } from './image-player.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_VISION_MODEL = 'gemini-2.5-flash';

const ONBOARD_PROMPT = `You are an expert 2D character rigging director analyzing an uploaded AI agent avatar image so a live animation engine can animate it tastefully and accurately.

Inspect the image carefully and return ONLY valid JSON matching this exact schema:
{
  "archetype": "seated-desk" | "standing-character" | "portrait-bust" | "mascot-object",
  "summary": "One concise sentence describing the character and setting.",
  "accent": "#rrggbb dominant vibrant glow/brand color from the artwork",
  "groundY": 0.90,
  "hasVisorScreen": false,
  "recommendedFaceMode": "preserve" | "visor",
  "parts": [
    {
      "id": "unique-kebab-id",
      "label": "Short human label (e.g. Head & Glasses, Typing Hands, Right Arm, Torso)",
      "role": "head" | "torso" | "visor" | "arm_left" | "arm_right" | "hands_typing",
      "bbox": { "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0 },
      "animation": "Short 4-8 word note of how this part moves"
    }
  ],
  "artifacts": [
    {
      "id": "unique-kebab-id",
      "label": "Short human label (e.g. Laptop Screen, Coffee Mug, Desk Lamp, Floating HUD, Tablet)",
      "role": "monitor_screen" | "held_prop" | "floating_prop" | "coffee_steam" | "desk_lamp" | "desk_prop",
      "bbox": { "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0 },
      "animation": "Short 4-8 word note of how this artifact animates"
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

Rules:
- All bbox values (x, y, w, h) MUST be normalized 0.0 to 1.0 relative to full image width and height, tightly fitting the actual visible region.
- Only include parts and artifacts that are ACTUALLY visible in the image. Never invent a visor, coffee mug, or hologram if it is not present.
- Set hasVisorScreen=true and recommendedFaceMode="visor" ONLY for robots/helmets with a dark screen/visor face; for humans, illustrated characters, or animals with real faces, set hasVisorScreen=false and recommendedFaceMode="preserve".
- For a character sitting at a desk (like a writer/coder with a laptop or monitor), include head, torso, hands_typing (if hands/keyboard visible), monitor_screen (if a screen is visible), and any visible desk artifacts (coffee_steam for a hot mug/cup, desk_lamp for a lamp, desk_prop for notebooks/papers).
- Limit parts to 2-5 items and artifacts to 0-4 items.`;

const clamp01 = (n) => Math.max(0, Math.min(1, Number.isFinite(Number(n)) ? Number(n) : 0));

const sanitizeBox = (b) => {
	if (!b || typeof b !== 'object') return null;
	const x = clamp01(b.x);
	const y = clamp01(b.y);
	const w = Math.max(0.03, Math.min(1 - x, clamp01(b.w)));
	const h = Math.max(0.03, Math.min(1 - y, clamp01(b.h)));
	return {
		x: Number(x.toFixed(4)),
		y: Number(y.toFixed(4)),
		w: Number(w.toFixed(4)),
		h: Number(h.toFixed(4)),
	};
};

const VALID_PART_ROLES = new Set(['head', 'torso', 'visor', 'arm_left', 'arm_right', 'hands_typing']);
const VALID_ARTIFACT_ROLES = new Set([
	'monitor_screen',
	'held_prop',
	'floating_prop',
	'coffee_steam',
	'desk_lamp',
	'desk_prop',
]);

const toDownscaledDataUrl = async (source, maxDim = 768) => {
	const img = await new Promise((resolve, reject) => {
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
	const dataUrl = cv.toDataURL('image/jpeg', 0.88);
	const comma = dataUrl.indexOf(',');
	return {
		mimeType: 'image/jpeg',
		base64: dataUrl.slice(comma + 1),
		width: natW,
		height: natH,
	};
};

export const buildLocalFallbackPlan = async (source) => {
	const basic = await analyzeAvatarImage(source);
	const parts = [
		{
			id: 'head',
			label: 'Head & Upper Body',
			role: 'head',
			bbox: { x: 0.25, y: 0.08, w: 0.5, h: 0.36 },
			animation: 'Subtle gaze tilt, breathing & sleep droop',
		},
		{
			id: 'torso',
			label: 'Body / Posture',
			role: 'torso',
			bbox: { x: 0.2, y: 0.36, w: 0.6, h: 0.48 },
			animation: 'Grounded breathing & lean toward bubble',
		},
	];
	if (basic.visor) {
		parts.push({
			id: 'visor',
			label: 'Visor Screen',
			role: 'visor',
			bbox: {
				x: Number(Math.max(0, basic.visor.cx - basic.visor.rx).toFixed(4)),
				y: Number(Math.max(0, basic.visor.cy - basic.visor.ry).toFixed(4)),
				w: Number(Math.min(1, basic.visor.rx * 2).toFixed(4)),
				h: Number(Math.min(1, basic.visor.ry * 2).toFixed(4)),
			},
			animation: 'Live circular visor telemetry & optics',
		});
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
	return {
		source: 'local-heuristic',
		archetype: basic.visor ? 'standing-character' : 'portrait-bust',
		summary: 'Analyzed locally (add a BYO Gemini API key for full scene, hands, desk & artifact detection).',
		accent: basic.accent || '#22d3ee',
		groundY: basic.groundY ?? 0.88,
		hasVisorScreen: !!basic.visor,
		recommendedFaceMode: basic.visor ? 'visor' : 'preserve',
		parts,
		artifacts,
		behaviorPlan: {
			idle: 'Grounded breathing & cursor gaze sway',
			thinking: 'Thoughtful head tilt & subtle telemetry pulse',
			tools: 'Active focus posture & accent motes',
			done: 'Upward spring pop & emerald burst',
			sleep: 'Gentle forward droop & drifting z Z Z',
			nudge: 'Leans across to knock & dent the message bubble',
		},
		imageRig: {
			...basic,
			archetype: basic.visor ? 'standing-character' : 'portrait-bust',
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

	emit('prepare', 'Inspecting dimensions & alpha cutout...');
	const basic = await analyzeAvatarImage(source);

	if (!apiKey || !String(apiKey).trim()) {
		emit('heuristic', 'Running local geometry scan (no BYO key)...');
		const fallback = await buildLocalFallbackPlan(source);
		emit('done', 'Local assessment ready');
		return fallback;
	}

	emit('vision', 'Scanning character, posture & scene artifacts with Gemini...');
	const encoded = await toDownscaledDataUrl(source, 768);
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
				temperature: 0.2,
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
	const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
	const parsed = JSON.parse(cleaned);

	emit('rig', 'Mapping animatable joints, screens & artifacts...');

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
	const groundY = Number(clamp01(parsed.groundY ?? basic.groundY ?? 0.90).toFixed(3));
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
		summary: String(parsed.summary || 'Character analyzed for live animation.'),
		accent,
		groundY,
		hasVisorScreen: !!visorPart,
		recommendedFaceMode: visorPart ? 'visor' : 'preserve',
		parts,
		artifacts,
		behaviorPlan: {
			idle: parsed.behaviorPlan?.idle || 'Calm breathing & gaze sway',
			thinking: parsed.behaviorPlan?.thinking || 'Focused contemplation & subtle glow',
			tools: parsed.behaviorPlan?.tools || 'Active working motion',
			done: parsed.behaviorPlan?.done || 'Upward completion beat',
			sleep: parsed.behaviorPlan?.sleep || 'Resting droop & floating z Z Z',
			nudge: parsed.behaviorPlan?.nudge || 'Leans in to knock on message bubble',
		},
		imageRig,
	};

	emit('done', 'Onboarding complete');
	return plan;
};
