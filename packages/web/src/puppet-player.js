const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;

const hexToRgb = (hex) => {
	const m = String(hex || '#22d3ee').replace('#', '');
	const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.padEnd(6, '0');
	const n = parseInt(full.slice(0, 6), 16);
	if (Number.isNaN(n)) return [34, 211, 238];
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const rgbToHex = (r, g, b) =>
	'#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

const rgbaStr = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`;

const SKIP_TEXT_PARENTS = new Set(['CODE', 'PRE', 'SVG', 'INPUT', 'TEXTAREA', 'BUTTON', 'SCRIPT', 'STYLE', 'OPTION']);

const resolveBubbleEl = (anchor) => {
	if (!(anchor instanceof HTMLElement)) return null;
	const branded = anchor.matches('[data-message-branding], [data-branded-surface]')
		? anchor
		: anchor.querySelector('[data-message-branding], [data-branded-surface]');
	return branded instanceof HTMLElement ? branded : anchor;
};

const createBubbleDentController = () => {
	let active = null;

	const cleanup = () => {
		if (!active) return;
		active.el.style.clipPath = active.prevClip;
		if (active.wasStatic) active.el.style.position = active.prevPos;
		active.svg.remove();
		for (const item of active.restores) {
			if (!item.parent) continue;
			const first = item.inserted[0];
			if (first && first.parentNode === item.parent) {
				item.parent.insertBefore(item.textNode, first);
				for (const n of item.inserted) {
					if (n.parentNode === item.parent) n.remove();
				}
			}
		}
		active = null;
	};

	const prepare = (targetEl, accentRgb) => {
		const el = resolveBubbleEl(targetEl);
		if (!el || typeof document === 'undefined') return null;
		if (active && active.el === el) return active;
		cleanup();

		const st = getComputedStyle(el);
		const prevClip = el.style.clipPath;
		const prevPos = el.style.position;
		const wasStatic = st.position === 'static';
		if (wasStatic) el.style.position = 'relative';

		const svgNS = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(svgNS, 'svg');
		svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:20;';
		const path = document.createElementNS(svgNS, 'path');
		path.setAttribute('fill', 'none');
		path.setAttribute('stroke', rgbaStr(accentRgb, 0.58));
		path.setAttribute('stroke-width', '1.6');
		path.setAttribute('stroke-linecap', 'round');
		svg.appendChild(path);
		el.appendChild(svg);

		const restores = [];
		const charSpans = [];
		if (!(typeof window !== 'undefined' && window.getSelection && window.getSelection().toString())) {
			const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
			const textNodes = [];
			let node;
			while ((node = walker.nextNode())) {
				if (!node.nodeValue || !node.nodeValue.trim()) continue;
				let p = node.parentElement;
				let skip = false;
				while (p && p !== el) {
					if (SKIP_TEXT_PARENTS.has(p.tagName) || p.getAttribute('aria-hidden') === 'true') {
						skip = true;
						break;
					}
					p = p.parentElement;
				}
				if (!skip && node.parentNode) textNodes.push(node);
			}
			let budget = 140;
			for (const textNode of textNodes) {
				if (budget <= 0 || !textNode.parentNode) break;
				const parent = textNode.parentNode;
				const str = textNode.nodeValue || '';
				const frag = document.createDocumentFragment();
				const inserted = [];
				for (const tok of str.split(/(\s+)/)) {
					if (!tok) continue;
					if (/^\s+$/.test(tok) || budget <= 0) {
						const tn = document.createTextNode(tok);
						frag.appendChild(tn);
						inserted.push(tn);
					} else {
						const w = document.createElement('span');
						w.style.display = 'inline-block';
						w.style.whiteSpace = 'nowrap';
						for (const ch of tok) {
							const sp = document.createElement('span');
							sp.textContent = ch;
							sp.style.display = 'inline-block';
							sp.style.willChange = 'transform';
							w.appendChild(sp);
							charSpans.push(sp);
							budget -= 1;
						}
						frag.appendChild(w);
						inserted.push(w);
					}
				}
				parent.replaceChild(frag, textNode);
				restores.push({ parent, textNode, inserted });
			}
		}

		active = { el, prevClip, prevPos, wasStatic, svg, path, restores, charSpans };
		return active;
	};

	const update = (targetEl, dentPx, impactScreenY, accentRgb) => {
		if (dentPx < 0.25 || !targetEl) {
			cleanup();
			return;
		}
		const state = prepare(targetEl, accentRgb);
		if (!state) return;
		const rect = state.el.getBoundingClientRect();
		const bw = rect.width;
		const bh = rect.height;
		if (bw < 20 || bh < 20) return;

		const st = getComputedStyle(state.el);
		const r = Math.min(parseFloat(st.borderTopLeftRadius) || 14, bw * 0.5, bh * 0.5);
		const edgePad = parseFloat(st.paddingLeft) || 14;
		const maxDent = Math.min(13.5, Math.max(8, edgePad - 2));
		const d = Math.min(maxDent, dentPx);
		const ay = clamp(impactScreenY - rect.top, r + 12, Math.max(r + 12, bh - r - 12));
		const spread = Math.min(54, bh * 0.46);
		const y0 = Math.max(r + 2, ay - spread);
		const y1 = Math.min(bh - r - 2, ay + spread);

		const pathD = [
			'M', r, 0,
			'L', bw - r, 0,
			'Q', bw, 0, bw, r,
			'L', bw, bh - r,
			'Q', bw, bh, bw - r, bh,
			'L', r, bh,
			'Q', 0, bh, 0, bh - r,
			'L', 0, y1,
			'C', 0, (y1 + ay) * 0.5, d, ay + spread * 0.34, d, ay,
			'C', d, ay - spread * 0.34, 0, (y0 + ay) * 0.5, 0, y0,
			'L', 0, r,
			'Q', 0, 0, r, 0,
			'Z',
		].join(' ');

		state.el.style.clipPath = `path("${pathD}")`;
		state.svg.setAttribute('viewBox', `0 0 ${bw} ${bh}`);
		state.path.setAttribute('d', pathD);

		const impactX = rect.left;
		const impactY = rect.top + ay;
		const strength = d / maxDent;
		for (let i = 0; i < state.charSpans.length; i++) {
			const sp = state.charSpans[i];
			const cr = sp.getBoundingClientRect();
			const dx = Math.max(0, cr.left - impactX);
			const dy = cr.top + cr.height * 0.5 - impactY;
			const dist = Math.hypot(dx * 0.72, dy);
			const falloff = Math.exp(-dist / 78) * strength;
			if (falloff > 0.015) {
				const tx = falloff * 8.2;
				const ty = (dy >= 0 ? 1 : -1) * falloff * 2.5 - falloff * 1.4;
				const rot = (dy >= 0 ? 1 : -1) * falloff * 4.8;
				sp.style.transform = `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
			} else {
				sp.style.transform = '';
			}
		}
	};

	return { update, cleanup };
};

export const createPuppetEntity = (container, spec, options = {}) => {
	const puppet = spec.puppet || {};
	const partsCfg = puppet.parts || {};
	const baseW = puppet.baseWidth || 512;
	const baseH = puppet.baseHeight || 768;
	const groundPivot = puppet.groundPivot || { x: baseW * 0.5, y: baseH * 0.925 };
	const visorCfg = puppet.visor || null;
	const accentRgb = hexToRgb(puppet.accent || '#22d3ee');
	const accentHex = rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]);
	const brightHex = rgbToHex(
		Math.min(255, accentRgb[0] + 68),
		Math.min(255, accentRgb[1] + 54),
		Math.min(255, accentRgb[2] + 44),
	);

	let activity = options.activity || 'idle';
	let mood = options.mood || 'neutral';
	let reducedMotion = !!options.reducedMotion;
	let explicitGaze = null;
	let anchors = {};
	let inspectLayers = false;
	let explodeCur = 0;
	let stagePad = { top: 0, right: 0, bottom: 0, left: 0 };
	let stateEnteredAt = performance.now() * 0.001;
	let knockStart = -10;
	const KNOCK_DUR = 1.38;
	let oneShot = null;
	let oneShotStart = 0;
	let pulseEnergy = 0;
	let pointerTarget = [0.15, -0.04];
	let pointer = [0.15, -0.04];
	let blinkVal = 0;
	let nextBlinkAt = performance.now() * 0.001 + 2.4;
	let destroyed = false;
	let rafId = 0;

	const tapRipples = [];
	let lastTapIndex = -1;
	let holoRecoilX = 0;
	let holoRecoilV = 0;
	let wallD = 0;
	let wallV = 0;
	let lastT = performance.now() * 0.001;

	const bubbleDent = createBubbleDentController();

	const stage = document.createElement('div');
	stage.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:visible;';
	container.appendChild(stage);

	const canvas = document.createElement('canvas');
	canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
	stage.appendChild(canvas);
	const ctx = canvas.getContext('2d');

	const visorCanvas = document.createElement('canvas');
	visorCanvas.width = 256;
	visorCanvas.height = 256;
	const vCtx = visorCanvas.getContext('2d');

	const imgs = {};
	const partKeys = ['body', 'rightArm', 'leftArm', 'holo'];
	const loadImage = (key, src) => {
		if (!src) return;
		const im = new Image();
		im.crossOrigin = 'anonymous';
		im.onload = () => {
			if (destroyed) return;
			imgs[key] = im;
			if (reducedMotion) renderFrame(performance.now() * 0.001);
		};
		im.onerror = () => {
			if (destroyed || im.crossOrigin === null) return;
			const plain = new Image();
			plain.onload = () => {
				if (destroyed) return;
				imgs[key] = plain;
				if (reducedMotion) renderFrame(performance.now() * 0.001);
			};
			plain.src = src;
		};
		im.src = src;
	};
	for (const key of partKeys) {
		if (partsCfg[key]?.src) loadImage(key, partsCfg[key].src);
	}

	let boxW = 64;
	let boxH = 64;
	let stageW = 64;
	let stageH = 64;
	let extraPad = { top: 24, right: 110, bottom: 18, left: 32 };

	const syncLayout = () => {
		boxW = Math.max(24, container.offsetWidth || container.clientWidth || 64);
		boxH = Math.max(24, container.offsetHeight || container.clientHeight || 64);
		const padTop = Math.max(stagePad.top, Math.round(boxH * 0.34));
		const padRight = Math.max(stagePad.right, Math.round(boxW * 0.85));
		const padBottom = Math.max(stagePad.bottom, Math.round(boxH * 0.14));
		const padLeft = Math.max(stagePad.left, Math.round(boxW * 0.28));
		extraPad = { top: padTop, right: padRight, bottom: padBottom, left: padLeft };

		stageW = boxW + padLeft + padRight;
		stageH = boxH + padTop + padBottom;
		stage.style.left = `${-padLeft}px`;
		stage.style.top = `${-padTop}px`;
		stage.style.width = `${stageW}px`;
		stage.style.height = `${stageH}px`;

		const dpr = Math.min(2.5, Math.max(1.5, (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1));
		const cw = Math.min(1280, Math.max(96, Math.round(stageW * dpr)));
		const ch = Math.min(1280, Math.max(96, Math.round(stageH * dpr)));
		if (canvas.width !== cw || canvas.height !== ch) {
			canvas.width = cw;
			canvas.height = ch;
		}
	};
	syncLayout();

	const onPointerMove = (ev) => {
		if (reducedMotion || explicitGaze) return;
		const r = container.getBoundingClientRect();
		if (r.width < 2 || r.height < 2) return;
		const cx = r.left + r.width * 0.5;
		const cy = r.top + r.height * 0.36;
		pointerTarget = [
			clamp((ev.clientX - cx) / 260, -1, 1),
			clamp((ev.clientY - cy) / 200, -1, 1),
		];
	};
	if (typeof window !== 'undefined') {
		window.addEventListener('pointermove', onPointerMove, { passive: true });
	}

	const drawDatabaseCore = (c, opts = {}) => {
		const {
			t = 0,
			scale = 1.12,
			tierGap = 25,
			bob = 0,
			stagger = 0,
			orbitSpeed = 1.1,
			alpha = 1,
			wireframe = false,
			hueMode = 'cyan',
			pulseTier = -1,
			scanLine = false,
			brokenOrbit = false,
		} = opts;

		const colA = hueMode === 'amber' ? '#f59e0b' : hueMode === 'crimson' ? '#f43f5e' : hueMode === 'emerald' ? '#10b981' : accentHex;
		const colB = hueMode === 'amber' ? '#fde68a' : hueMode === 'crimson' ? '#fda4af' : hueMode === 'emerald' ? '#6ee7b7' : brightHex;
		const colC = hueMode === 'amber' ? '#fb923c' : hueMode === 'crimson' ? '#fb7185' : hueMode === 'emerald' ? '#34d399' : '#2dd4bf';

		c.save();
		c.scale(scale, scale);
		c.globalAlpha = clamp(alpha, 0, 1);
		c.shadowColor = colA;
		c.shadowBlur = wireframe ? 8 : 22;

		const rx = 42;
		const dh = 13.5;
		for (let i = 2; i >= 0; i--) {
			const yy = -tierGap + i * tierGap + bob;
			const ox = stagger ? Math.sin(t * 4.5 + i * 2.1) * stagger * (i === 1 ? -1 : 1) : 0;
			const isLit = pulseTier === i;
			if (wireframe) {
				c.strokeStyle = colB;
				c.lineWidth = 3.2;
				c.beginPath();
				c.ellipse(ox, yy, rx, dh, 0, 0, Math.PI * 2);
				c.stroke();
				c.beginPath();
				c.ellipse(ox, yy + 10, rx, dh, 0, 0.15, Math.PI - 0.15);
				c.stroke();
			} else {
				const grad = c.createLinearGradient(ox - rx, yy, ox + rx, yy);
				grad.addColorStop(0, colA);
				grad.addColorStop(0.5, isLit ? '#ffffff' : colB);
				grad.addColorStop(1, colC);
				c.fillStyle = grad;
				c.beginPath();
				c.ellipse(ox, yy + 12, rx, dh, 0, 0, Math.PI);
				c.lineTo(ox - rx, yy);
				c.ellipse(ox, yy, rx, dh, 0, Math.PI, 0, true);
				c.closePath();
				c.fill();
				c.fillStyle = i === 0 || isLit ? '#e0f7ff' : colB;
				c.beginPath();
				c.ellipse(ox, yy, rx, dh, 0, 0, Math.PI * 2);
				c.fill();
			}
		}

		if (scanLine) {
			const sy = -36 + ((t * 1.4) % 1) * 86;
			c.strokeStyle = '#ffffff';
			c.lineWidth = 3.5;
			c.beginPath();
			c.moveTo(-54, sy);
			c.lineTo(54, sy);
			c.stroke();
		}

		c.save();
		c.rotate(-0.24);
		c.strokeStyle = colB;
		c.lineWidth = wireframe ? 3.5 : 6;
		c.lineCap = 'round';
		if (brokenOrbit) {
			c.setLineDash([18, 16]);
		}
		c.beginPath();
		c.ellipse(0, 6, 80, 32, 0, 0.16, Math.PI * 1.74);
		c.stroke();
		c.setLineDash([]);

		const nodeCount = wireframe ? 2 : 3;
		for (let k = 0; k < nodeCount; k++) {
			const a = t * orbitSpeed + k * 2.1;
			c.fillStyle = k === 0 && !wireframe ? '#ffffff' : colB;
			c.beginPath();
			c.arc(Math.cos(a) * 80, 6 + Math.sin(a) * 32, wireframe ? 5 : k === 0 ? 8.5 : 6, 0, Math.PI * 2);
			c.fill();
		}
		c.restore();
		c.restore();
	};

	const drawVisorOled = (t, knockActive, knockP, activeOneShot) => {
		if (!vCtx || !visorCfg) return;
		const c = vCtx;
		const w = 256;
		const h = 256;
		const cx = 128;
		const cy = 128;

		const bg = c.createRadialGradient(cx - 20, cy - 22, 14, cx, cy, 128);
		bg.addColorStop(0, '#102730');
		bg.addColorStop(0.66, '#061117');
		bg.addColorStop(1, '#020508');
		c.fillStyle = bg;
		c.fillRect(0, 0, w, h);

		c.strokeStyle = rgbaStr(accentRgb, 0.08);
		c.lineWidth = 1;
		for (let y = 16; y < h; y += 16) {
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(w, y);
			c.stroke();
		}

		const gx = pointer[0] * 14;
		const gy = pointer[1] * 11;

		if (knockActive) {
			c.save();
			c.translate(cx + 10, cy);
			drawDatabaseCore(c, { t, scale: 1.15, bob: Math.sin(t * 8) * 3, orbitSpeed: 3.2 });
			const ping = (knockP * 2.2) % 1;
			c.strokeStyle = rgbaStr(accentRgb, (1 - ping) * 0.9);
			c.lineWidth = 5;
			c.beginPath();
			c.arc(0, 0, 26 + ping * 72, 0, Math.PI * 2);
			c.stroke();
			c.restore();
			return;
		}

		if (activeOneShot === 'confused' || mood === 'confused') {
			c.save();
			c.translate(cx + gx * 0.3, cy + gy * 0.3);
			drawDatabaseCore(c, {
				t,
				scale: 1.02,
				tierGap: 27,
				stagger: 9,
				orbitSpeed: 0.45,
				hueMode: 'amber',
				brokenOrbit: true,
			});
			c.font = '800 44px Inter, system-ui, sans-serif';
			c.fillStyle = '#fde68a';
			c.shadowColor = '#f59e0b';
			c.shadowBlur = 16;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.fillText('?', 56, -48 + Math.sin(t * 4) * 5);
			c.restore();
		} else if (activeOneShot === 'happy' || mood === 'happy') {
			c.save();
			c.translate(cx + gx * 0.2, cy + gy * 0.2);
			drawDatabaseCore(c, {
				t,
				scale: 1.18 + Math.sin(t * 9) * 0.05,
				bob: -4 + Math.sin(t * 7) * 5,
				orbitSpeed: 3.0,
				hueMode: 'emerald',
			});
			c.strokeStyle = 'rgba(110, 231, 183, 0.55)';
			c.lineWidth = 4;
			c.beginPath();
			c.arc(0, 0, 82 + Math.sin(t * 6) * 5, 0, Math.PI * 2);
			c.stroke();
			c.restore();
		} else if (activeOneShot === 'surprise' || mood === 'surprised') {
			c.save();
			c.translate(cx, cy);
			drawDatabaseCore(c, { t, scale: 1.24, tierGap: 30, orbitSpeed: 4.2 });
			c.strokeStyle = '#ffffff';
			c.lineWidth = 4;
			c.beginPath();
			c.arc(0, 0, 86, 0, Math.PI * 2);
			c.stroke();
			c.restore();
		} else if (activity === 'working') {
			c.save();
			c.translate(cx + 4 + gx * 0.25, cy + gy * 0.25);
			const activeTier = Math.floor(t * 4.5) % 3;
			drawDatabaseCore(c, {
				t,
				scale: 1.18,
				bob: Math.sin(t * 4.4) * 4,
				orbitSpeed: 2.9,
				pulseTier: activeTier,
			});
			c.restore();
		} else if (activity === 'thinking') {
			c.save();
			c.translate(cx - 8 + gx * 0.2, cy + 6 + gy * 0.2);
			const activeTier = Math.floor(t * 2.2) % 3;
			c.strokeStyle = rgbaStr(accentRgb, 0.42);
			c.lineWidth = 5;
			c.lineCap = 'round';
			c.beginPath();
			c.arc(0, 0, 84, t * 1.8, t * 1.8 + 2.2);
			c.stroke();
			c.strokeStyle = rgbaStr(accentRgb, 0.28);
			c.beginPath();
			c.arc(0, 0, 94, -t * 1.4, -t * 1.4 + 2.6);
			c.stroke();
			drawDatabaseCore(c, {
				t,
				scale: 1.0,
				tierGap: 30,
				bob: Math.sin(t * 2.2) * 3,
				orbitSpeed: 1.6,
				pulseTier: activeTier,
			});
			c.restore();
		} else if (activity === 'searching') {
			c.save();
			c.translate(cx + gx * 0.25, cy + gy * 0.25);
			drawDatabaseCore(c, { t, scale: 0.84, alpha: 0.45, orbitSpeed: 0.8 });
			c.shadowColor = accentHex;
			c.shadowBlur = 18;
			c.strokeStyle = rgbaStr(accentRgb, 0.36);
			c.lineWidth = 3.5;
			c.beginPath();
			c.arc(0, 0, 82, 0, Math.PI * 2);
			c.stroke();
			const sweep = t * 3.4;
			c.fillStyle = rgbaStr(accentRgb, 0.28);
			c.beginPath();
			c.moveTo(0, 0);
			c.arc(0, 0, 82, sweep - 0.72, sweep);
			c.closePath();
			c.fill();
			c.strokeStyle = brightHex;
			c.lineWidth = 5;
			c.beginPath();
			c.moveTo(0, 0);
			c.lineTo(Math.cos(sweep) * 82, Math.sin(sweep) * 82);
			c.stroke();
			c.restore();
		} else if (activity === 'done') {
			c.save();
			c.translate(cx, cy);
			const dtS = clamp((t - stateEnteredAt) / 0.45, 0, 1);
			const pop = 1 + Math.sin(dtS * Math.PI) * 0.12;
			c.scale(pop, pop);
			drawDatabaseCore(c, { t, scale: 0.92, alpha: 0.28, hueMode: 'emerald', orbitSpeed: 1.2 });
			c.shadowColor = '#34d399';
			c.shadowBlur = 26;
			c.strokeStyle = 'rgba(52, 211, 153, 0.55)';
			c.lineWidth = 6.5;
			c.beginPath();
			c.arc(0, 0, 78, 0, Math.PI * 2);
			c.stroke();
			c.strokeStyle = '#6ee7b7';
			c.lineWidth = 16;
			c.lineCap = 'round';
			c.lineJoin = 'round';
			c.beginPath();
			c.moveTo(-36, 4);
			c.lineTo(-10, 30);
			c.lineTo(42, -26);
			c.stroke();
			c.restore();
		} else if (activity === 'error') {
			c.save();
			c.translate(cx, cy);
			drawDatabaseCore(c, { t, scale: 1.04, stagger: 7, hueMode: 'crimson', orbitSpeed: 0.4, brokenOrbit: true });
			c.restore();
		} else if (activity === 'sleeping') {
			c.save();
			c.translate(cx, cy + 8 + Math.sin(t * 1.1) * 3);
			drawDatabaseCore(c, { t, scale: 1.0, alpha: 0.42, wireframe: true, orbitSpeed: 0.22 });
			c.restore();
		} else if (pulseEnergy > 0.18) {
			c.save();
			c.translate(cx + gx * 0.25, cy + gy * 0.25);
			drawDatabaseCore(c, { t, scale: 0.96, alpha: 0.38, orbitSpeed: 1.8 });
			c.shadowColor = accentHex;
			c.shadowBlur = 20;
			for (let i = 0; i < 9; i++) {
				const dist = Math.abs(i - 4) / 4;
				const amp = (1 - dist * 0.48) * (16 + 44 * pulseEnergy * (0.5 + 0.5 * Math.sin(t * 12 + i * 1.35)));
				c.fillStyle = i % 2 === 0 ? brightHex : '#2dd4bf';
				c.beginPath();
				c.roundRect((i - 4) * 16 - 4.5, -amp * 0.5, 9, amp, 4.5);
				c.fill();
			}
			c.restore();
		} else {
			c.save();
			c.translate(cx + gx * 0.65, cy + gy * 0.65);
			drawDatabaseCore(c, {
				t,
				scale: 1.12,
				bob: Math.sin(t * 1.9) * 3,
				orbitSpeed: activity === 'reading' ? 1.8 : 0.85,
				scanLine: activity === 'reading',
			});
			c.restore();
		}
	};

	const rig = {
		torsoRot: 0,
		torsoX: 0,
		torsoY: 0,
		squash: 0,
		rArmRot: 0,
		rArmX: 0,
		rArmY: 0,
		lArmRot: 0,
		lArmX: 0,
		lArmY: 0,
		holoAlpha: 0.72,
		holoScale: 0.94,
		holoX: 0,
		holoY: 0,
		holoRot: 0,
		beamAlpha: 0.2,
	};

	const drawJointDot = (x, y) => {
		ctx.save();
		ctx.fillStyle = '#ffffff';
		ctx.strokeStyle = accentHex;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(x, y, 4, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		ctx.restore();
	};

	const drawLabelTag = (x, y, text) => {
		ctx.save();
		ctx.font = '600 10px Inter, system-ui, sans-serif';
		const tw = ctx.measureText(text).width;
		ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
		ctx.beginPath();
		ctx.roundRect(x - tw * 0.5 - 6, y - 9, tw + 12, 18, 9);
		ctx.fill();
		ctx.fillStyle = '#ffffff';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(text, x, y);
		ctx.restore();
	};

	const renderFrame = (t) => {
		if (destroyed || !ctx) return;
		const dt = clamp(t - lastT, 0.001, 0.033);
		lastT = t;

		const gazeGoal = explicitGaze || pointerTarget;
		pointer[0] = lerp(pointer[0], gazeGoal[0], 0.11);
		pointer[1] = lerp(pointer[1], gazeGoal[1], 0.11);
		explodeCur = lerp(explodeCur, inspectLayers ? 1 : 0, 0.12);
		pulseEnergy = Math.max(0, pulseEnergy - 0.025);

		if (t >= nextBlinkAt) {
			const bp = (t - nextBlinkAt) / 0.16;
			if (bp < 1) blinkVal = Math.sin(bp * Math.PI);
			else {
				blinkVal = 0;
				nextBlinkAt = t + 2.5 + Math.random() * 2.5;
			}
		}

		let activeOneShot = null;
		let oneShotProg = 0;
		if (oneShot) {
			const el = t - oneShotStart;
			const dur = oneShot === 'confused' ? 1.9 : 1.15;
			if (el < dur) {
				activeOneShot = oneShot;
				oneShotProg = el / dur;
			} else {
				oneShot = null;
			}
		}

		const knockElapsed = t - knockStart;
		const knockActive = knockElapsed >= 0 && knockElapsed < KNOCK_DUR;
		const knockP = knockActive ? knockElapsed / KNOCK_DUR : 0;

		const breathFreq = activity === 'sleeping' ? 0.95 : activity === 'working' ? 2.6 : 1.9;
		const breath = reducedMotion ? 0 : Math.sin(t * breathFreq);

		const tgt = {
			torsoRot: pointer[0] * 0.05 + Math.sin(t * 1.1) * 0.02,
			torsoX: pointer[0] * 4,
			torsoY: breath * -3,
			squash: breath * 0.015,
			rArmRot: Math.sin(t * 1.5) * 0.04,
			rArmX: 0,
			rArmY: breath * -2,
			lArmRot: 0.18 + Math.sin(t * 1.4) * 0.05,
			lArmX: 0,
			lArmY: 8 + breath * -2,
			holoAlpha: 0.65,
			holoScale: 0.92,
			holoX: 0,
			holoY: Math.sin(t * 2.0) * 7,
			holoRot: Math.cos(t * 1.5) * 0.025,
			beamAlpha: 0.18,
		};

		if (activity === 'thinking') {
			tgt.torsoRot = -0.07 + Math.sin(t * 1.4) * 0.02;
			tgt.torsoX = -5;
			tgt.torsoY = 3;
			tgt.rArmRot = -0.22 + Math.sin(t * 2.0) * 0.035;
			tgt.rArmX = 6;
			tgt.rArmY = -12 + Math.sin(t * 2.0) * 3;
			tgt.lArmRot = 0.34 + Math.sin(t * 1.2) * 0.03;
			tgt.lArmX = -4;
			tgt.lArmY = 8;
			tgt.holoAlpha = 0.0;
			tgt.holoScale = 0.2;
			tgt.holoX = -26;
			tgt.holoY = 34;
			tgt.beamAlpha = 0.0;
		} else if (activity === 'searching') {
			const sweep = Math.sin(t * 2.1);
			tgt.torsoRot = sweep * 0.07;
			tgt.rArmRot = -0.08;
			tgt.rArmY = -4;
			tgt.lArmRot = -0.05 + sweep * 0.14;
			tgt.lArmX = 4 + sweep * 5;
			tgt.lArmY = -6;
			tgt.holoAlpha = 0.92;
			tgt.holoScale = 0.98;
			tgt.holoX = sweep * 22;
			tgt.holoY = -8 + Math.cos(t * 2.1) * 7;
			tgt.holoRot = sweep * 0.07;
			tgt.beamAlpha = 0.34;
		} else if (activity === 'working') {
			const cycle = t * 1.35;
			const stepIdx = Math.floor(cycle) % 3;
			const frac = cycle - Math.floor(cycle);
			const tapCurve = Math.pow(Math.max(0, Math.sin(frac * Math.PI)), 2.2);
			const targets = [
				{ rot: -0.18, x: 4, y: -10, rx: 0.34, ry: 0.32 },
				{ rot: -0.08, x: 8, y: -6, rx: 0.72, ry: 0.28 },
				{ rot: 0.04, x: 6, y: 2, rx: 0.68, ry: 0.62 },
			];
			const tp = targets[stepIdx];
			if (frac > 0.42 && frac < 0.56 && lastTapIndex !== Math.floor(cycle)) {
				lastTapIndex = Math.floor(cycle);
				tapRipples.push({ u: tp.rx, v: tp.ry, born: t });
				holoRecoilV += 145;
			}
			tgt.torsoRot = 0.04 + Math.sin(t * 2.4) * 0.018;
			tgt.rArmRot = -0.06 + Math.sin(t * 2.0) * 0.025;
			tgt.rArmY = -4;
			tgt.lArmRot = tp.rot - tapCurve * 0.08;
			tgt.lArmX = tp.x + tapCurve * 6;
			tgt.lArmY = tp.y - tapCurve * 5;
			tgt.holoAlpha = 0.98;
			tgt.holoScale = 1.02;
			tgt.holoY = -6 + Math.sin(t * 3.1) * 6;
			tgt.holoRot = Math.sin(t * 2.1) * 0.035;
			tgt.beamAlpha = 0.42;
		} else if (activity === 'reading') {
			tgt.torsoRot = 0.04;
			tgt.torsoY = 2;
			tgt.rArmRot = -0.10;
			tgt.rArmY = -4;
			tgt.lArmRot = 0.12;
			tgt.lArmY = 4;
			tgt.holoAlpha = 0.42;
			tgt.holoScale = 0.84;
			tgt.beamAlpha = 0.12;
		} else if (activity === 'done') {
			const dtS = clamp((t - stateEnteredAt) / 0.8, 0, 1);
			const pop = Math.sin(dtS * Math.PI * 2) * Math.exp(-dtS * 2.8);
			tgt.torsoY = -8 - pop * 18;
			tgt.squash = -pop * 0.05;
			tgt.rArmRot = -0.20 - pop * 0.12;
			tgt.rArmY = -8 - pop * 6;
			tgt.lArmRot = -0.28 - pop * 0.16;
			tgt.lArmX = 4;
			tgt.lArmY = -10 - pop * 8;
			tgt.holoAlpha = 0.96;
			tgt.holoScale = 1.06 + pop * 0.06;
			tgt.holoY = -18 - pop * 12;
			tgt.beamAlpha = 0.48;
		} else if (activity === 'error') {
			const shake = Math.sin(t * 22) * Math.exp(-Math.max(0, t - stateEnteredAt) * 2.5);
			tgt.torsoRot = -0.06 + shake * 0.07;
			tgt.torsoX = shake * 10;
			tgt.rArmRot = 0.16;
			tgt.rArmY = 6;
			tgt.lArmRot = -0.14;
			tgt.lArmY = -4;
			tgt.holoAlpha = 0.45;
			tgt.holoRot = -0.16;
			tgt.beamAlpha = 0.12;
		} else if (activity === 'sleeping') {
			tgt.torsoRot = -0.06;
			tgt.torsoY = 16 + breath * 5;
			tgt.squash = 0.03;
			tgt.rArmRot = 0.24;
			tgt.rArmX = -3;
			tgt.rArmY = 10;
			tgt.lArmRot = 0.44;
			tgt.lArmX = -4;
			tgt.lArmY = 12;
			tgt.holoAlpha = 0.0;
			tgt.holoScale = 0.1;
			tgt.holoY = 42;
			tgt.beamAlpha = 0.0;
		} else if (pulseEnergy > 0.15) {
			const g1 = Math.sin(t * 5.6);
			const g2 = Math.cos(t * 4.0);
			tgt.torsoRot = 0.035 + g2 * 0.03;
			tgt.rArmRot = -0.10 + g2 * 0.10 * pulseEnergy;
			tgt.rArmY = -4 + g2 * 4 * pulseEnergy;
			tgt.lArmRot = -0.06 + g1 * 0.18 * pulseEnergy;
			tgt.lArmX = 4 + g1 * 4 * pulseEnergy;
			tgt.lArmY = -5 + g1 * 5 * pulseEnergy;
		}

		if (activeOneShot === 'confused' || mood === 'confused') {
			tgt.torsoRot = -0.13 + Math.sin(t * 2.4) * 0.025;
			tgt.torsoX = -8;
			tgt.rArmRot = 0.16;
			tgt.rArmY = 6;
			tgt.lArmRot = -0.22 + Math.sin(t * 3.2) * 0.07;
			tgt.lArmX = -3;
			tgt.lArmY = -8;
			tgt.holoAlpha = 0.78;
			tgt.holoScale = 0.94;
			tgt.holoRot = -0.18 + Math.sin(t * 2.6) * 0.05;
			tgt.holoY = 6;
			tgt.beamAlpha = 0.22;
		} else if (activeOneShot === 'happy' || mood === 'happy' || activeOneShot === 'hop') {
			const hop = Math.sin(oneShotProg * Math.PI * 2) * Math.exp(-oneShotProg * 2.2);
			tgt.torsoY -= Math.max(0, hop) * 24;
			tgt.squash -= hop * 0.05;
			tgt.rArmRot -= 0.16 + Math.max(0, hop) * 0.12;
			tgt.lArmRot -= 0.24 + Math.max(0, hop) * 0.16;
		} else if (activeOneShot === 'surprise' || mood === 'surprised') {
			const pop = Math.sin(oneShotProg * Math.PI) * Math.exp(-oneShotProg * 2.4);
			tgt.torsoY -= pop * 20;
			tgt.squash -= pop * 0.05;
			tgt.rArmRot -= pop * 0.18;
			tgt.lArmRot -= pop * 0.22;
		}

		const colRect = container.getBoundingClientRect();
		const cvRect = canvas.getBoundingClientRect();
		const S = Math.max(0.05, (boxH * 0.94) / baseH);
		const lShCfg = partsCfg.leftArm?.shoulder || { x: 348, y: 356 };

		if (knockActive) {
			let reach = 0;
			if (knockP < 0.16) {
				reach = -0.22 * Math.sin((knockP / 0.16) * Math.PI * 0.5);
			} else if (knockP < 0.34) {
				const k = (knockP - 0.16) / 0.18;
				reach = -0.22 + 1.28 * (1 - Math.pow(1 - k, 3));
			} else if (knockP < 0.48) {
				const k = (knockP - 0.34) / 0.14;
				reach = 1.06 - 0.58 * Math.sin(k * Math.PI * 0.5);
			} else if (knockP < 0.66) {
				const k = (knockP - 0.48) / 0.18;
				reach = 0.48 + 0.68 * (1 - Math.pow(1 - k, 3));
			} else {
				const k = (knockP - 0.66) / 0.34;
				reach = 1.16 * Math.exp(-k * 5.0) * Math.cos(k * Math.PI * 1.8);
			}
			let distCanonical = 96;
			const msgEl = resolveBubbleEl(anchors.message);
			if (msgEl) {
				const bubR = msgEl.getBoundingClientRect();
				const scaleScreen = colRect.height / Math.max(1, boxH);
				const restTipX = colRect.left + (boxW * 0.44 + (lShCfg.x - groundPivot.x + 80) * S) * scaleScreen;
				const raw = (bubR.left - restTipX + 12) / Math.max(0.04, S * scaleScreen);
				if (raw > 16 && raw < 280) distCanonical = raw;
			}
			tgt.torsoRot = 0.14 * reach;
			tgt.torsoX = (distCanonical * 0.86) * reach;
			tgt.rArmRot = 0.14 * Math.max(0, reach);
			tgt.lArmRot = 0.32 * reach;
			tgt.lArmX = 12 * reach;
			tgt.lArmY = -4 * Math.max(0, reach);
			tgt.holoAlpha = 0.06;
			tgt.holoScale = 0.52;
			tgt.holoY = -48;
			tgt.beamAlpha = 0.0;
		}

		const smoothK = reducedMotion ? 0.45 : knockActive ? 0.34 : 0.14;
		for (const k of Object.keys(rig)) {
			rig[k] = lerp(rig[k], tgt[k], smoothK);
		}

		const hAccel = -180 * holoRecoilX - 15 * holoRecoilV;
		holoRecoilV += hAccel * dt;
		holoRecoilX += holoRecoilV * dt;
		const holoRecoilRot = holoRecoilX * 0.008;

		const sx = canvas.width / Math.max(1, stageW);
		const sy = canvas.height / Math.max(1, stageH);
		ctx.setTransform(sx, 0, 0, sy, 0, 0);
		ctx.clearRect(0, 0, stageW, stageH);

		if (!imgs.body) return;

		const baseX = extraPad.left + boxW * 0.44;
		const baseY = extraPad.top + boxH * 0.955;
		const exp = explodeCur;
		const toLocal = (px, py) => [(px - groundPivot.x) * S, (py - groundPivot.y) * S];

		const bodyX = baseX + rig.torsoX * S;
		const bodyY = baseY + rig.torsoY * S;

		const rShCfg = partsCfg.rightArm?.shoulder || { x: 156, y: 362 };
		const lShoulderLocal = toLocal(lShCfg.x + exp * 48, lShCfg.y - exp * 6);
		const rShoulderLocal = toLocal(rShCfg.x - exp * 52, rShCfg.y - exp * 6);

		const cosT = Math.cos(rig.torsoRot);
		const sinT = Math.sin(rig.torsoRot);
		const xformTorso = (lx, ly) => [
			bodyX + lx * (1 + rig.squash) * cosT - ly * (1 - rig.squash) * sinT,
			bodyY + lx * (1 + rig.squash) * sinT + ly * (1 - rig.squash) * cosT,
		];

		const lShWorld = xformTorso(lShoulderLocal[0], lShoulderLocal[1]);
		const rShWorld = xformTorso(rShoulderLocal[0], rShoulderLocal[1]);

		const lArmImg = imgs.leftArm;
		const lArmW = (partsCfg.leftArm?.width || 166) * S;
		const lArmH = lArmImg ? (lArmW * lArmImg.height) / Math.max(1, lArmImg.width) : lArmW;
		const lPivR = partsCfg.leftArm?.pivotRatio || { x: 0.20, y: 0.36 };
		const lTipR = partsCfg.leftArm?.tipRatio || { x: 0.78, y: 0.14 };
		const lPivotX = lArmW * lPivR.x;
		const lPivotY = lArmH * lPivR.y;
		const lArmWorldX = lShWorld[0] + rig.lArmX * S;
		const lArmWorldY = lShWorld[1] + rig.lArmY * S;
		const lArmTotalRot = rig.torsoRot + rig.lArmRot;

		const tipRelX = lArmW * lTipR.x - lPivotX;
		const tipRelY = lArmH * lTipR.y - lPivotY;
		const tipWorldX = lArmWorldX + tipRelX * Math.cos(lArmTotalRot) - tipRelY * Math.sin(lArmTotalRot);
		const tipWorldY = lArmWorldY + tipRelX * Math.sin(lArmTotalRot) + tipRelY * Math.cos(lArmTotalRot);

		const holoImg = imgs.holo;
		const holoOff = partsCfg.holo?.offset || { x: 188, y: -470 };
		const holoCenterX = baseX + (holoOff.x + rig.holoX + holoRecoilX + exp * 92) * S;
		const holoCenterY = baseY + (holoOff.y + rig.holoY - exp * 28) * S;
		const holoW = (partsCfg.holo?.width || 158) * S * rig.holoScale;
		const holoH = holoImg ? (holoW * holoImg.height) / Math.max(1, holoImg.width) : holoW;

		ctx.save();
		ctx.translate(bodyX, bodyY);
		ctx.rotate(rig.torsoRot);
		ctx.scale(1 + rig.squash, 1 - rig.squash);
		ctx.drawImage(imgs.body, -groundPivot.x * S, -groundPivot.y * S, baseW * S, baseH * S);

		if (visorCfg) {
			drawVisorOled(t, knockActive, knockP, activeOneShot);
			const vx = (visorCfg.cx - groundPivot.x) * S;
			const vy = (visorCfg.cy - groundPivot.y - exp * 46) * S;
			const vrx = visorCfg.rx * S;
			const vry = visorCfg.ry * S;
			ctx.save();
			ctx.beginPath();
			ctx.ellipse(vx, vy, vrx, vry, 0, 0, Math.PI * 2);
			ctx.clip();
			ctx.drawImage(visorCanvas, vx - vrx, vy - vry, vrx * 2, vry * 2);
			const dome = ctx.createLinearGradient(vx - vrx, vy - vry, vx + vrx * 0.4, vy + vry * 0.5);
			dome.addColorStop(0, 'rgba(255,255,255,0.22)');
			dome.addColorStop(0.45, 'rgba(255,255,255,0.03)');
			dome.addColorStop(1, 'rgba(255,255,255,0)');
			ctx.fillStyle = dome;
			ctx.fillRect(vx - vrx, vy - vry, vrx * 2, vry * 2);
			ctx.restore();
		}
		ctx.restore();

		const rArmImg = imgs.rightArm;
		if (rArmImg) {
			const rArmW = (partsCfg.rightArm?.width || 172) * S;
			const rArmH = (rArmW * rArmImg.height) / Math.max(1, rArmImg.width);
			const rPivR = partsCfg.rightArm?.pivotRatio || { x: 0.60, y: 0.30 };
			const rPivotX = rArmW * rPivR.x;
			const rPivotY = rArmH * rPivR.y;
			const rArmWorldX = rShWorld[0] + rig.rArmX * S;
			const rArmWorldY = rShWorld[1] + rig.rArmY * S;
			ctx.save();
			ctx.translate(rArmWorldX, rArmWorldY);
			ctx.rotate(rig.torsoRot + rig.rArmRot);
			ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
			ctx.shadowBlur = 10 * S;
			ctx.shadowOffsetX = 4 * S;
			ctx.shadowOffsetY = 5 * S;
			ctx.drawImage(rArmImg, -rPivotX, -rPivotY, rArmW, rArmH);
			ctx.restore();
		}

		if (lArmImg) {
			ctx.save();
			ctx.translate(lShWorld[0] - 4 * S, lShWorld[1] + 2 * S);
			ctx.rotate(rig.torsoRot - 0.15);
			ctx.fillStyle = 'rgba(12, 16, 22, 0.78)';
			ctx.beginPath();
			ctx.ellipse(0, 0, 14 * S, 32 * S, 0, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();

			ctx.save();
			ctx.translate(lArmWorldX, lArmWorldY);
			ctx.rotate(lArmTotalRot);
			ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
			ctx.shadowBlur = 8 * S;
			ctx.shadowOffsetX = -2 * S;
			ctx.shadowOffsetY = 4 * S;
			ctx.drawImage(lArmImg, -lPivotX, -lPivotY, lArmW, lArmH);
			ctx.restore();
		}

		if (holoImg && rig.holoAlpha > 0.02 && rig.beamAlpha > 0.01) {
			ctx.save();
			const beamGrad = ctx.createLinearGradient(lArmWorldX + 40 * S, lArmWorldY + 10 * S, holoCenterX, holoCenterY);
			beamGrad.addColorStop(0, rgbaStr(accentRgb, rig.beamAlpha * 0.42));
			beamGrad.addColorStop(1, rgbaStr(accentRgb, 0));
			ctx.fillStyle = beamGrad;
			ctx.beginPath();
			ctx.moveTo(lArmWorldX + 32 * S, lArmWorldY + 12 * S);
			ctx.lineTo(holoCenterX - holoW * 0.45, holoCenterY - holoH * 0.42);
			ctx.lineTo(holoCenterX + holoW * 0.42, holoCenterY + holoH * 0.44);
			ctx.closePath();
			ctx.fill();
			ctx.restore();
		}

		if (holoImg && rig.holoAlpha > 0.02) {
			ctx.save();
			ctx.translate(holoCenterX, holoCenterY);
			ctx.rotate(rig.holoRot + holoRecoilRot);
			ctx.globalAlpha = clamp(rig.holoAlpha * 0.86, 0, 0.92);
			ctx.shadowColor = activity === 'done' ? 'rgba(16, 185, 129, 0.5)' : rgbaStr(accentRgb, 0.45);
			ctx.shadowBlur = 14 * S;
			ctx.drawImage(holoImg, -holoW * 0.5, -holoH * 0.5, holoW, holoH);

			if (activity === 'working') {
				const scanY = -holoH * 0.46 + ((t * 1.1) % 1) * holoH * 0.92;
				const sg = ctx.createLinearGradient(0, scanY - 8 * S, 0, scanY + 8 * S);
				sg.addColorStop(0, 'rgba(103,232,249,0)');
				sg.addColorStop(0.5, 'rgba(165,243,252,0.42)');
				sg.addColorStop(1, 'rgba(103,232,249,0)');
				ctx.fillStyle = sg;
				ctx.fillRect(-holoW * 0.46, scanY - 8 * S, holoW * 0.92, 16 * S);
			}

			for (let i = tapRipples.length - 1; i >= 0; i--) {
				const rp = tapRipples[i];
				const age = (t - rp.born) / 0.58;
				if (age >= 1) {
					tapRipples.splice(i, 1);
					continue;
				}
				const rx = (rp.u - 0.5) * holoW;
				const ry = (rp.v - 0.5) * holoH;
				ctx.strokeStyle = `rgba(165, 243, 252, ${((1 - age) * 0.95).toFixed(2)})`;
				ctx.lineWidth = 2.6 * S;
				ctx.beginPath();
				ctx.arc(rx, ry, (6 + age * 36) * S, 0, Math.PI * 2);
				ctx.stroke();
				ctx.fillStyle = `rgba(255, 255, 255, ${((1 - age) * 0.65).toFixed(2)})`;
				ctx.beginPath();
				ctx.arc(rx, ry, 5 * (1 - age) * S, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();

			const dxTip = tipWorldX - holoCenterX;
			const dyTip = tipWorldY - holoCenterY;
			if (
				!knockActive &&
				rig.holoAlpha > 0.35 &&
				Math.abs(dxTip) < holoW * 0.54 &&
				Math.abs(dyTip) < holoH * 0.54
			) {
				ctx.save();
				const haloR = (activity === 'working' ? 28 : 18) * S;
				const tg = ctx.createRadialGradient(tipWorldX, tipWorldY, 1, tipWorldX, tipWorldY, haloR);
				tg.addColorStop(0, 'rgba(224, 247, 255, 0.85)');
				tg.addColorStop(0.4, rgbaStr(accentRgb, 0.48));
				tg.addColorStop(1, rgbaStr(accentRgb, 0));
				ctx.fillStyle = tg;
				ctx.beginPath();
				ctx.arc(tipWorldX, tipWorldY, haloR, 0, Math.PI * 2);
				ctx.fill();
				ctx.restore();
			}
		}

		if (activity === 'sleeping') {
			for (let i = 0; i < 3; i++) {
				const p = (t * 0.38 + i / 3) % 1;
				const zx = bodyX + (64 + Math.sin(p * 4.5 + i) * 14 + p * 26) * S;
				const zy = bodyY + (-610 - p * 125) * S;
				const alpha = Math.sin(p * Math.PI) * 0.85;
				ctx.font = `700 ${Math.round((22 + p * 16) * S)}px Inter, sans-serif`;
				ctx.fillStyle = rgbaStr(accentRgb, alpha);
				ctx.fillText(i === 2 ? 'Z' : 'z', zx, zy);
			}
		} else if (activeOneShot === 'confused' || mood === 'confused') {
			for (let i = 0; i < 2; i++) {
				const p = (t * 0.65 + i * 0.5) % 1;
				const qx = bodyX + ((i === 0 ? -125 : 115) + Math.sin(p * 6) * 10) * S;
				const qy = bodyY + (-580 - p * 90) * S;
				const alpha = Math.sin(p * Math.PI) * 0.88;
				ctx.font = `800 ${Math.round((28 + p * 12) * S)}px Inter, sans-serif`;
				ctx.fillStyle = `rgba(217, 119, 6, ${alpha.toFixed(2)})`;
				ctx.fillText('?', qx, qy);
			}
		} else if (activity === 'done') {
			const dtS = clamp((t - stateEnteredAt) / 0.85, 0, 1);
			if (dtS < 1) {
				for (let i = 0; i < 8; i++) {
					const a = (i / 8) * Math.PI * 2 + 0.3;
					const dist = (110 + dtS * 145) * S;
					const px = bodyX + Math.cos(a) * dist;
					const py = bodyY - 490 * S + Math.sin(a) * dist * 0.72;
					const alpha = (1 - dtS) * 0.92;
					ctx.fillStyle = i % 2 === 0 ? `rgba(16,185,129,${alpha.toFixed(2)})` : rgbaStr(accentRgb, alpha);
					ctx.beginPath();
					ctx.arc(px, py, 8 * (1 - dtS * 0.45) * S, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		}

		if (exp > 0.15) {
			ctx.save();
			ctx.globalAlpha = clamp((exp - 0.15) / 0.65, 0, 1);
			drawJointDot(rShWorld[0], rShWorld[1]);
			drawJointDot(lShWorld[0], lShWorld[1]);
			drawJointDot(tipWorldX, tipWorldY);
			drawLabelTag(bodyX, bodyY - 645 * S, 'Visor OLED');
			drawLabelTag(bodyX, bodyY - 220 * S, 'Torso Shell');
			drawLabelTag(rShWorld[0] - 42 * S, rShWorld[1] + 115 * S, 'Tablet Arm');
			drawLabelTag(lArmWorldX + 42 * S, lArmWorldY + 95 * S, 'Pointer Arm');
			if (rig.holoAlpha > 0.1) {
				drawLabelTag(holoCenterX, holoCenterY - holoH * 0.56, 'Hologram');
			}
			ctx.restore();
		}

		const msgEl = resolveBubbleEl(anchors.message);
		if (msgEl && (knockActive || wallD > 0.05)) {
			const bubR = msgEl.getBoundingClientRect();
			const tipScreenX = cvRect.left + tipWorldX * (cvRect.width / Math.max(1, stageW));
			const tipScreenY = cvRect.top + tipWorldY * (cvRect.height / Math.max(1, stageH));
			const pen = knockActive ? Math.max(0, tipScreenX - bubR.left + 8) : 0;
			if (pen >= wallD) {
				wallD = Math.min(13.5, pen);
				wallV = 0;
			} else {
				const acc = -220 * wallD - 16 * wallV;
				wallV += acc * dt;
				wallD += wallV * dt;
				if (wallD < 0.05 && Math.abs(wallV) < 0.5) {
					wallD = 0;
					wallV = 0;
				}
			}
			bubbleDent.update(msgEl, Math.max(0, wallD), tipScreenY, accentRgb);

			if (wallD > 1.5 && knockActive) {
				ctx.save();
				ctx.strokeStyle = rgbaStr(accentRgb, Math.min(0.85, wallD / 13.5));
				ctx.lineWidth = 2.2;
				ctx.beginPath();
				ctx.arc(tipWorldX + 4, tipWorldY, 6 + (13.5 - wallD) * 1.1, -1.1, 1.1);
				ctx.stroke();
				ctx.restore();
			}
		} else {
			bubbleDent.cleanup();
		}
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
		if (destroyed) return;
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

	return {
		set: (patch = {}) => {
			if (patch.clearOneShots) oneShot = null;
			if (patch.inspectLayers !== undefined) inspectLayers = !!patch.inspectLayers;
			if (patch.activity) {
				if (patch.activity === 'nudge') {
					knockStart = performance.now() * 0.001;
				} else if (patch.activity !== activity) {
					activity = patch.activity;
					stateEnteredAt = performance.now() * 0.001;
					knockStart = -10;
				}
			}
			if (patch.mood !== undefined) mood = patch.mood;
			if (patch.gaze !== undefined) {
				explicitGaze = Array.isArray(patch.gaze) && patch.gaze.length === 2 ? patch.gaze : null;
			}
			if (reducedMotion) renderFrame(performance.now() * 0.001);
		},
		play: (name) => {
			oneShot = name;
			oneShotStart = performance.now() * 0.001;
			if (reducedMotion) renderFrame(performance.now() * 0.001);
		},
		pulse: (kind) => {
			pulseEnergy = Math.min(1, pulseEnergy + (kind === 'sentence' ? 0.9 : 0.5));
		},
		setAnchors: (nextAnchors = {}) => {
			anchors = nextAnchors || {};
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
				if (reducedMotion) renderFrame(performance.now() * 0.001);
			}
		},
		setReducedMotion: (next) => {
			reducedMotion = !!next;
			ensureRunning();
		},
		destroy: () => {
			destroyed = true;
			if (rafId) cancelAnimationFrame(rafId);
			if (typeof window !== 'undefined') window.removeEventListener('pointermove', onPointerMove);
			bubbleDent.cleanup();
			stage.remove();
		},
	};
};
