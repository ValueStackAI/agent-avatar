import { createMotion, durations } from './studio-motion.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;

const engineClips = Object.freeze({
	thinking: 'think',
	searching: 'search',
	working: 'tools',
	sleeping: 'sleep',
});
const actionFor = (activity) =>
	Object.hasOwn(engineClips, activity)
		? engineClips[activity]
		: Object.hasOwn(durations, activity)
			? activity
			: 'idle';
const ease = (time, start, end) => {
	const u = clamp((time - start) / (end - start), 0, 1);
	return u * u * (3 - 2 * u);
};
const beat = (t, start, peak, end) => ease(t, start, peak) * (1 - ease(t, peak, end));
const glance = (t) => ease(t, 0.4, 0.78) - ease(t, 1.45, 1.9) + ease(t, 2.7, 3.1) - ease(t, 3.52, 3.96);
const searchSweep = (t) =>
	-ease(t, 0, 0.78) + 2 * ease(t, 1.34, 2.55) - 0.78 * ease(t, 2.87, 3.32) - 0.22 * ease(t, 3.86, 4.48);
const gazeFor = (action, t, pointer) => {
	switch (action) {
		case 'search':
			return [searchSweep(t + 0.16), 0.48 * Math.sin(3.2 * t)];
		case 'think': {
			const up = ease(t, 0.54, 1.02) - ease(t, 3.8, 4.44);
			return [0.58 * up - 0.3 * beat(t, 0, 0.37, 0.88), 0.5 * beat(t, 0, 0.37, 0.88) - 0.72 * up];
		}
		case 'waiting':
			return [0.78 * glance(t), 0.55 * glance(t)];
		case 'nudge':
			return [0.79 * (1 - ease(t, 2.11, 2.82)), -0.08];
		case 'tools':
			return [0.66 * Math.sin((t * Math.PI * 4) / durations.tools), 0.6];
		case 'reading':
			return [0.61 * Math.sin(t * 6.28), 0.36];
		default:
			return pointer;
	}
};

const hexToRgb = (hex) => {
	const m = String(hex || '#22d3ee').replace('#', '');
	const full =
		m.length === 3
			? m
					.split('')
					.map((c) => c + c)
					.join('')
			: m.padEnd(6, '0');
	const n = parseInt(full.slice(0, 6), 16);
	if (Number.isNaN(n)) return [34, 211, 238];
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const rgbToHex = (r, g, b) =>
	'#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

const rgbaStr = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`;

const loadImageElement = (source) =>
	new Promise((resolve, reject) => {
		if (typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement) {
			if (source.complete && source.naturalWidth > 0) {
				resolve(source);
				return;
			}
			source.addEventListener('load', () => resolve(source), { once: true });
			source.addEventListener('error', reject, { once: true });
			return;
		}
		const img = new Image();
		img.crossOrigin = 'anonymous';
		let objectUrl = null;
		const cleanup = () => {
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
		img.onload = () => {
			cleanup();
			resolve(img);
		};
		img.onerror = (err) => {
			cleanup();
			reject(err);
		};
		if (typeof Blob !== 'undefined' && source instanceof Blob) {
			objectUrl = URL.createObjectURL(source);
			img.src = objectUrl;
		} else {
			img.src = String(source);
		}
	});

export const analyzeAvatarImage = async (source) => {
	const fallback = { groundY: 0.88, accent: '#22d3ee' };
	if (typeof document === 'undefined' || !source) return fallback;
	let img;
	try {
		img = await loadImageElement(source);
	} catch {
		return fallback;
	}
	const natW = img.naturalWidth || img.width || 1;
	const natH = img.naturalHeight || img.height || 1;
	const maxDim = 192;
	const scale = Math.min(1, maxDim / Math.max(natW, natH));
	const w = Math.max(24, Math.round(natW * scale));
	const h = Math.max(24, Math.round(natH * scale));
	const cv = document.createElement('canvas');
	cv.width = w;
	cv.height = h;
	const ctx = cv.getContext('2d', { willReadFrequently: true });
	if (!ctx) return fallback;
	ctx.drawImage(img, 0, 0, w, h);
	let data;
	try {
		data = ctx.getImageData(0, 0, w, h).data;
	} catch {
		return fallback;
	}

	let minY = h;
	let maxY = 0;
	const bins = new Float32Array(24);
	const binR = new Float32Array(24);
	const binG = new Float32Array(24);
	const binB = new Float32Array(24);

	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const idx = (y * w + x) * 4;
			const a = data[idx + 3];
			if (a < 24) continue;
			if (y < minY) minY = y;
			if (y > maxY) maxY = y;
			const r = data[idx] / 255;
			const g = data[idx + 1] / 255;
			const b = data[idx + 2] / 255;
			const mx = Math.max(r, g, b);
			const mn = Math.min(r, g, b);
			const d = mx - mn;
			if (d > 0.22 && mx > 0.35) {
				let hue = 0;
				if (mx === r) hue = ((g - b) / d + (g < b ? 6 : 0)) / 6;
				else if (mx === g) hue = ((b - r) / d + 2) / 6;
				else hue = ((r - g) / d + 4) / 6;
				const bi = Math.min(23, Math.floor(hue * 24));
				const wt = d * mx;
				bins[bi] += wt;
				binR[bi] += data[idx] * wt;
				binG[bi] += data[idx + 1] * wt;
				binB[bi] += data[idx + 2] * wt;
			}
		}
	}

	let bestBin = -1;
	let bestScore = 0;
	for (let i = 0; i < 24; i++) {
		if (bins[i] > bestScore) {
			bestScore = bins[i];
			bestBin = i;
		}
	}
	const accent =
		bestBin >= 0 && bestScore > 12
			? rgbToHex(binR[bestBin] / bestScore, binG[bestBin] / bestScore, binB[bestBin] / bestScore)
			: '#22d3ee';
	const groundY = maxY > minY ? clamp(Number((maxY / h).toFixed(3)), 0.68, 0.96) : 0.88;

	const rig = { groundY, accent };

	const ux0 = Math.floor(w * 0.24);
	const ux1 = Math.ceil(w * 0.76);
	const uy0 = Math.floor(h * 0.14);
	const uy1 = Math.ceil(h * 0.42);
	const darkMask = new Uint8Array(w * h);
	for (let y = uy0; y < uy1; y++) {
		for (let x = ux0; x < ux1; x++) {
			const idx = (y * w + x) * 4;
			const a = data[idx + 3];
			if (a < 180) continue;
			const r = data[idx];
			const g = data[idx + 1];
			const b = data[idx + 2];
			const lum = 0.299 * r + 0.587 * g + 0.114 * b;
			const chroma = Math.max(r, g, b) - Math.min(r, g, b);
			if (lum < 56 || (chroma > 48 && lum < 210)) {
				darkMask[y * w + x] = 1;
			}
		}
	}

	const visited = new Uint8Array(w * h);
	let bestComp = null;
	const queue = new Int32Array(w * h);
	for (let y = uy0; y < uy1; y++) {
		for (let x = ux0; x < ux1; x++) {
			const p = y * w + x;
			if (!darkMask[p] || visited[p]) continue;
			let head = 0;
			let tail = 0;
			queue[tail++] = p;
			visited[p] = 1;
			let count = 0;
			let bx0 = x;
			let bx1 = x;
			let by0 = y;
			let by1 = y;
			while (head < tail) {
				const cur = queue[head++];
				const cx = cur % w;
				const cy = (cur / w) | 0;
				count++;
				if (cx < bx0) bx0 = cx;
				if (cx > bx1) bx1 = cx;
				if (cy < by0) by0 = cy;
				if (cy > by1) by1 = cy;
				const neighbors = [cur - 1, cur + 1, cur - w, cur + w];
				for (const np of neighbors) {
					if (np < 0 || np >= w * h || visited[np] || !darkMask[np]) continue;
					const nx = np % w;
					if (Math.abs(nx - cx) > 1) continue;
					visited[np] = 1;
					queue[tail++] = np;
				}
			}
			const cw = bx1 - bx0 + 1;
			const ch = by1 - by0 + 1;
			const area = cw * ch;
			const fill = count / Math.max(1, area);
			const aspect = cw / Math.max(1, ch);
			if (
				cw >= w * 0.12 &&
				cw <= w * 0.42 &&
				ch >= h * 0.08 &&
				ch <= h * 0.34 &&
				aspect >= 0.72 &&
				aspect <= 1.38 &&
				fill >= 0.56
			) {
				let ringBright = 0;
				let ringTotal = 0;
				const midX = (bx0 + bx1) * 0.5;
				const midY = (by0 + by1) * 0.5;
				const rrX = cw * 0.58;
				const rrY = ch * 0.58;
				for (let k = 0; k < 24; k++) {
					const ang = (k / 24) * Math.PI * 2;
					const sx = Math.round(midX + Math.cos(ang) * rrX);
					const sy = Math.round(midY + Math.sin(ang) * rrY);
					if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
					const si = (sy * w + sx) * 4;
					if (data[si + 3] < 160) continue;
					ringTotal++;
					const lum = 0.299 * data[si] + 0.587 * data[si + 1] + 0.114 * data[si + 2];
					if (lum > 145) ringBright++;
				}
				if (ringTotal >= 14 && ringBright / ringTotal >= 0.65) {
					if (!bestComp || count > bestComp.count) {
						bestComp = { count, bx0, bx1, by0, by1 };
					}
				}
			}
		}
	}

	if (bestComp) {
		const vcx = ((bestComp.bx0 + bestComp.bx1) * 0.5) / w;
		const vcy = ((bestComp.by0 + bestComp.by1) * 0.5) / h;
		const vrx = (((bestComp.bx1 - bestComp.bx0) * 0.5) / w) * 0.83;
		const vry = (((bestComp.by1 - bestComp.by0) * 0.5) / h) * 0.83;
		rig.visor = {
			cx: Number(vcx.toFixed(4)),
			cy: Number(vcy.toFixed(4)),
			rx: Number(vrx.toFixed(4)),
			ry: Number(vry.toFixed(4)),
			shape: 'circle',
		};
	}

	const hx0 = Math.floor(w * 0.66);
	const hy0 = Math.floor(h * 0.14);
	const hy1 = Math.ceil(h * 0.45);
	let pMinX = w;
	let pMaxX = 0;
	let pMinY = h;
	let pMaxY = 0;
	let pCount = 0;
	let glowScore = 0;
	let tapX = 0;
	let tapY = 0;
	for (let y = hy0; y < hy1; y++) {
		for (let x = hx0; x < w; x++) {
			const idx = (y * w + x) * 4;
			const a = data[idx + 3];
			if (a < 28) continue;
			const r = data[idx];
			const g = data[idx + 1];
			const b = data[idx + 2];
			const chroma = Math.max(r, g, b) - Math.min(r, g, b);
			const isHolo = (a < 245 && a > 32) || (chroma > 36 && (b > r + 14 || g > r + 12));
			if (isHolo) {
				pCount++;
				if (x < pMinX) pMinX = x;
				if (x > pMaxX) pMaxX = x;
				if (y < pMinY) pMinY = y;
				if (y > pMaxY) pMaxY = y;
				const sc = g + b - r * 0.35;
				if (y > hy0 + (hy1 - hy0) * 0.45 && sc > glowScore) {
					glowScore = sc;
					tapX = x;
					tapY = y;
				}
			}
		}
	}

	if (pCount >= w * h * 0.015 && pMaxX > pMinX + 4 && pMaxY > pMinY + 4) {
		rig.holo = {
			x: Number((pMinX / w).toFixed(4)),
			y: Number((pMinY / h).toFixed(4)),
			w: Number(((pMaxX - pMinX) / w).toFixed(4)),
			h: Number(((pMaxY - pMinY) / h).toFixed(4)),
		};
		if (glowScore > 0) {
			rig.tapPoint = {
				x: Number((tapX / w).toFixed(4)),
				y: Number((tapY / h).toFixed(4)),
			};
		}
	}

	return rig;
};

const STYLE_CODE = {
	live: 0,
	sketch: 1,
	riso: 2,
	hologram: 3,
	pixel: 4,
	crt: 5,
	chrome: 6,
	thermal: 7,
};

const VS_SRC = `
	precision mediump float;
	attribute vec2 aUv;
	varying vec2 vUv;
	varying float vHighlight;
	uniform float uAspect;
	uniform float uImgAspect;
	uniform float uScale;
	uniform vec2 uOffset;
	uniform float uGroundY;
	uniform float uBreath;
	uniform float uBendX;
	uniform float uBendY;
	uniform float uHeadTilt;
	uniform float uSquash;
	uniform float uHoloLift;
	uniform float uHoloTilt;
	uniform float uTapPulse;
	uniform float uTabletLift;
	uniform float uHasHolo;
	uniform vec4 uHoloRect;
	uniform float uHasHead;
	uniform vec4 uHeadRect;
	uniform vec2 uHeadPivot;
	uniform float uHasLeftArm;
	uniform vec4 uLeftArmRect;
	uniform vec2 uLeftArmPivot;
	uniform vec3 uLeftArmMotion;
	uniform float uHasRightArm;
	uniform vec4 uRightArmRect;
	uniform vec2 uRightArmPivot;
	uniform vec3 uRightArmMotion;
	uniform float uHasLegs;
	uniform vec4 uLegsRect;
	uniform vec2 uLegsMotion;
	uniform float uHasHair;
	uniform vec4 uHairRect;
	uniform float uHairSway;
	uniform float uHasHands;
	uniform vec4 uHandsRect;
	uniform float uTypingPulse;
	uniform float uIsSeated;
	uniform vec2 uGaze;

	float rectWeight(vec2 uv, vec4 r, float feather) {
		return smoothstep(r.x - feather, r.x + feather * 0.7, uv.x)
			* (1.0 - smoothstep(r.x + r.z - feather * 0.7, r.x + r.z + feather, uv.x))
			* smoothstep(r.y - feather, r.y + feather * 0.7, uv.y)
			* (1.0 - smoothstep(r.y + r.w - feather * 0.7, r.y + r.w + feather, uv.y));
	}

	vec2 rotAround(vec2 pt, vec2 piv, float ang) {
		vec2 d = pt - piv;
		float c = cos(ang);
		float s = sin(ang);
		return piv + vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
	}

	void main() {
		vUv = aUv;
		float u = aUv.x;
		float v = aUv.y;

		float gY = clamp(uGroundY, 0.45, 0.96);
		float spine = uIsSeated > 0.5
			? (1.0 - smoothstep(max(0.28, gY - 0.24), gY, v)) * 0.58
			: (1.0 - smoothstep(gY - 0.34, gY, v));
		float upper = uHasHead > 0.5
			? rectWeight(aUv, uHeadRect, 0.085)
			: (1.0 - smoothstep(0.14, 0.56, v));
		float chest = smoothstep(0.18, 0.40, v) * (1.0 - smoothstep(0.54, max(0.58, gY - 0.06), v));

		float handsW = uHasHands * rectWeight(aUv, uHandsRect, 0.035);
		float lArmW = uHasLeftArm * rectWeight(aUv, uLeftArmRect, 0.085);
		float rArmW = uHasRightArm * rectWeight(aUv, uRightArmRect, 0.085);
		float legsW = uHasLegs * rectWeight(aUv, uLegsRect, 0.04);
		float hairW = uHasHair * rectWeight(aUv, uHairRect, 0.045);

		float holoW = uHasHolo
			* smoothstep(uHoloRect.x - 0.02, uHoloRect.x + 0.03, u)
			* (1.0 - smoothstep(uHoloRect.x + uHoloRect.z - 0.02, uHoloRect.x + uHoloRect.z + 0.03, u))
			* smoothstep(uHoloRect.y - 0.02, uHoloRect.y + 0.02, v)
			* (1.0 - smoothstep(uHoloRect.y + uHoloRect.w - 0.07, uHoloRect.y + uHoloRect.w + 0.02, v));

		float leftArmW = uHasHolo
			* smoothstep(uHoloRect.x - 0.08, uHoloRect.x + 0.06, u)
			* smoothstep(uHoloRect.y + uHoloRect.w - 0.09, uHoloRect.y + uHoloRect.w + 0.02, v)
			* (1.0 - smoothstep(uHoloRect.y + uHoloRect.w + 0.10, uHoloRect.y + uHoloRect.w + 0.22, v));

		float rightArmW = uHasHolo
			* (1.0 - smoothstep(0.28, 0.44, u))
			* smoothstep(0.32, 0.46, v)
			* (1.0 - smoothstep(0.58, 0.72, v));

		vec2 p = vec2((u - 0.5) * uImgAspect, 0.5 - v);

		p.x *= 1.0 + uBreath * 0.024 * chest + uSquash * 0.042 * spine;
		p.y += uBreath * 0.014 * spine - uSquash * 0.028 * spine;

		float bodyAngle = (uBendX * 0.14) * spine;
		vec2 pivot = vec2(0.0, 0.5 - gY);
		p = rotAround(p, pivot, bodyAngle);

		if (uHasHead > 0.5) {
			vec2 hp = vec2((uHeadPivot.x - 0.5) * uImgAspect, 0.5 - uHeadPivot.y);
			float ha = (uHeadTilt * 0.22 + uGaze.x * 0.08) * upper;
			p = rotAround(p, hp, ha);
			p.x += uGaze.x * 0.022 * upper;
			p.y += (uBendY * 0.032 - uGaze.y * 0.018) * upper;
		} else {
			float ha = uHeadTilt * 0.22 * upper * spine;
			p = rotAround(p, vec2(0.0, 0.13), ha);
			p.x += (uBendX * 0.045 + uGaze.x * 0.028 * upper) * spine;
			p.y += (uBendY * 0.045 - uGaze.y * 0.020 * upper) * spine;
		}

		if (uHasLeftArm > 0.5 && lArmW > 0.005) {
			vec2 lap = vec2((uLeftArmPivot.x - 0.5) * uImgAspect, 0.5 - uLeftArmPivot.y);
			p = rotAround(p, lap, uLeftArmMotion.x * lArmW);
			p.x += uLeftArmMotion.y * lArmW;
			p.y += uLeftArmMotion.z * lArmW;
		}

		if (uHasRightArm > 0.5 && rArmW > 0.005) {
			vec2 rap = vec2((uRightArmPivot.x - 0.5) * uImgAspect, 0.5 - uRightArmPivot.y);
			p = rotAround(p, rap, uRightArmMotion.x * rArmW);
			p.x += uRightArmMotion.y * rArmW;
			p.y += uRightArmMotion.z * rArmW;
		}

		if (uHasLegs > 0.5 && legsW > 0.005) {
			float footLock = smoothstep(gY - 0.14, gY, v);
			p.x += uLegsMotion.x * legsW * (1.0 - footLock * 0.75);
			p.y += uLegsMotion.y * legsW * (0.4 + 0.6 * (1.0 - footLock));
		}

		if (uHasHair > 0.5 && hairW > 0.005) {
			p.x += uHairSway * hairW;
		}

		p.y += handsW * (uTypingPulse * 0.018);
		p.x += handsW * (sin(u * 26.0) * uTypingPulse * 0.008);

		p.x += holoW * (uHoloTilt * 0.018);
		p.y += holoW * (uHoloLift * 0.030);

		p.x += leftArmW * (uTapPulse * 0.016);
		p.y += leftArmW * (uTapPulse * 0.024);

		p.y += rightArmW * (uTabletLift * 0.026);
		p.x -= rightArmW * (uTabletLift * 0.010);

		vHighlight = clamp((p.x * 0.8 + p.y * 0.5 + 0.3) * max(spine, upper), 0.0, 1.0);

		vec2 ndc = vec2((p.x * uScale) / uAspect + uOffset.x, p.y * uScale + uOffset.y);
		gl_Position = vec4(ndc, 0.0, 1.0);
	}
`;

const FS_SRC = `
	precision mediump float;
	varying vec2 vUv;
	varying float vHighlight;
	uniform sampler2D uTex;
	uniform sampler2D uVisorTex;
	uniform float uHasVisor;
	uniform vec4 uVisor;
	uniform float uHasHolo;
	uniform vec4 uHoloRect;
	uniform vec2 uTapPoint;
	uniform vec3 uAccent;
	uniform float uStyle;
	uniform float uTime;
	uniform float uToolsBoost;
	uniform float uSleepDim;
	uniform float uErrorGlow;
	uniform float uSpeakPulse;
	uniform vec2 uGaze;

	void main() {
		vec2 uv = vUv;
		if (uStyle > 3.5 && uStyle < 4.5) {
			uv = floor(uv * 56.0) / 56.0;
		}
		vec4 base = texture2D(uTex, uv);
		if (base.a < 0.01) discard;
		vec3 col = base.rgb / max(base.a, 0.001);

		if (uHasVisor > 0.5) {
			vec2 d = (vUv - uVisor.xy) / max(vec2(0.01), uVisor.zw);
			float dist = length(d);
			if (dist < 1.05) {
				vec2 visorUv = d * 0.5 + 0.5;
				vec4 oled = texture2D(uVisorTex, clamp(visorUv, 0.0, 1.0));
				float mask = smoothstep(1.03, 0.89, dist);
				float dome = smoothstep(0.65, -0.35, d.x * 0.55 + d.y * 0.85) * smoothstep(0.95, 0.45, dist) * 0.14;
				float rim = smoothstep(0.76, 0.97, dist) * (1.0 - smoothstep(0.97, 1.03, dist)) * 0.24;
				vec3 glassCol = oled.rgb + vec3(0.90, 0.96, 1.0) * dome + uAccent * rim * (1.0 - uSleepDim * 0.6);
				col = mix(col, glassCol, mask);
			}
		}

		if (uHasHolo > 0.5) {
			float hm = smoothstep(uHoloRect.x - 0.01, uHoloRect.x + 0.02, vUv.x)
				* (1.0 - smoothstep(uHoloRect.x + uHoloRect.z - 0.02, uHoloRect.x + uHoloRect.z + 0.01, vUv.x))
				* smoothstep(uHoloRect.y - 0.01, uHoloRect.y + 0.02, vUv.y)
				* (1.0 - smoothstep(uHoloRect.y + uHoloRect.w - 0.04, uHoloRect.y + uHoloRect.w + 0.02, vUv.y));
			if (hm > 0.01) {
				float scan = sin(vUv.y * 180.0 - uTime * (4.0 + uToolsBoost * 9.0)) * 0.5 + 0.5;
				col += uAccent * hm * scan * (0.04 + uToolsBoost * 0.14);
				vec2 td = (vUv - uTapPoint) * vec2(1.0, 1.45);
				float tr = length(td);
				float wave = fract(uTime * 1.45);
				float ring = smoothstep(0.020, 0.0, abs(tr - wave * 0.12)) * (1.0 - wave) * uToolsBoost;
				col += mix(uAccent, vec3(1.0), 0.35) * ring * 0.65;
				col = mix(col, col * 0.68, hm * uSleepDim * 0.72);
			}
		}

		float sheen = smoothstep(0.42, 0.98, vHighlight + uGaze.x * 0.18) * (0.045 + uSpeakPulse * 0.07);
		col += mix(vec3(1.0), uAccent, 0.45) * sheen;

		if (uErrorGlow > 0.01) {
			col = mix(col, col + vec3(0.42, 0.06, 0.08), uErrorGlow * 0.35);
		}
		col = mix(col, col * vec3(0.84, 0.88, 0.96), uSleepDim * 0.36);

		if (uStyle > 2.5 && uStyle < 3.5) {
			float scan = 0.86 + 0.14 * sin(vUv.y * 220.0 - uTime * 6.0);
			float lum = dot(col, vec3(0.299, 0.587, 0.114));
			col = mix(col * 0.45, uAccent * (0.55 + lum * 0.85), 0.62) * scan;
		} else if (uStyle > 4.5 && uStyle < 5.5) {
			float crt = 0.88 + 0.12 * sin(vUv.y * 260.0);
			col *= crt;
		} else if (uStyle > 5.5 && uStyle < 6.5) {
			float lum = dot(col, vec3(0.299, 0.587, 0.114));
			float spec = pow(clamp(vHighlight, 0.0, 1.0), 2.2) * 0.32;
			col = mix(col, vec3(lum * 1.05) + vec3(spec), 0.48);
		} else if (uStyle > 6.5) {
			float lum = dot(col, vec3(0.299, 0.587, 0.114));
			col = vec3(smoothstep(0.18, 0.75, lum), smoothstep(0.35, 0.95, lum) * 0.88, 1.0 - smoothstep(0.15, 0.85, lum));
		}

		gl_FragColor = vec4(col * base.a, base.a);
	}
`;

const compileShader = (gl, type, src) => {
	const sh = gl.createShader(type);
	if (!sh) return null;
	gl.shaderSource(sh, src);
	gl.compileShader(sh);
	if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
		gl.deleteShader(sh);
		return null;
	}
	return sh;
};

const nextPotSize = (n) => {
	let p = 256;
	while (p < n && p < 1024) p <<= 1;
	return p;
};

const buildPotCanvas = (img) => {
	const natW = img.naturalWidth || img.width || 512;
	const natH = img.naturalHeight || img.height || 512;
	const pw = nextPotSize(natW);
	const ph = nextPotSize(natH);
	const cv = document.createElement('canvas');
	cv.width = pw;
	cv.height = ph;
	const ctx = cv.getContext('2d');
	if (ctx) {
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(img, 0, 0, pw, ph);
	}
	return cv;
};

const buildMipChain = (img) => {
	const chain = [img];
	let cur = img;
	let w = img.naturalWidth || img.width || 0;
	let h = img.naturalHeight || img.height || 0;
	while (Math.max(w, h) > 128) {
		const nw = Math.max(32, Math.round(w * 0.5));
		const nh = Math.max(32, Math.round(h * 0.5));
		const cv = document.createElement('canvas');
		cv.width = nw;
		cv.height = nh;
		const ctx = cv.getContext('2d');
		if (!ctx) break;
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(cur, 0, 0, nw, nh);
		chain.push(cv);
		cur = cv;
		w = nw;
		h = nh;
	}
	return chain;
};

const pickMip = (chain, targetPx) => {
	if (!chain || !chain.length) return null;
	let chosen = chain[0];
	for (let i = 1; i < chain.length; i++) {
		const c = chain[i];
		const dim = Math.max(c.naturalWidth || c.width || 0, c.naturalHeight || c.height || 0);
		if (dim >= targetPx * 1.15) {
			chosen = c;
		} else {
			break;
		}
	}
	return chosen;
};

const measureOpaqueBounds = (img) => {
	const fallback = { minX: 0, maxX: 1, minY: 0, maxY: 1 };
	try {
		const natW = img.naturalWidth || img.width || 1;
		const natH = img.naturalHeight || img.height || 1;
		const maxDim = 160;
		const sc = Math.min(1, maxDim / Math.max(natW, natH));
		const w = Math.max(16, Math.round(natW * sc));
		const h = Math.max(16, Math.round(natH * sc));
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = h;
		const ctx = cv.getContext('2d', { willReadFrequently: true });
		if (!ctx) return fallback;
		ctx.drawImage(img, 0, 0, w, h);
		const d = ctx.getImageData(0, 0, w, h).data;
		let minX = w;
		let maxX = -1;
		let minY = h;
		let maxY = -1;
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				if (d[(y * w + x) * 4 + 3] > 20) {
					if (x < minX) minX = x;
					if (x > maxX) maxX = x;
					if (y < minY) minY = y;
					if (y > maxY) maxY = y;
				}
			}
		}
		if (maxX <= minX || maxY <= minY) return fallback;
		const padX = Math.max(1, Math.round(w * 0.015));
		const padY = Math.max(1, Math.round(h * 0.015));
		return {
			minX: clamp((minX - padX) / w, 0, 0.45),
			maxX: clamp((maxX + 1 + padX) / w, 0.55, 1),
			minY: clamp((minY - padY) / h, 0, 0.45),
			maxY: clamp((maxY + 1 + padY) / h, 0.55, 1),
		};
	} catch {
		return fallback;
	}
};

export const createImageEntity = (container, spec, options = {}) => {
	const rig = spec.imageRig || {};
	const manual = Number.isFinite(options.renderSize) && options.renderSize > 0;
	const renderSize = manual ? Math.max(1, Math.round(options.renderSize)) : 0;
	const startTime = () => (manual ? 0 : performance.now() * 0.001);
	const accentRgb = hexToRgb(rig.accent || '#22d3ee');
	const accentNorm = [accentRgb[0] / 255, accentRgb[1] / 255, accentRgb[2] / 255];
	const styleNum = STYLE_CODE[spec.skin || 'live'] ?? 0;

	let activity = options.activity || 'idle';
	let mood = options.mood || 'neutral';
	let reducedMotion = !!options.reducedMotion;
	let explicitGaze = null;
	let enabledParts = { ...rig.enabledParts };
	let faceMode = rig.faceMode || 'original';
	let framing = {
		fit: spec.framing?.fit || 'contain',
		autoTrim: spec.framing?.autoTrim !== false,
		zoom: Number.isFinite(spec.framing?.zoom) ? spec.framing.zoom : 1,
		offsetX: Number.isFinite(spec.framing?.offsetX) ? spec.framing.offsetX : 0,
		offsetY: Number.isFinite(spec.framing?.offsetY) ? spec.framing.offsetY : 0,
	};
	let contentBounds = { minX: 0, maxX: 1, minY: 0, maxY: 1 };
	let faceCoreCanvas = null;
	let faceCoreKind = null;
	let faceCoreEntity = null;
	let pointerTarget = [0, 0];
	let pointer = [0, 0];
	let stagePad = { top: 0, right: 0, bottom: 0, left: 0 };
	let stateEnteredAt = startTime();
	let oneShot = null;
	let oneShotStart = 0;
	let pulseEnergy = 0;
	let blinkState = 0;
	let nextBlinkAt = startTime() + 2.4;
	let destroyed = false;
	let rafId = 0;

	const stage = document.createElement('div');
	stage.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:visible;';
	container.appendChild(stage);

	let glCanvas = document.createElement('canvas');
	glCanvas.style.cssText =
		'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
	const fxCanvas = document.createElement('canvas');
	fxCanvas.style.cssText =
		'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
	stage.appendChild(glCanvas);
	stage.appendChild(fxCanvas);

	const fxCtx = fxCanvas.getContext('2d');
	const visorCanvas = document.createElement('canvas');
	visorCanvas.width = 256;
	visorCanvas.height = 256;
	const vCtx = visorCanvas.getContext('2d');

	let gl = glCanvas.getContext('webgl', {
		alpha: true,
		antialias: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: false,
	});
	let glProgram = null;
	let uLoc = null;
	let baseTex = null;
	let visorTex = null;
	let anisoExt = null;
	let indexCount = 0;
	let vbo = null;
	let ibo = null;
	let fallbackCtx = null;

	const initWebGL = () => {
		if (!gl) return false;
		const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
		const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
		if (!vs || !fs) return false;
		const prog = gl.createProgram();
		if (!prog) return false;
		gl.attachShader(prog, vs);
		gl.attachShader(prog, fs);
		gl.linkProgram(prog);
		gl.deleteShader(vs);
		gl.deleteShader(fs);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
		gl.useProgram(prog);
		glProgram = prog;

		const cols = 24;
		const rows = 36;
		const verts = [];
		const idx = [];
		for (let y = 0; y <= rows; y++) {
			for (let x = 0; x <= cols; x++) {
				verts.push(x / cols, y / rows);
			}
		}
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < cols; x++) {
				const i = y * (cols + 1) + x;
				idx.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1);
			}
		}
		indexCount = idx.length;

		vbo = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
		const locUv = gl.getAttribLocation(prog, 'aUv');
		gl.enableVertexAttribArray(locUv);
		gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 0, 0);

		ibo = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

		const mkTex = (unit) => {
			const tex = gl.createTexture();
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, tex);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			return tex;
		};
		anisoExt =
			gl.getExtension('EXT_texture_filter_anisotropic') ||
			gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') ||
			gl.getExtension('MOZ_EXT_texture_filter_anisotropic');
		baseTex = mkTex(0);
		visorTex = mkTex(1);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

		const U = (name) => gl.getUniformLocation(prog, name);
		uLoc = {
			tex: U('uTex'),
			visorTex: U('uVisorTex'),
			aspect: U('uAspect'),
			imgAspect: U('uImgAspect'),
			scale: U('uScale'),
			offset: U('uOffset'),
			groundY: U('uGroundY'),
			breath: U('uBreath'),
			bendX: U('uBendX'),
			bendY: U('uBendY'),
			headTilt: U('uHeadTilt'),
			squash: U('uSquash'),
			holoLift: U('uHoloLift'),
			holoTilt: U('uHoloTilt'),
			tapPulse: U('uTapPulse'),
			tabletLift: U('uTabletLift'),
			hasHolo: U('uHasHolo'),
			holoRect: U('uHoloRect'),
			hasHead: U('uHasHead'),
			headRect: U('uHeadRect'),
			headPivot: U('uHeadPivot'),
			hasLeftArm: U('uHasLeftArm'),
			leftArmRect: U('uLeftArmRect'),
			leftArmPivot: U('uLeftArmPivot'),
			leftArmMotion: U('uLeftArmMotion'),
			hasRightArm: U('uHasRightArm'),
			rightArmRect: U('uRightArmRect'),
			rightArmPivot: U('uRightArmPivot'),
			rightArmMotion: U('uRightArmMotion'),
			hasLegs: U('uHasLegs'),
			legsRect: U('uLegsRect'),
			legsMotion: U('uLegsMotion'),
			hasHair: U('uHasHair'),
			hairRect: U('uHairRect'),
			hairSway: U('uHairSway'),
			hasHands: U('uHasHands'),
			handsRect: U('uHandsRect'),
			typingPulse: U('uTypingPulse'),
			isSeated: U('uIsSeated'),
			gaze: U('uGaze'),
			hasVisor: U('uHasVisor'),
			visor: U('uVisor'),
			tapPoint: U('uTapPoint'),
			accent: U('uAccent'),
			style: U('uStyle'),
			time: U('uTime'),
			toolsBoost: U('uToolsBoost'),
			sleepDim: U('uSleepDim'),
			errorGlow: U('uErrorGlow'),
			speakPulse: U('uSpeakPulse'),
		};
		gl.uniform1i(uLoc.tex, 0);
		gl.uniform1i(uLoc.visorTex, 1);
		return true;
	};

	const disposeGL = () => {
		if (!gl) return;
		gl.deleteTexture(baseTex);
		gl.deleteTexture(visorTex);
		gl.deleteBuffer(vbo);
		gl.deleteBuffer(ibo);
		gl.deleteProgram(glProgram);
		gl.getExtension('WEBGL_lose_context')?.loseContext();
		gl = null;
	};

	const useCanvas2D = () => {
		if (gl) {
			disposeGL();
			const replacement = glCanvas.cloneNode();
			glCanvas.replaceWith(replacement);
			glCanvas = replacement;
		}
		fallbackCtx = glCanvas.getContext('2d');
	};
	if (!initWebGL()) useCanvas2D();

	let loadedImg = null;
	let mipChain = null;
	let imgAspect = 1;

	const loadSource = async () => {
		if (!spec.imageUrl) throw new Error('Choose an image to animate.');
		let img;
		try {
			img = await loadImageElement(spec.imageUrl);
		} catch {
			if (destroyed) return;
			if (manual || typeof spec.imageUrl !== 'string' || !/^https?:/.test(spec.imageUrl)) {
				throw new Error('Could not load the avatar image.');
			}
			img = new Image();
			img.src = spec.imageUrl;
			await img.decode();
			if (destroyed) return;
			useCanvas2D();
		}
		if (destroyed) return;
		imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
		contentBounds = measureOpaqueBounds(img);
		if (gl && baseTex) {
			try {
				const pot = buildPotCanvas(img);
				gl.activeTexture(gl.TEXTURE0);
				gl.bindTexture(gl.TEXTURE_2D, baseTex);
				gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pot);
				gl.generateMipmap(gl.TEXTURE_2D);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
				if (anisoExt) {
					const maxAniso = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4;
					gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
				}
				if (gl.getError() !== gl.NO_ERROR) useCanvas2D();
			} catch {
				useCanvas2D();
			}
		}
		if (!gl) {
			if (!fallbackCtx) throw new Error('Cannot create a drawing surface.');
			mipChain = buildMipChain(img);
		}
		loadedImg = img;
		if (!manual) renderFrame(startTime());
	};

	let stageW = 64;
	let stageH = 64;
	let boxW = 64;
	let boxH = 64;
	let lastCssScale = 1;

	const syncLayout = () => {
		boxW = renderSize || Math.max(24, container.offsetWidth || container.clientWidth || 64);
		boxH = renderSize || Math.max(24, container.offsetHeight || container.clientHeight || 64);
		const rect = manual ? null : container.getBoundingClientRect();
		const cssScale = manual
			? 1
			: Math.max(1, (rect.width || boxW) / Math.max(1, boxW), (rect.height || boxH) / Math.max(1, boxH));
		lastCssScale = cssScale;
		stageW = boxW + stagePad.left + stagePad.right;
		stageH = boxH + stagePad.top + stagePad.bottom;
		stage.style.left = `${-stagePad.left}px`;
		stage.style.top = `${-stagePad.top}px`;
		stage.style.width = `${stageW}px`;
		stage.style.height = `${stageH}px`;

		const nativeDpr = Math.min(
			3,
			Math.max(1, ((typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1) * cssScale),
		);
		const capScale = 1024 / Math.max(1, Math.max(stageW, stageH));
		const scaleFactor = manual ? 1 : Math.min(nativeDpr, capScale);
		const cw = manual ? stageW : Math.max(24, Math.round(stageW * scaleFactor));
		const ch = manual ? stageH : Math.max(24, Math.round(stageH * scaleFactor));

		if (glCanvas.width !== cw || glCanvas.height !== ch) {
			glCanvas.width = cw;
			glCanvas.height = ch;
		}
		if (fxCanvas.width !== cw || fxCanvas.height !== ch) {
			fxCanvas.width = cw;
			fxCanvas.height = ch;
		}
		if (gl) gl.viewport(0, 0, cw, ch);
		if (fxCtx) fxCtx.setTransform(cw / Math.max(1, stageW), 0, 0, ch / Math.max(1, stageH), 0, 0);
	};
	syncLayout();

	const onPointerMove = (ev) => {
		if (reducedMotion || explicitGaze) return;
		const r = container.getBoundingClientRect();
		if (r.width < 2 || r.height < 2) return;
		const cx = r.left + r.width * 0.5;
		const cy = r.top + r.height * 0.36;
		pointerTarget = [clamp((ev.clientX - cx) / 260, -1, 1), clamp((ev.clientY - cy) / 200, -1, 1)];
	};
	if (!manual && typeof window !== 'undefined') {
		window.addEventListener('pointermove', onPointerMove, { passive: true });
	}

	const destroyFaceCore = () => {
		faceCoreEntity = null;
		faceCoreKind = null;
		faceCoreCanvas = null;
	};

	const drawFaceCore = (t, oneShotKind) => {
		if (options.visorCanvas) return options.visorCanvas;
		if (faceCoreKind !== faceMode) {
			faceCoreCanvas = document.createElement('canvas');
			faceCoreCanvas.width = faceCoreCanvas.height = 384;
			faceCoreEntity = createMotion(faceCoreCanvas, { kind: faceMode, eyes: 'none', isVisor: true });
			faceCoreKind = faceMode;
		}
		const action =
			oneShotKind === 'surprise'
				? 'surprised'
				: oneShotKind === 'hop'
					? 'happy'
					: oneShotKind || actionFor(activity);
		const elapsed = Math.max(0, t - (oneShotKind ? oneShotStart : stateEnteredAt));
		const clip = Object.hasOwn(durations, action) ? action : 'idle';
		if (explicitGaze || pointer[0] || pointer[1]) faceCoreEntity.look(pointer[0], pointer[1]);
		else faceCoreEntity.look(null);
		faceCoreEntity.render(elapsed % durations[clip], clip);
		return faceCoreCanvas;
	};

	const computePlacement = () => {
		const b = framing.autoTrim ? contentBounds : { minX: 0, maxX: 1, minY: 0, maxY: 1 };
		const bw = Math.max(0.18, b.maxX - b.minX);
		const bh = Math.max(0.18, b.maxY - b.minY);
		const bCx = (b.minX + b.maxX) * 0.5;
		const bCy = (b.minY + b.maxY) * 0.5;
		const contentW = bw * imgAspect;
		const contentH = bh;
		const hasPad = stagePad.top > 0 || stagePad.bottom > 0 || stagePad.left > 0 || stagePad.right > 0;
		const padFactor = manual ? 0.82 : hasPad ? 0.94 : 0.98;
		const scaleH = (boxH * padFactor) / Math.max(0.01, contentH);
		const scaleW = (boxW * padFactor) / Math.max(0.01, contentW);
		const baseH =
			framing.fit === 'cover'
				? Math.max(scaleH, scaleW)
				: framing.fit === 'fill'
					? (scaleH + scaleW) * 0.52
					: Math.min(scaleH, scaleW);
		const drawH = baseH * framing.zoom;
		const drawW = drawH * imgAspect;
		const boxCx = stagePad.left + boxW * 0.5 + framing.offsetX * boxW;
		const boxCy = stagePad.top + boxH * 0.5 + framing.offsetY * boxH;
		const imgCenterX = boxCx - (bCx - 0.5) * drawW;
		const imgCenterY = boxCy - (bCy - 0.5) * drawH;
		const imgLeft = imgCenterX - drawW * 0.5;
		const imgTop = imgCenterY - drawH * 0.5;
		const ndcScale = (drawH / Math.max(1, stageH)) * 2.0;
		const centerX = (imgCenterX / Math.max(1, stageW)) * 2.0 - 1.0;
		const centerY = 1.0 - (imgCenterY / Math.max(1, stageH)) * 2.0;
		return { drawW, drawH, imgLeft, imgTop, imgCenterX, imgCenterY, ndcScale, centerX, centerY };
	};

	const drawVisor = (t, activeMood, oneShotKind) => {
		if (!vCtx || !rig.visor) return;
		if (faceMode === 'original' && !options.visorCanvas) return;
		const ctx = vCtx;
		const w = 256;
		const h = 256;
		const cx = 128;
		const cy = 128;

		if (options.visorCanvas || faceMode === 'liquid' || faceMode === 'glass') {
			ctx.fillStyle = '#03080e';
			ctx.fillRect(0, 0, w, h);
			const coreCanvas = drawFaceCore(t, oneShotKind);
			ctx.drawImage(coreCanvas, -68, -68, w + 136, h + 136);
			return;
		}

		const bg = ctx.createRadialGradient(cx - 18, cy - 22, 12, cx, cy, 128);
		bg.addColorStop(0, '#10232b');
		bg.addColorStop(0.65, '#071015');
		bg.addColorStop(1, '#030608');
		ctx.fillStyle = bg;
		ctx.fillRect(0, 0, w, h);

		const gx = pointer[0] * 16;
		const gy = pointer[1] * 12;
		const mainHex = rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]);
		const brightHex = rgbToHex(
			Math.min(255, accentRgb[0] + 68),
			Math.min(255, accentRgb[1] + 54),
			Math.min(255, accentRgb[2] + 44),
		);

		if (faceMode === 'hud') {
			ctx.save();
			ctx.translate(cx + gx * 0.45, cy + gy * 0.45);
			ctx.shadowColor = activity === 'done' ? '#10b981' : activity === 'error' ? '#f43f5e' : mainHex;
			ctx.shadowBlur = 16;
			if (activity === 'sleeping') {
				ctx.strokeStyle = rgbaStr(accentRgb, 0.34);
				ctx.lineWidth = 4;
				ctx.beginPath();
				ctx.arc(0, 0, 56 + Math.sin(t * 1.1) * 4, 0, Math.PI * 2);
				ctx.stroke();
			} else if (activity === 'done') {
				ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
				ctx.lineWidth = 5;
				ctx.beginPath();
				ctx.arc(0, 0, 74, 0, Math.PI * 2);
				ctx.stroke();
				ctx.strokeStyle = '#6ee7b7';
				ctx.lineWidth = 14;
				ctx.lineCap = 'round';
				ctx.lineJoin = 'round';
				ctx.beginPath();
				ctx.moveTo(-34, 4);
				ctx.lineTo(-8, 28);
				ctx.lineTo(38, -24);
				ctx.stroke();
			} else if (activity === 'searching') {
				ctx.strokeStyle = rgbaStr(accentRgb, 0.34);
				ctx.lineWidth = 3;
				ctx.beginPath();
				ctx.arc(0, 0, 76, 0, Math.PI * 2);
				ctx.arc(0, 0, 42, 0, Math.PI * 2);
				ctx.stroke();
				const sweep = t * 3.4;
				ctx.strokeStyle = brightHex;
				ctx.lineWidth = 4.5;
				ctx.beginPath();
				ctx.moveTo(0, 0);
				ctx.lineTo(Math.cos(sweep) * 76, Math.sin(sweep) * 76);
				ctx.stroke();
			} else if (activity === 'error') {
				ctx.strokeStyle = '#fb7185';
				ctx.lineWidth = 7;
				ctx.setLineDash([22, 14]);
				ctx.beginPath();
				ctx.arc(0, 0, 62, t * 2, t * 2 + Math.PI * 2);
				ctx.stroke();
			} else {
				ctx.strokeStyle = rgbaStr(accentRgb, 0.34);
				ctx.lineWidth = 3;
				ctx.beginPath();
				ctx.arc(0, 0, 72, 0, Math.PI * 2);
				ctx.stroke();
				ctx.strokeStyle = brightHex;
				ctx.lineWidth = 4.5;
				ctx.beginPath();
				ctx.arc(0, 0, 72, t * 1.3, t * 1.3 + 1.35);
				ctx.stroke();
				for (let i = 0; i < 5; i++) {
					const amp =
						14 +
						Math.abs(Math.sin(t * (activity === 'working' ? 8 : 3.2) + i * 1.1)) *
							(activity === 'working' ? 42 : 24);
					ctx.fillStyle = brightHex;
					ctx.beginPath();
					ctx.roundRect((i - 2) * 18 - 4, -amp * 0.5, 8, amp, 4);
					ctx.fill();
				}
			}
			ctx.restore();
			return;
		}

		ctx.strokeStyle = rgbaStr(accentRgb, 0.08);
		ctx.lineWidth = 1;
		for (let y = 16; y < h; y += 16) {
			ctx.beginPath();
			ctx.moveTo(0, y);
			ctx.lineTo(w, y);
			ctx.stroke();
		}

		if (oneShotKind === 'confused' || activeMood === 'confused') {
			ctx.save();
			ctx.translate(cx + gx * 0.35, cy + gy * 0.35);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 20;
			ctx.fillStyle = brightHex;
			ctx.beginPath();
			ctx.ellipse(-36, -12, 20, 26, -0.08, 0, Math.PI * 2);
			ctx.fill();
			ctx.beginPath();
			ctx.ellipse(36, -6, 16, 11, 0.14, 0, Math.PI * 2);
			ctx.fill();
			ctx.strokeStyle = '#fbbf24';
			ctx.shadowColor = '#f59e0b';
			ctx.lineWidth = 10;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.moveTo(-26, 36);
			ctx.quadraticCurveTo(-8, 22, 8, 38);
			ctx.quadraticCurveTo(22, 50, 34, 30);
			ctx.stroke();
			ctx.restore();
		} else if (oneShotKind === 'happy' || activeMood === 'happy') {
			ctx.save();
			ctx.translate(cx + gx * 0.25, cy + gy * 0.25);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 24;
			ctx.strokeStyle = brightHex;
			ctx.lineWidth = 14;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.arc(-36, 4, 22, Math.PI * 1.12, Math.PI * 1.88);
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(36, 4, 22, Math.PI * 1.12, Math.PI * 1.88);
			ctx.stroke();
			ctx.lineWidth = 10;
			ctx.beginPath();
			ctx.arc(0, 22, 28, 0.16 * Math.PI, 0.84 * Math.PI);
			ctx.stroke();
			ctx.restore();
		} else if (oneShotKind === 'surprise' || activeMood === 'surprised') {
			ctx.save();
			ctx.translate(cx, cy);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 26;
			ctx.strokeStyle = brightHex;
			ctx.lineWidth = 12;
			ctx.beginPath();
			ctx.arc(-38, -8, 22, 0, Math.PI * 2);
			ctx.arc(38, -8, 22, 0, Math.PI * 2);
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(0, 40, 14, 0, Math.PI * 2);
			ctx.stroke();
			ctx.restore();
		} else if (activity === 'working') {
			ctx.save();
			ctx.translate(cx + gx * 0.35, cy + gy * 0.35);
			ctx.scale(1.24, 1.24);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 24;
			const bob = Math.sin(t * 4.2) * 4;
			const diskH = 15;
			const rx = 45;
			for (let i = 2; i >= 0; i--) {
				const yy = -30 + i * 28 + bob;
				const grad = ctx.createLinearGradient(-rx, yy, rx, yy);
				grad.addColorStop(0, mainHex);
				grad.addColorStop(0.5, brightHex);
				grad.addColorStop(1, '#2dd4bf');
				ctx.fillStyle = grad;
				ctx.beginPath();
				ctx.ellipse(0, yy + 13, rx, diskH, 0, 0, Math.PI);
				ctx.lineTo(-rx, yy);
				ctx.ellipse(0, yy, rx, diskH, 0, Math.PI, 0, true);
				ctx.closePath();
				ctx.fill();
				ctx.fillStyle = i === 0 ? '#e0f2fe' : brightHex;
				ctx.beginPath();
				ctx.ellipse(0, yy, rx, diskH, 0, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.strokeStyle = rgbaStr(accentRgb, 0.94);
			ctx.lineWidth = 6.5;
			ctx.save();
			ctx.rotate(-0.24);
			ctx.beginPath();
			ctx.ellipse(0, 6, 82, 33, 0, 0.15, Math.PI * 1.72);
			ctx.stroke();
			for (let k = 0; k < 3; k++) {
				const a = t * 2.6 + k * 2.1;
				ctx.fillStyle = k === 0 ? '#ffffff' : brightHex;
				ctx.beginPath();
				ctx.arc(Math.cos(a) * 82, 6 + Math.sin(a) * 33, k === 0 ? 9.5 : 7, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
			ctx.restore();
		} else if (activity === 'thinking') {
			ctx.save();
			ctx.translate(cx + gx * 0.45 - 6, cy + gy * 0.45 + 4);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 20;
			ctx.strokeStyle = mainHex;
			ctx.lineWidth = 8;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.arc(0, 0, 72, t * 2.2, t * 2.2 + 2.4);
			ctx.stroke();
			ctx.strokeStyle = brightHex;
			ctx.lineWidth = 6;
			ctx.beginPath();
			ctx.arc(0, 0, 50, -t * 3.1, -t * 3.1 + 3.4);
			ctx.stroke();
			for (let i = -1; i <= 1; i++) {
				const pulse = 0.55 + 0.45 * Math.sin(t * 5.2 - i * 1.1);
				ctx.fillStyle = rgbaStr(accentRgb, pulse);
				ctx.beginPath();
				ctx.arc(i * 24, 0, 7 + pulse * 4, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
		} else if (activity === 'searching') {
			ctx.save();
			ctx.translate(cx + gx * 0.35, cy + gy * 0.35);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 18;
			ctx.strokeStyle = rgbaStr(accentRgb, 0.36);
			ctx.lineWidth = 4;
			ctx.beginPath();
			ctx.arc(0, 0, 74, 0, Math.PI * 2);
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(0, 0, 44, 0, Math.PI * 2);
			ctx.stroke();
			const sweep = t * 3.2;
			ctx.fillStyle = rgbaStr(accentRgb, 0.32);
			ctx.beginPath();
			ctx.moveTo(0, 0);
			ctx.arc(0, 0, 76, sweep - 0.7, sweep);
			ctx.closePath();
			ctx.fill();
			ctx.strokeStyle = brightHex;
			ctx.lineWidth = 6;
			ctx.beginPath();
			ctx.moveTo(0, 0);
			ctx.lineTo(Math.cos(sweep) * 76, Math.sin(sweep) * 76);
			ctx.stroke();
			ctx.restore();
		} else if (activity === 'done') {
			ctx.save();
			ctx.translate(cx, cy);
			const dt = clamp((t - stateEnteredAt) / 0.45, 0, 1);
			const pop = 1 + Math.sin(dt * Math.PI) * 0.14;
			ctx.scale(pop, pop);
			ctx.shadowColor = '#34d399';
			ctx.shadowBlur = 28;
			ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
			ctx.lineWidth = 7;
			ctx.beginPath();
			ctx.arc(0, 0, 78, 0, Math.PI * 2);
			ctx.stroke();
			ctx.strokeStyle = '#6ee7b7';
			ctx.lineWidth = 18;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			ctx.beginPath();
			ctx.moveTo(-40, 4);
			ctx.lineTo(-10, 34);
			ctx.lineTo(46, -28);
			ctx.stroke();
			ctx.restore();
		} else if (activity === 'error') {
			ctx.save();
			ctx.translate(cx, cy);
			ctx.shadowColor = '#f43f5e';
			ctx.shadowBlur = 24;
			ctx.strokeStyle = '#fb7185';
			ctx.lineWidth = 14;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.moveTo(-36, -36);
			ctx.lineTo(36, 36);
			ctx.moveTo(36, -36);
			ctx.lineTo(-36, 36);
			ctx.stroke();
			ctx.restore();
		} else if (activity === 'sleeping') {
			ctx.save();
			ctx.translate(cx, cy + 8 + Math.sin(t * 1.3) * 4);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 12;
			ctx.strokeStyle = rgbaStr(accentRgb, 0.65);
			ctx.lineWidth = 12;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.arc(-36, -4, 20, 0.15 * Math.PI, 0.85 * Math.PI);
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(36, -4, 20, 0.15 * Math.PI, 0.85 * Math.PI);
			ctx.stroke();
			ctx.restore();
		} else if (activity === 'nudge') {
			ctx.save();
			ctx.translate(cx + 10, cy);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 22;
			ctx.strokeStyle = brightHex;
			ctx.fillStyle = brightHex;
			ctx.lineWidth = 13;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.arc(-36, -6, 19, 0, Math.PI * 2);
			ctx.fill();
			ctx.beginPath();
			ctx.arc(36, 4, 21, Math.PI * 1.15, Math.PI * 1.85);
			ctx.stroke();
			ctx.lineWidth = 9;
			ctx.beginPath();
			ctx.arc(0, 28, 26, 0.15 * Math.PI, 0.85 * Math.PI);
			ctx.stroke();
			ctx.restore();
		} else {
			const scanX = activity === 'reading' ? Math.sin(t * 5.4) * 24 : gx;
			const scanY = activity === 'reading' ? 12 + Math.sin(t * 1.8) * 6 : gy;
			ctx.save();
			ctx.translate(cx + scanX, cy + scanY);
			ctx.shadowColor = mainHex;
			ctx.shadowBlur = 24;
			const open = Math.max(0.08, 1 - blinkState);
			const eyeH = (42 + pulseEnergy * 6) * open;
			ctx.fillStyle = brightHex;
			ctx.beginPath();
			ctx.roundRect(-56, -2 - eyeH * 0.5, 34, eyeH, 17);
			ctx.roundRect(22, -2 - eyeH * 0.5, 34, eyeH, 17);
			ctx.fill();
			if (pulseEnergy > 0.15) {
				for (let i = 0; i < 5; i++) {
					const amp = (8 + pulseEnergy * 22) * (0.6 + 0.4 * Math.sin(t * 14 + i * 1.4));
					ctx.fillStyle = rgbaStr(accentRgb, 0.85);
					ctx.beginPath();
					ctx.roundRect((i - 2) * 18 - 4, 42 - amp * 0.5, 8, amp, 4);
					ctx.fill();
				}
			}
			ctx.restore();
		}
	};

	const isPartOn = (item) => (item?.id ? enabledParts[item.id] !== false : true);
	const findPart = (role) =>
		Array.isArray(rig.parts) ? rig.parts.find((p) => p.role === role && isPartOn(p)) : null;
	const findArtifacts = (role) =>
		Array.isArray(rig.artifacts) ? rig.artifacts.filter((a) => a.role === role && isPartOn(a)) : [];

	const liftPixels = (place) => {
		if (rig.archetype === 'seated-desk') return 0;
		const room = Math.max(0, place.imgTop + place.drawH * contentBounds.minY);
		return cur.lift * Math.min(room * 0.72, boxH * 0.12);
	};

	const drawFx = (t, oneShotKind) => {
		if (!fxCtx) return;
		fxCtx.clearRect(0, 0, stageW, stageH);
		const cx = stagePad.left + boxW * 0.5;
		const cy = stagePad.top + boxH * 0.5;
		const r = Math.min(boxW, boxH) * 0.5;
		const scale = manual ? r / 36 : Math.max(0.65, r / 36);

		const place = computePlacement();
		const drawW = place.drawW;
		const drawH = place.drawH;
		const imgLeft = place.imgLeft;
		const imgTop = place.imgTop - liftPixels(place);

		fxCtx.save();

		for (const mon of findArtifacts('monitor_screen')) {
			const b = mon.bbox;
			const mx = imgLeft + b.x * drawW;
			const my = imgTop + b.y * drawH;
			const mw = b.w * drawW;
			const mh = b.h * drawH;
			if (activity === 'sleeping') {
				fxCtx.fillStyle = 'rgba(4, 10, 18, 0.52)';
				fxCtx.beginPath();
				fxCtx.roundRect(mx, my, mw, mh, 3);
				fxCtx.fill();
			} else if (activity === 'thinking' || activity === 'working' || activity === 'searching') {
				const pulse = 0.14 + 0.1 * Math.sin(t * (activity === 'working' ? 8.5 : 3.2));
				const g = fxCtx.createRadialGradient(
					mx + mw * 0.5,
					my + mh * 0.5,
					2,
					mx + mw * 0.5,
					my + mh * 0.5,
					Math.max(mw, mh) * 0.85,
				);
				g.addColorStop(0, rgbaStr(accentRgb, pulse * 1.4));
				g.addColorStop(1, rgbaStr(accentRgb, 0));
				fxCtx.fillStyle = g;
				fxCtx.fillRect(mx - mw * 0.25, my - mh * 0.25, mw * 1.5, mh * 1.5);

				const sy = my + ((t * (activity === 'working' ? 1.5 : 0.8)) % 1) * mh;
				fxCtx.fillStyle = rgbaStr(accentRgb, 0.42);
				fxCtx.fillRect(mx + mw * 0.1, sy, mw * 0.8, Math.max(1.5, mh * 0.06));
			}
		}

		for (const cup of findArtifacts('coffee_steam')) {
			if (activity === 'sleeping') continue;
			const b = cup.bbox;
			const sx = imgLeft + (b.x + b.w * 0.5) * drawW;
			const sy = imgTop + b.y * drawH;
			for (let i = 0; i < 3; i++) {
				const p = (t * 0.35 + i / 3) % 1;
				const wx = sx + Math.sin(p * 5 + i * 2) * 4 * scale + (i - 1) * 3 * scale;
				const wy = sy - p * 18 * scale;
				const a = Math.sin(p * Math.PI) * 0.42;
				fxCtx.strokeStyle = `rgba(241, 245, 249, ${a.toFixed(2)})`;
				fxCtx.lineWidth = 1.6 * scale;
				fxCtx.lineCap = 'round';
				fxCtx.beginPath();
				fxCtx.moveTo(wx, wy + 4 * scale);
				fxCtx.quadraticCurveTo(wx + 3 * scale, wy, wx - 1 * scale, wy - 4 * scale);
				fxCtx.stroke();
			}
		}

		for (const lamp of findArtifacts('desk_lamp')) {
			const b = lamp.bbox;
			const lx = imgLeft + (b.x + b.w * 0.5) * drawW;
			const ly = imgTop + (b.y + b.h * 0.5) * drawH;
			const lr = Math.max(b.w * drawW, b.h * drawH) * 0.95;
			const glowA = activity === 'sleeping' ? 0.06 : 0.22 + 0.06 * Math.sin(t * 1.8);
			const lg = fxCtx.createRadialGradient(lx, ly, 2, lx, ly, lr);
			lg.addColorStop(0, `rgba(253, 224, 71, ${glowA.toFixed(2)})`);
			lg.addColorStop(1, 'rgba(253, 224, 71, 0)');
			fxCtx.fillStyle = lg;
			fxCtx.beginPath();
			fxCtx.arc(lx, ly, lr, 0, Math.PI * 2);
			fxCtx.fill();
		}

		const typingPart = findPart('hands_typing');
		if (typingPart && activity === 'working') {
			const b = typingPart.bbox;
			const hx = imgLeft + (b.x + b.w * 0.5) * drawW;
			const hy = imgTop + b.y * drawH;
			for (let i = 0; i < 3; i++) {
				const p = (t * 1.8 + i / 3) % 1;
				const kx = hx + (i - 1) * b.w * drawW * 0.28 + Math.sin(p * 6 + i) * 3 * scale;
				const ky = hy - p * 14 * scale;
				const alpha = Math.sin(p * Math.PI) * 0.85;
				fxCtx.fillStyle = rgbaStr(accentRgb, alpha);
				fxCtx.beginPath();
				fxCtx.arc(kx, ky, 2.0 * scale, 0, Math.PI * 2);
				fxCtx.fill();
			}
		}
		if (activity === 'sleeping') {
			const north = Math.min(r * 1.45, Math.max(20, stagePad.top * 0.62));
			for (let i = 0; i < 3; i++) {
				const p = (t * 0.36 + i / 3) % 1;
				const x = cx + r * 0.34 + Math.sin(p * 4.5 + i) * 6 * scale + p * 10 * scale;
				const y = cy - r * 0.68 - p * north;
				const alpha = Math.sin(p * Math.PI) * 0.85;
				fxCtx.font = `700 ${Math.round((9 + p * 6) * scale)}px Inter, system-ui, sans-serif`;
				fxCtx.fillStyle = rgbaStr(accentRgb, alpha);
				fxCtx.fillText(i === 2 ? 'Z' : 'z', x, y);
			}
		} else if (activity === 'working' && !typingPart && !rig.holo) {
			const reach = Math.sin(((t - stateEnteredAt) * Math.PI * 4) / durations.tools);
			const width = r * 0.84;
			fxCtx.translate(cx - width / 2, cy + r * 0.4 + cur.tapPulse * r * 0.027);
			fxCtx.fillStyle = '#11182ef0';
			fxCtx.strokeStyle = rgbaStr(accentRgb, 1);
			fxCtx.lineWidth = 1.2 * scale;
			fxCtx.beginPath();
			fxCtx.roundRect(0, 0, width, r * 0.31, r * 0.09);
			fxCtx.fill();
			fxCtx.stroke();
			for (let i = -1; i <= 1; i++) {
				const highlight = Math.max(0, 1 - Math.abs(reach - i));
				fxCtx.beginPath();
				fxCtx.fillStyle = rgbaStr(accentRgb, 0.35 + 0.65 * highlight);
				fxCtx.roundRect(
					width * (0.4 + i * 0.28),
					r * (0.08 - 0.12 * highlight),
					width * 0.2,
					r * 0.15,
					r * 0.036,
				);
				fxCtx.fill();
			}
		} else if (activity === 'thinking') {
			const phase = (t - stateEnteredAt) % durations.think;
			const open = ease(phase, 0.43, 0.92) - ease(phase, 3.89, 4.4);
			const idea = ease(phase, 2.94, 3.23) - ease(phase, 3.7, 3.95);
			const head = findPart('head')?.bbox || findPart('face')?.bbox;
			const headTop = imgTop + drawH * (head?.y ?? contentBounds.minY);
			const center = head ? head.x + head.w * 0.5 : (rig.visor?.cx ?? 0.5);
			const side = rig.holo ? (rig.holo.x + rig.holo.w / 2 > center ? -1 : 1) : center > 0.58 ? -1 : 1;
			const headX = imgLeft + drawW * center;
			const x = clamp(
				headX + side * (r * 0.49 + drawW * (head?.w ?? 0.36) * 0.24),
				0.34 * r,
				stageW - 0.34 * r,
			);
			const y = clamp(headTop - 0.06 * r, 0.19 * r, stageH - 0.22 * r);
			fxCtx.globalAlpha = open;
			fxCtx.strokeStyle = rgbaStr(accentRgb, 1);
			fxCtx.lineWidth = scale * 1.12;
			fxCtx.fillStyle = '#12192d';
			for (let i = 0; i < 2; i++) {
				fxCtx.beginPath();
				fxCtx.arc(
					x - side * r * (0.26 - i * 0.08),
					y + r * (0.25 - i * 0.09),
					r * (0.035 + i * 0.018) * open,
					0,
					Math.PI * 2,
				);
				fxCtx.fill();
				fxCtx.stroke();
			}
			fxCtx.translate(x, y);
			const size = 0.72 + 0.28 * open + 0.1 * idea;
			fxCtx.scale(size, size);
			fxCtx.beginPath();
			fxCtx.roundRect(-r * 0.28, -r * 0.16, r * 0.56, r * 0.32, r * 0.15);
			fxCtx.fill();
			fxCtx.stroke();
			fxCtx.fillStyle = '#f3fcff';
			fxCtx.globalAlpha = open * (1 - idea);
			for (let i = -1; i <= 1; i++) {
				fxCtx.beginPath();
				fxCtx.arc(i * r * 0.13, -Math.sin(phase * 6 - i * 1.6) * r * 0.033, 0.046 * r, 0, Math.PI * 2);
				fxCtx.fill();
			}
			fxCtx.globalAlpha = open * idea;
			fxCtx.fillStyle = '#ffde71';
			fxCtx.beginPath();
			fxCtx.arc(0, -r * 0.03, r * 0.075, 0, Math.PI * 2);
			fxCtx.roundRect(-r * 0.04, r * 0.062, r * 0.08, r * 0.027, r * 0.012);
			fxCtx.fill();
		} else if (activity === 'searching') {
			const phase = (t - stateEnteredAt) % durations.search;
			const scan = searchSweep(phase + 0.16);
			const x = cx + scan * r * 0.5;
			const y = cy - r * (0.2 - 0.12 * Math.sin(phase * 3.2));
			const radius = r * 0.26;
			fxCtx.globalAlpha = ease(phase, 0, 0.37) - ease(phase, 4.12, 4.54);
			fxCtx.save();
			fxCtx.beginPath();
			fxCtx.arc(x, y, radius, 0, 2 * Math.PI);
			fxCtx.clip();
			fxCtx.translate(x, y);
			fxCtx.scale(1.48, 1.48);
			fxCtx.drawImage(glCanvas, -x, -y, stageW, stageH);
			fxCtx.restore();
			fxCtx.translate(x, y);
			fxCtx.rotate(-scan * 0.28);
			fxCtx.lineCap = 'round';
			for (const [width, color] of [
				[3.8, '#151b31'],
				[1.8, rgbaStr(accentRgb, 1)],
			]) {
				fxCtx.lineWidth = width * scale;
				fxCtx.strokeStyle = color;
				fxCtx.beginPath();
				fxCtx.arc(0, 0, radius, 0, 2 * Math.PI);
				fxCtx.moveTo(radius * 0.7, radius * 0.7);
				fxCtx.lineTo(radius * 1.65, radius * 1.65);
				fxCtx.stroke();
			}
			fxCtx.strokeStyle = '#ffffffbf';
			fxCtx.lineWidth = 1.1 * scale;
			fxCtx.beginPath();
			fxCtx.arc(0, 0, radius * 0.74, 3.37, 4.35);
			fxCtx.stroke();
		} else if (activity === 'done') {
			const dt = clamp((t - stateEnteredAt - 0.31) / 0.88, 0, 1);
			if (dt > 0 && dt < 1) {
				for (let i = 0; i < 12; i++) {
					const angle = (i / 12) * Math.PI * 2 + 0.3;
					const dist = r * (0.3 + 0.6 * (1 - (1 - dt) ** 3));
					fxCtx.save();
					fxCtx.translate(
						cx + Math.cos(angle) * dist,
						cy - r * 0.23 + Math.sin(angle) * dist * 0.72 + dt * dt * r * 0.32,
					);
					fxCtx.rotate(angle + dt * 4);
					fxCtx.globalAlpha = 1 - ease(dt, 0.48, 1);
					fxCtx.fillStyle = i % 3 === 0 ? '#ffda73' : i % 3 === 1 ? '#fb6799' : rgbaStr(accentRgb, 1);
					fxCtx.fillRect(-scale, -2.3 * scale, 2 * scale, 4.6 * scale);
					fxCtx.restore();
				}
			}
		} else if (oneShotKind === 'confused' || mood === 'confused') {
			const north = Math.max(18, stagePad.top * 0.72);
			for (let i = 0; i < 2; i++) {
				const p = (t * 0.8 + i * 0.5) % 1;
				const x = cx + (i === 0 ? -r * 0.48 : r * 0.48) + Math.sin(p * 6) * 4 * scale;
				const y = cy - r * 0.62 - p * north;
				const alpha = Math.sin(p * Math.PI) * 0.88;
				fxCtx.font = `800 ${Math.round((12 + p * 4) * scale)}px Inter, system-ui, sans-serif`;
				fxCtx.fillStyle = `rgba(217,119,6,${alpha.toFixed(2)})`;
				fxCtx.fillText('?', x, y);
			}
		}
		fxCtx.restore();
	};

	const cur = {
		lift: 0,
		bendX: 0,
		bendY: 0,
		headTilt: 0,
		squash: 0,
		holoLift: 0,
		holoTilt: 0,
		tapPulse: 0,
		tabletLift: 0,
		toolsBoost: 0,
		sleepDim: 0,
		errorGlow: 0,
		speakPulse: 0,
	};

	const renderFrame = (t) => {
		if (destroyed || !loadedImg) return;
		if (!manual) {
			const curW = Math.max(24, container.offsetWidth || container.clientWidth || 64);
			const curH = Math.max(24, container.offsetHeight || container.clientHeight || 64);
			const curRect = container.getBoundingClientRect();
			const curCssScale = Math.max(
				1,
				(curRect.width || curW) / Math.max(1, curW),
				(curRect.height || curH) / Math.max(1, curH),
			);
			if (curW !== boxW || curH !== boxH || Math.abs(curCssScale - lastCssScale) > 0.04) {
				syncLayout();
			}
		}
		const gazeGoal = explicitGaze || pointerTarget;
		const elapsed = Math.max(0, t - stateEnteredAt);
		const action = actionFor(activity);
		const phase = elapsed % durations[action];
		const gaze = !reducedMotion && (manual || !explicitGaze) ? gazeFor(action, phase, gazeGoal) : gazeGoal;
		pointer[0] = manual ? gaze[0] : lerp(pointer[0], gaze[0], 0.12);
		pointer[1] = manual ? gaze[1] : lerp(pointer[1], gaze[1], 0.12);
		if (!manual) pulseEnergy = Math.max(0, pulseEnergy - 0.035);
		if (manual) {
			blinkState = Math.max(0, 1 - Math.abs((t % 3.5) - 2.4) / 0.09);
		} else if (t >= nextBlinkAt) {
			const bp = (t - nextBlinkAt) / 0.16;
			if (bp < 1) blinkState = Math.sin(bp * Math.PI);
			else {
				blinkState = 0;
				nextBlinkAt = t + 2.4 + Math.random() * 2.6;
			}
		}

		let oneShotKind = null;
		let oneShotProg = 0;
		if (oneShot) {
			const elapsed = t - oneShotStart;
			const clip = oneShot === 'surprise' ? 'surprised' : oneShot;
			const dur =
				manual && Object.hasOwn(durations, clip) ? durations[clip] : oneShot === 'confused' ? 1.85 : 1.15;
			if (elapsed >= 0 && elapsed < dur) {
				oneShotKind = oneShot;
				oneShotProg = elapsed / dur;
			} else if (!manual) {
				oneShot = null;
			}
		}

		const target = {
			lift: 0,
			bendX: Math.sin(t * 1.15) * 0.08,
			bendY: 0,
			headTilt: Math.sin(t * 0.9) * 0.05,
			squash: 0,
			holoLift: Math.sin(t * 2.2) * 0.45,
			holoTilt: Math.cos(t * 1.7) * 0.35,
			tapPulse: 0,
			tabletLift: 0,
			toolsBoost: 0,
			sleepDim: 0,
			errorGlow: 0,
			speakPulse: pulseEnergy,
		};
		let breathFreq = 1.9;
		let breathAmp = 0.65;

		if (action === 'think') {
			const ponder = ease(phase, 0.54, 1.02) - ease(phase, 3.8, 4.45);
			const lower = beat(phase, 0, 0.38, 0.92);
			const tap = beat(phase, 1.26, 1.46, 1.68) + beat(phase, 2.01, 2.22, 2.43);
			const idea = beat(phase, 2.95, 3.23, 3.93);
			target.bendX = -0.28 * ponder - 0.18 * lower + 0.22 * idea;
			target.bendY = -0.52 * lower + 0.25 * ponder - 0.2 * tap + 0.25 * idea;
			target.headTilt = -0.57 * ponder + 0.14 * tap + 0.36 * idea;
			target.tabletLift = lower + 0.48 * ponder;
			target.squash = 0.42 * lower - 0.28 * idea;
		} else if (action === 'search') {
			const sweep = searchSweep(phase);
			const dip = beat(phase, 1.24, 2.01, 2.7) + beat(phase, 2.83, 3.5, 4.24);
			target.bendX = 0.5 * sweep;
			target.bendY = -0.62 * dip;
			target.squash = 0.66 * dip;
			target.headTilt = 0.38 * sweep - 0.18 * dip;
			target.holoTilt = searchSweep(phase + 0.2) * 0.67;
		} else if (action === 'tools') {
			const cycle = (phase * Math.PI * 4) / durations.tools;
			const reach = Math.sin(cycle);
			const tap = Math.pow(Math.abs(reach), 8);
			target.bendX = 0.26 * reach;
			target.bendY = -0.24 - 0.44 * tap;
			target.headTilt = 0.18 * reach + 0.12 * tap;
			target.squash = 0.55 * tap;
			target.holoLift = 0.3 + 0.35 * reach + tap * 0.32;
			target.holoTilt = 0.54 * reach;
			target.tapPulse = tap;
			target.toolsBoost = 1;
			breathFreq = 2.6;
		} else if (action === 'nudge') {
			const knock =
				beat(phase, 0.31, 0.53, 0.83) + beat(phase, 0.82, 1.05, 1.33) + beat(phase, 1.47, 1.72, 2.05);
			const lean = ease(phase, 0, 0.32) - ease(phase, 2, 2.68);
			target.bendX = 0.23 * lean + 0.27 * knock;
			target.bendY = 0.25 * lean - 0.55 * knock;
			target.squash = 0.52 * knock;
			target.headTilt = -0.27 * lean + 0.41 * knock;
			target.tapPulse = knock;
		} else if (action === 'waiting') {
			const look = glance(phase);
			const tap = Math.pow(Math.max(0, Math.sin(phase * 4 * Math.PI)), 2);
			target.bendX = 0.36 * look - 0.15;
			target.headTilt = 0.53 * look - 0.17;
			target.bendY = -0.53 * look + tap * 0.15;
			target.tabletLift = 0.81 * look;
			target.squash = 0.31 * look;
		} else if (action === 'reading') {
			target.bendX = 0.12 * Math.sin(t * 6.28);
			target.bendY = -0.55;
			target.headTilt = 0.13;
		} else if (action === 'done') {
			const crouch = beat(elapsed, 0, 0.24, 0.38) + beat(elapsed, 0.88, 1.02, 1.27);
			const progress = clamp((elapsed - 0.29) / 0.66, 0, 1);
			const jump = 4 * progress * (1 - progress);
			const nod = beat(elapsed, 1.56, 1.81, 2.05) + 0.7 * beat(elapsed, 2.14, 2.36, 2.57);
			target.lift = jump;
			target.bendX = -0.25 * jump + 0.14 * nod;
			target.headTilt = -0.26 * jump + 0.32 * nod;
			target.bendY = -0.47 * crouch - 0.42 * nod;
			target.squash = 0.81 * crouch - 0.19 * jump;
			target.holoLift = 0.33 + jump * 0.48;
		} else if (activity === 'error') {
			target.bendX = Math.sin(t * 18) * 0.08 * Math.exp(-Math.max(0, t - stateEnteredAt) * 2.4);
			target.bendY = -0.14;
			target.errorGlow = 1;
		} else if (activity === 'sleeping') {
			breathFreq = 0.95;
			breathAmp = 1.05;
			target.bendX = -0.08;
			target.bendY = -0.42 + Math.sin(t * 0.95) * 0.08;
			target.headTilt = -0.22;
			target.squash = 0.26;
			target.holoLift = -0.65;
			target.sleepDim = 1;
		}

		if (oneShotKind === 'confused' || mood === 'confused') {
			target.bendX = -0.18 + Math.sin(t * 2.2) * 0.08;
			target.headTilt = -0.44 + Math.sin(t * 3.0) * 0.1;
		} else if (oneShotKind === 'happy' || mood === 'happy' || oneShotKind === 'hop') {
			const hop = manual
				? Math.abs(Math.sin(oneShotProg * Math.PI * 6))
				: Math.sin(oneShotProg * Math.PI * 2) * Math.exp(-oneShotProg * 2.2);
			target.lift = Math.max(0, hop) * 0.65;
			target.bendX += 0.31 * Math.sin(oneShotProg * Math.PI * 6);
			target.bendY += Math.max(0, hop) * 0.55;
			target.squash -= hop * 0.35;
		} else if (oneShotKind === 'surprise' || mood === 'surprised') {
			const pop = Math.sin(oneShotProg * Math.PI) * Math.exp(-oneShotProg * 2.5);
			target.lift = 2.4 * pop;
			target.bendY += pop * 0.4;
			target.squash -= pop * 0.42;
		}

		if (reducedMotion) {
			target.lift = 0;
			target.bendX = 0;
			target.bendY = activity === 'sleeping' ? -0.18 : 0;
			target.headTilt = 0;
			target.squash = 0;
			target.holoLift = 0;
			target.holoTilt = 0;
			target.tapPulse = 0;
			breathAmp = 0;
		}

		for (const k of Object.keys(cur)) {
			cur[k] = manual ? target[k] : lerp(cur[k], target[k], reducedMotion ? 0.35 : 0.14);
		}

		const visorPart = Array.isArray(rig.parts) ? rig.parts.find((p) => p.role === 'visor') : null;
		const hasVisor =
			isPartOn(visorPart || { id: 'visor' }) && (faceMode !== 'original' || !!options.visorCanvas);
		const activeVisor = hasVisor ? rig.visor : null;
		if (activeVisor) drawVisor(t, mood, oneShotKind);
		if (gl && glProgram && uLoc) {
			if (activeVisor) {
				gl.activeTexture(gl.TEXTURE1);
				gl.bindTexture(gl.TEXTURE_2D, visorTex);
				gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, visorCanvas);
				gl.generateMipmap(gl.TEXTURE_2D);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			}
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);

			const stageAspect = stageW / Math.max(1, stageH);
			const place = computePlacement();
			const ndcScale = place.ndcScale;
			const centerX = place.centerX;
			const centerY = place.centerY + (2 * liftPixels(place)) / stageH;

			const unionBoxes = (items) => {
				const valid = items.filter((p) => p?.bbox);
				if (!valid.length) return null;
				let x0 = 1;
				let y0 = 1;
				let x1 = 0;
				let y1 = 0;
				for (const p of valid) {
					x0 = Math.min(x0, p.bbox.x);
					y0 = Math.min(y0, p.bbox.y);
					x1 = Math.max(x1, p.bbox.x + p.bbox.w);
					y1 = Math.max(y1, p.bbox.y + p.bbox.h);
				}
				return { x: x0, y: y0, w: Math.max(0.02, x1 - x0), h: Math.max(0.02, y1 - y0) };
			};

			const headPart = findPart('head') || findPart('face');
			const hairPart = findPart('hair') || findArtifacts('plant')[0];
			const armLeftPart = findPart('arm_left');
			const handLeftPart = findPart('hand_left');
			const armRightPart = findPart('arm_right');
			const handRightPart = findPart('hand_right');
			const typingPart = findPart('hands_typing');
			const legParts = ['leg_left', 'leg_right', 'foot_left', 'foot_right'].map(findPart).filter(Boolean);
			const leftLimbBox = unionBoxes([armLeftPart, handLeftPart]);
			const rightLimbBox = unionBoxes([armRightPart, handRightPart]);
			const legsBox = unionBoxes(legParts);
			const holoArt = findArtifacts('floating_prop')[0];
			const activeHolo = holoArt
				? holoArt.bbox
				: rig.holo && isPartOn({ id: 'floating-prop' })
					? rig.holo
					: null;
			const torsoPart = Array.isArray(rig.parts) ? rig.parts.find((p) => p.role === 'torso') : null;
			const isTorsoEnabled = torsoPart ? isPartOn(torsoPart) : true;

			gl.uniform1f(uLoc.aspect, stageAspect);
			gl.uniform1f(uLoc.imgAspect, imgAspect);
			gl.uniform1f(uLoc.scale, ndcScale);
			gl.uniform2f(uLoc.offset, centerX, centerY);
			gl.uniform1f(uLoc.groundY, rig.groundY ?? 0.88);
			gl.uniform1f(uLoc.breath, isTorsoEnabled ? Math.sin(t * breathFreq) * breathAmp : 0);
			gl.uniform1f(uLoc.bendX, isTorsoEnabled ? cur.bendX : 0);
			gl.uniform1f(uLoc.bendY, isTorsoEnabled || headPart ? cur.bendY : 0);
			gl.uniform1f(uLoc.headTilt, headPart || !Array.isArray(rig.parts) ? cur.headTilt : 0);
			gl.uniform1f(uLoc.squash, isTorsoEnabled ? cur.squash : 0);
			gl.uniform1f(uLoc.holoLift, cur.holoLift);
			gl.uniform1f(uLoc.holoTilt, cur.holoTilt);
			gl.uniform1f(uLoc.tapPulse, cur.tapPulse);
			gl.uniform1f(uLoc.tabletLift, cur.tabletLift);
			gl.uniform1f(uLoc.hasHolo, activeHolo ? 1.0 : 0.0);
			if (activeHolo) {
				gl.uniform4f(uLoc.holoRect, activeHolo.x, activeHolo.y, activeHolo.w, activeHolo.h);
			} else {
				gl.uniform4f(uLoc.holoRect, 2.0, 2.0, 0.01, 0.01);
			}
			gl.uniform1f(uLoc.hasHead, headPart ? 1.0 : 0.0);
			if (headPart) {
				gl.uniform4f(uLoc.headRect, headPart.bbox.x, headPart.bbox.y, headPart.bbox.w, headPart.bbox.h);
				const hp = headPart.pivot || {
					x: headPart.bbox.x + headPart.bbox.w * 0.5,
					y: headPart.bbox.y + headPart.bbox.h * 0.88,
				};
				gl.uniform2f(uLoc.headPivot, hp.x, hp.y);
			} else {
				gl.uniform4f(uLoc.headRect, 2.0, 2.0, 0.01, 0.01);
				gl.uniform2f(uLoc.headPivot, 0.5, 0.35);
			}

			const isWork = activity === 'working';
			const isThink = activity === 'thinking';
			const isDone = activity === 'done';
			const isSleep = activity === 'sleeping';
			const isNudge = activity === 'nudge';

			gl.uniform1f(uLoc.hasLeftArm, leftLimbBox ? 1.0 : 0.0);
			if (leftLimbBox) {
				gl.uniform4f(uLoc.leftArmRect, leftLimbBox.x, leftLimbBox.y, leftLimbBox.w, leftLimbBox.h);
				const lp = armLeftPart?.pivot ||
					handLeftPart?.pivot || {
						x: leftLimbBox.x + leftLimbBox.w * 0.8,
						y: leftLimbBox.y + leftLimbBox.h * 0.2,
					};
				gl.uniform2f(uLoc.leftArmPivot, lp.x, lp.y);
				const lRot = reducedMotion
					? 0
					: isThink
						? -0.14 + Math.sin(t * 1.9) * 0.03
						: isWork
							? Math.sin(t * 5.2) * 0.11
							: isDone
								? -0.18 + Math.sin(t * 6.0) * 0.06
								: isSleep
									? 0.08
									: Math.sin(t * 1.45) * 0.04;
				const lDy = reducedMotion
					? 0
					: isThink
						? 0.014
						: isDone
							? 0.018
							: isWork
								? Math.sin(t * 7.2) * 0.012
								: 0;
				gl.uniform3f(uLoc.leftArmMotion, lRot, 0, lDy);
			} else {
				gl.uniform4f(uLoc.leftArmRect, 2.0, 2.0, 0.01, 0.01);
				gl.uniform2f(uLoc.leftArmPivot, 0.25, 0.45);
				gl.uniform3f(uLoc.leftArmMotion, 0, 0, 0);
			}

			gl.uniform1f(uLoc.hasRightArm, rightLimbBox ? 1.0 : 0.0);
			if (rightLimbBox) {
				gl.uniform4f(uLoc.rightArmRect, rightLimbBox.x, rightLimbBox.y, rightLimbBox.w, rightLimbBox.h);
				const rp = armRightPart?.pivot ||
					handRightPart?.pivot || {
						x: rightLimbBox.x + rightLimbBox.w * 0.2,
						y: rightLimbBox.y + rightLimbBox.h * 0.2,
					};
				gl.uniform2f(uLoc.rightArmPivot, rp.x, rp.y);
				const rRot = reducedMotion
					? 0
					: isNudge
						? -0.08 - cur.tapPulse * 0.06
						: isWork
							? -0.06 + cur.tapPulse * 0.12
							: isDone
								? 0.2 + Math.sin(t * 6.2) * 0.06
								: isSleep
									? -0.07
									: Math.cos(t * 1.35) * 0.04;
				const rDx = !reducedMotion && isNudge ? cur.tapPulse * 0.021 : 0;
				const rDy = reducedMotion ? 0 : isWork ? 0.01 - cur.tapPulse * 0.022 : isDone ? cur.lift * 0.016 : 0;
				gl.uniform3f(uLoc.rightArmMotion, rRot, rDx, rDy);
			} else {
				gl.uniform4f(uLoc.rightArmRect, 2.0, 2.0, 0.01, 0.01);
				gl.uniform2f(uLoc.rightArmPivot, 0.75, 0.45);
				gl.uniform3f(uLoc.rightArmMotion, 0, 0, 0);
			}

			gl.uniform1f(uLoc.hasLegs, legsBox ? 1.0 : 0.0);
			if (legsBox) {
				gl.uniform4f(uLoc.legsRect, legsBox.x, legsBox.y, legsBox.w, legsBox.h);
				const legSway = reducedMotion ? 0 : Math.sin(t * 1.15) * 0.008 + cur.bendX * 0.012;
				const legLift = reducedMotion ? 0 : isDone ? cur.lift * 0.012 : 0;
				gl.uniform2f(uLoc.legsMotion, legSway, legLift);
			} else {
				gl.uniform4f(uLoc.legsRect, 2.0, 2.0, 0.01, 0.01);
				gl.uniform2f(uLoc.legsMotion, 0, 0);
			}

			gl.uniform1f(uLoc.hasHair, hairPart ? 1.0 : 0.0);
			if (hairPart) {
				gl.uniform4f(uLoc.hairRect, hairPart.bbox.x, hairPart.bbox.y, hairPart.bbox.w, hairPart.bbox.h);
				gl.uniform1f(uLoc.hairSway, reducedMotion ? 0 : Math.sin(t * 1.8 - 0.6) * 0.012);
			} else {
				gl.uniform4f(uLoc.hairRect, 2.0, 2.0, 0.01, 0.01);
				gl.uniform1f(uLoc.hairSway, 0);
			}

			gl.uniform1f(uLoc.hasHands, typingPart ? 1.0 : 0.0);
			if (typingPart) {
				gl.uniform4f(
					uLoc.handsRect,
					typingPart.bbox.x,
					typingPart.bbox.y,
					typingPart.bbox.w,
					typingPart.bbox.h,
				);
			} else {
				gl.uniform4f(uLoc.handsRect, 2.0, 2.0, 0.01, 0.01);
			}
			const typingVal =
				typingPart && isWork
					? Math.sin(t * 14.0) * 0.8 + Math.sin(t * 21.0) * 0.35
					: typingPart && isThink
						? Math.sin(t * 3.5) * 0.25
						: 0;
			gl.uniform1f(uLoc.typingPulse, typingVal);
			gl.uniform1f(uLoc.isSeated, rig.archetype === 'seated-desk' ? 1.0 : 0.0);
			gl.uniform2f(uLoc.gaze, pointer[0], pointer[1]);
			gl.uniform1f(uLoc.hasVisor, activeVisor ? 1.0 : 0.0);
			if (activeVisor) {
				gl.uniform4f(uLoc.visor, activeVisor.cx, activeVisor.cy, activeVisor.rx, activeVisor.ry);
			} else {
				gl.uniform4f(uLoc.visor, -2.0, -2.0, 0.01, 0.01);
			}
			if (rig.tapPoint) {
				gl.uniform2f(uLoc.tapPoint, rig.tapPoint.x, rig.tapPoint.y);
			} else {
				gl.uniform2f(uLoc.tapPoint, -2.0, -2.0);
			}
			gl.uniform3f(uLoc.accent, accentNorm[0], accentNorm[1], accentNorm[2]);
			gl.uniform1f(uLoc.style, styleNum);
			gl.uniform1f(uLoc.time, t);
			gl.uniform1f(uLoc.toolsBoost, cur.toolsBoost);
			gl.uniform1f(uLoc.sleepDim, cur.sleepDim);
			gl.uniform1f(uLoc.errorGlow, cur.errorGlow);
			gl.uniform1f(uLoc.speakPulse, cur.speakPulse);
			gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
		} else if (fallbackCtx) {
			const cw = glCanvas.width;
			const ch = glCanvas.height;
			const sx = cw / Math.max(1, stageW);
			const sy = ch / Math.max(1, stageH);
			fallbackCtx.setTransform(sx, 0, 0, sy, 0, 0);
			fallbackCtx.clearRect(0, 0, stageW, stageH);
			const place = computePlacement();
			const drawW = place.drawW;
			const drawH = place.drawH;
			const pivotX = place.imgCenterX;
			const pivotY = place.imgTop + drawH * 0.86;
			fallbackCtx.save();
			fallbackCtx.imageSmoothingEnabled = true;
			fallbackCtx.imageSmoothingQuality = 'high';
			fallbackCtx.translate(
				pivotX + cur.bendX * drawH * 0.045,
				pivotY - cur.bendY * drawH * 0.045 - liftPixels(place),
			);
			fallbackCtx.rotate(cur.bendX * 0.14 + cur.headTilt * 0.065);
			fallbackCtx.scale(1 + cur.squash * 0.05, 1 - cur.squash * 0.05);
			const drawSrc = pickMip(mipChain, Math.max(drawW * sx, drawH * sy)) || loadedImg;
			fallbackCtx.drawImage(drawSrc, -drawW * 0.5, -drawH * 0.86, drawW, drawH);
			if (activeVisor) {
				const x = (activeVisor.cx - 0.5) * drawW;
				const y = (activeVisor.cy - 0.86) * drawH;
				const rx = activeVisor.rx * drawW;
				const ry = activeVisor.ry * drawH;
				fallbackCtx.beginPath();
				fallbackCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
				fallbackCtx.clip();
				fallbackCtx.drawImage(visorCanvas, x - rx, y - ry, rx * 2, ry * 2);
			}
			fallbackCtx.restore();
		}

		drawFx(t, oneShotKind);
	};

	const loop = (nowMs) => {
		if (destroyed) return;
		renderFrame(nowMs * 0.001);
		if (!reducedMotion) {
			rafId = requestAnimationFrame(loop);
		} else {
			rafId = 0;
		}
	};

	const ensureRunning = () => {
		if (destroyed || manual) return;
		if (reducedMotion) {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			renderFrame(performance.now() * 0.001);
			return;
		}
		if (!rafId) rafId = requestAnimationFrame(loop);
	};
	ensureRunning();
	loadSource().then(
		() => {
			if (!destroyed) options.onLoad?.();
		},
		(error) => {
			if (!destroyed) options.onError?.(error);
		},
	);

	return {
		renderTo: (ctx, t = 0) => {
			if (!manual || destroyed || !loadedImg || !Number.isFinite(t)) return false;
			renderFrame(Math.max(0, t));
			const { width, height } = ctx.canvas;
			ctx.clearRect(0, 0, width, height);
			ctx.drawImage(glCanvas, 0, 0, width, height);
			ctx.drawImage(fxCanvas, 0, 0, width, height);
			return true;
		},
		set: (patch = {}) => {
			if (patch.clearOneShots) oneShot = null;
			if (patch.enabledParts && typeof patch.enabledParts === 'object') {
				enabledParts = { ...enabledParts, ...patch.enabledParts };
			}
			if (patch.faceMode !== undefined) {
				faceMode = patch.faceMode || 'original';
				if (faceMode !== 'liquid' && faceMode !== 'glass') destroyFaceCore();
			}
			if (patch.framing && typeof patch.framing === 'object') {
				framing = { ...framing, ...patch.framing };
			}
			if (patch.activity && patch.activity !== activity) {
				activity = patch.activity;
				stateEnteredAt = startTime();
			}
			if (patch.mood !== undefined) {
				mood = patch.mood;
			}
			if (patch.gaze !== undefined) {
				explicitGaze = Array.isArray(patch.gaze) && patch.gaze.length === 2 ? patch.gaze : null;
			}
			if (reducedMotion && !manual) renderFrame(startTime());
		},
		play: (name) => {
			oneShot = name;
			oneShotStart = startTime();
			if (reducedMotion && !manual) renderFrame(startTime());
		},
		pulse: (kind) => {
			pulseEnergy = Math.min(1, pulseEnergy + (kind === 'sentence' ? 0.85 : 0.45));
		},
		setStagePad: (pad = {}) => {
			const next = {
				top: Math.max(0, Math.round(pad.top || 0)),
				right: Math.max(0, Math.round(pad.right || 0)),
				bottom: Math.max(0, Math.round(pad.bottom || 0)),
				left: Math.max(0, Math.round(pad.left || 0)),
			};
			if (
				next.top !== stagePad.top ||
				next.right !== stagePad.right ||
				next.bottom !== stagePad.bottom ||
				next.left !== stagePad.left
			) {
				stagePad = next;
				syncLayout();
				if (reducedMotion && !manual) renderFrame(startTime());
			}
		},
		setReducedMotion: (next) => {
			reducedMotion = !!next;
			ensureRunning();
		},
		destroy: () => {
			destroyed = true;
			if (rafId) cancelAnimationFrame(rafId);
			if (!manual && typeof window !== 'undefined') window.removeEventListener('pointermove', onPointerMove);
			destroyFaceCore();
			disposeGL();
			loadedImg = null;
			mipChain = null;
			stage.remove();
		},
	};
};
