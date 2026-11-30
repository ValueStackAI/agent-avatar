const boxOf = (el) => {
	const r = el.getBoundingClientRect();
	return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
};

const findScrollViewport = (el) => {
	let node = el?.parentElement || null;
	while (node && node !== document.body && node !== document.documentElement) {
		const st = getComputedStyle(node);
		const oy = st.overflowY;
		if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') {
			return node;
		}
		node = node.parentElement;
	}
	return null;
};

const hasVisiblePaint = (el) => {
	const st = getComputedStyle(el);
	const bg = st.backgroundColor;
	const bgMatch = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
	const hasBg = bgMatch ? (bgMatch[4] === undefined ? 1 : Number(bgMatch[4])) > 0.05 : false;
	const hasBorder = (parseFloat(st.borderLeftWidth) || 0) > 0.4 || (parseFloat(st.borderRightWidth) || 0) > 0.4;
	return hasBg || hasBorder;
};

const resolveBubbleSurface = (target, hostEl) => {
	if (!(target instanceof HTMLElement)) return null;
	if (hasVisiblePaint(target)) return target;
	const hr = hostEl ? hostEl.getBoundingClientRect() : null;
	const hy = hr ? hr.top + hr.height / 2 : 0;
	let best = null;
	let bestArea = 0;
	const candidates = target.querySelectorAll('div, article, section');
	for (const el of candidates) {
		if (!(el instanceof HTMLElement)) continue;
		const r = el.getBoundingClientRect();
		if (r.width < 80 || r.height < 28) continue;
		if (!hasVisiblePaint(el)) continue;
		if (hr && (r.bottom < hr.top - 40 || r.top > hr.bottom + 40)) continue;
		const area = r.width * r.height;
		const overlapsY = hr && hy >= r.top - 12 && hy <= r.bottom + 12;
		if (area > bestArea || (overlapsY && !best)) {
			best = el;
			bestArea = area;
		}
	}
	return best || target;
};

const buildDentPaths = (w, h, r, side, cy, span, depth, angular) => {
	const tl = Math.min(r.tl, w / 2, h / 2);
	const tr = Math.min(r.tr, w / 2, h / 2);
	const br = Math.min(r.br, w / 2, h / 2);
	const bl = Math.min(r.bl, w / 2, h / 2);
	const yTop = Math.max(side === 1 ? tl : tr, cy - span);
	const yBot = Math.min(h - (side === 1 ? bl : br), cy + span);
	const yMid = (yTop + yBot) / 2;
	const half = Math.max(1, (yBot - yTop) / 2);

	if (side === 1) {
		const d = depth;
		const dentDown = angular
			? `L ${d.toFixed(2)},${yMid.toFixed(2)} L 0,${yBot.toFixed(2)}`
			: `C 0,${(yTop + half * 0.36).toFixed(2)} ${d.toFixed(2)},${(yMid - half * 0.44).toFixed(2)} ${d.toFixed(2)},${yMid.toFixed(2)} C ${d.toFixed(2)},${(yMid + half * 0.44).toFixed(2)} 0,${(yBot - half * 0.36).toFixed(2)} 0,${yBot.toFixed(2)}`;
		const dentUp = angular
			? `L ${d.toFixed(2)},${yMid.toFixed(2)} L 0,${yTop.toFixed(2)}`
			: `C 0,${(yBot - half * 0.36).toFixed(2)} ${d.toFixed(2)},${(yMid + half * 0.44).toFixed(2)} ${d.toFixed(2)},${yMid.toFixed(2)} C ${d.toFixed(2)},${(yMid - half * 0.44).toFixed(2)} 0,${(yTop + half * 0.36).toFixed(2)} 0,${yTop.toFixed(2)}`;
		const clip = `M ${tl},0 L ${w - tr},0 Q ${w},0 ${w},${tr} L ${w},${h - br} Q ${w},${h} ${w - br},${h} L ${bl},${h} Q 0,${h} 0,${h - bl} L 0,${yBot.toFixed(2)} ${dentUp} L 0,${tl} Q 0,0 ${tl},0 Z`;
		const edge = `M 0,${yTop.toFixed(2)} ${dentDown}`;
		return { clip, edge, apexX: d, apexY: yMid };
	}

	const x = w - depth;
	const dentDown = angular
		? `L ${x.toFixed(2)},${yMid.toFixed(2)} L ${w},${yBot.toFixed(2)}`
		: `C ${w},${(yTop + half * 0.36).toFixed(2)} ${x.toFixed(2)},${(yMid - half * 0.44).toFixed(2)} ${x.toFixed(2)},${yMid.toFixed(2)} C ${x.toFixed(2)},${(yMid + half * 0.44).toFixed(2)} ${w},${(yBot - half * 0.36).toFixed(2)} ${w},${yBot.toFixed(2)}`;
	const clip = `M ${tl},0 L ${w - tr},0 Q ${w},0 ${w},${tr} L ${w},${yTop.toFixed(2)} ${dentDown} L ${w},${h - br} Q ${w},${h} ${w - br},${h} L ${bl},${h} Q 0,${h} 0,${h - bl} L 0,${tl} Q 0,0 ${tl},0 Z`;
	const edge = `M ${w},${yTop.toFixed(2)} ${dentDown}`;
	return { clip, edge, apexX: x, apexY: yMid };
};

const dentSpring = (u) => {
	if (u <= 0 || u >= 1) return 0;
	if (u < 0.22) {
		const p = u / 0.22;
		return 1 - (1 - p) * (1 - p);
	}
	const q = (u - 0.22) / 0.78;
	return Math.exp(-3.4 * q) * Math.cos(q * Math.PI * 1.65);
};

export const measureStageClearance = (hostEl, anchors = {}) => {
	if (!hostEl || typeof window === 'undefined') {
		return { top: 0, right: 0, bottom: 0, left: 0 };
	}
	const ow = hostEl.offsetWidth || 0;
	const oh = hostEl.offsetHeight || 0;
	if (ow < 2 || oh < 2) {
		return { top: 0, right: 0, bottom: 0, left: 0 };
	}
	const hr = hostEl.getBoundingClientRect();
	const sx = Math.max(0.25, hr.width / ow);
	const sy = Math.max(0.25, hr.height / oh);
	const vpEl = anchors.viewport instanceof Element ? anchors.viewport : findScrollViewport(hostEl);
	const vp = vpEl
		? vpEl.getBoundingClientRect()
		: { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
	const msg = anchors.message instanceof Element ? anchors.message.getBoundingClientRect() : null;

	let availTop = Math.max(0, hr.top - vp.top - 6);
	let availBottom = Math.max(0, vp.bottom - hr.bottom - 4);
	let availLeft = Math.max(0, hr.left - vp.left - 4);
	let availRight = Math.max(0, vp.right - hr.right - 4);

	if (msg) {
		if (msg.left >= hr.right - 2) {
			availRight = Math.min(availRight, Math.max(0, msg.left - hr.right - 2));
		} else if (msg.right <= hr.left + 2) {
			availLeft = Math.min(availLeft, Math.max(0, hr.left - msg.right - 2));
		}
	}

	return {
		top: Math.round(Math.min(availTop / sy, oh * 1.65)),
		right: Math.round(Math.min(availRight / sx, ow * 0.32)),
		bottom: Math.round(Math.min(availBottom / sy, oh * 0.16)),
		left: Math.round(Math.min(availLeft / sx, ow * 0.32)),
	};
};

export const gazeVectorToElement = (hostEl, targetEl) => {
	if (!hostEl || !targetEl) return null;
	const a = boxOf(hostEl);
	const b = boxOf(targetEl);
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const d = Math.hypot(dx, dy) || 1;
	const scale = Math.min(1, d / Math.max(120, a.w * 2.5));
	return [(dx / d) * scale, (dy / d) * scale];
};

const SKIP_TEXT_PARENTS = new Set(['CODE', 'PRE', 'SVG', 'INPUT', 'TEXTAREA', 'BUTTON', 'SCRIPT', 'STYLE', 'OPTION']);

export const createChoreographer = (hostEl) => {
	let anchors = {};
	let activeAnim = null;
	let bubbleTimers = [];
	let dentCleanup = null;
	let letterCleanup = null;

	const clearBubbleTimers = () => {
		for (const id of bubbleTimers) clearTimeout(id);
		bubbleTimers = [];
	};

	const clearSurfaceEffects = () => {
		if (dentCleanup) {
			dentCleanup();
			dentCleanup = null;
		}
		if (letterCleanup) {
			letterCleanup();
			letterCleanup = null;
		}
	};

	const stop = () => {
		clearBubbleTimers();
		clearSurfaceEffects();
		if (activeAnim) {
			activeAnim.cancel();
			activeAnim = null;
		}
		if (hostEl) hostEl.style.transform = '';
	};

	const sideToMessage = () => {
		if (!(anchors.message instanceof Element) || !hostEl) return 1;
		const a = boxOf(hostEl);
		const b = boxOf(anchors.message);
		return b.x >= a.x ? 1 : -1;
	};

	const triggerWallDent = (surface, contactY, side, kind, strength) => {
		if (dentCleanup) {
			dentCleanup();
			dentCleanup = null;
		}
		if (!(surface instanceof HTMLElement)) return;
		const rect = surface.getBoundingClientRect();
		const w = rect.width;
		const h = rect.height;
		if (w < 40 || h < 28) return;

		const st = getComputedStyle(surface);
		const radii = {
			tl: parseFloat(st.borderTopLeftRadius) || 0,
			tr: parseFloat(st.borderTopRightRadius) || 0,
			br: parseFloat(st.borderBottomRightRadius) || 0,
			bl: parseFloat(st.borderBottomLeftRadius) || 0,
		};
		const borderW = parseFloat(side === 1 ? st.borderLeftWidth : st.borderRightWidth) || 1;
		const borderCol = (side === 1 ? st.borderLeftColor : st.borderRightColor) || 'rgba(128,128,128,0.35)';
		const hostH = hostEl?.offsetHeight || 56;
		const span = Math.min(Math.max(28, hostH * 0.72), h * 0.48);
		const cy = Math.max(span * 0.65, Math.min(h - span * 0.65, contactY - rect.top));
		const maxDepth = (kind === 'ghost' ? 14 : 24) * strength;
		const angular = kind === 'mesh';

		const prevClip = surface.style.clipPath;
		const prevPos = surface.style.position;
		const wasStatic = st.position === 'static';
		if (wasStatic) surface.style.position = 'relative';

		const svgNS = 'http://www.w3.org/2000/svg';
		const overlay = document.createElementNS(svgNS, 'svg');
		overlay.setAttribute('width', String(Math.ceil(w)));
		overlay.setAttribute('height', String(Math.ceil(h)));
		overlay.setAttribute('viewBox', `0 0 ${w} ${h}`);
		overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:20;';

		const glow = document.createElementNS(svgNS, 'circle');
		glow.setAttribute('r', String(Math.round(span * 0.72)));
		glow.setAttribute('fill', kind === 'ghost' ? 'rgba(147,197,253,0.22)' : 'rgba(255,255,255,0.28)');
		glow.setAttribute('opacity', '0');

		const strokePath = document.createElementNS(svgNS, 'path');
		strokePath.setAttribute('fill', 'none');
		strokePath.setAttribute('stroke', borderCol);
		strokePath.setAttribute('stroke-width', String(Math.max(1.5, borderW)));
		strokePath.setAttribute('stroke-linecap', 'round');

		overlay.appendChild(glow);
		overlay.appendChild(strokePath);
		surface.appendChild(overlay);

		let rafId = 0;
		const t0 = performance.now();
		const dur = 640;

		const cleanup = () => {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			surface.style.clipPath = prevClip;
			if (wasStatic) surface.style.position = prevPos;
			overlay.remove();
			if (dentCleanup === cleanup) dentCleanup = null;
		};
		dentCleanup = cleanup;

		const renderAt = (now) => {
			const u = (now - t0) / dur;
			if (u >= 1) {
				cleanup();
				return false;
			}
			const amp = dentSpring(u);
			const d = Math.max(-3.5, maxDepth * amp);
			if (d > 0.25) {
				const { clip, edge, apexX, apexY } = buildDentPaths(w, h, radii, side, cy, span, d, angular);
				surface.style.clipPath = `path("${clip}")`;
				strokePath.setAttribute('d', edge);
				strokePath.setAttribute('opacity', String(Math.min(1, d / 2.5)));
				glow.setAttribute('cx', apexX.toFixed(1));
				glow.setAttribute('cy', apexY.toFixed(1));
				glow.setAttribute('opacity', String(Math.max(0, Math.min(0.85, (d / maxDepth) * 0.72))));
			} else {
				surface.style.clipPath = prevClip;
				strokePath.setAttribute('opacity', '0');
				glow.setAttribute('opacity', '0');
			}
			return true;
		};

		const frame = (now) => {
			if (renderAt(now)) {
				rafId = requestAnimationFrame(frame);
			}
		};
		rafId = requestAnimationFrame(frame);
	};

	const triggerLetterShockwave = (surface, contactX, contactY, side, kind, strength) => {
		if (letterCleanup) {
			letterCleanup();
			letterCleanup = null;
		}
		if (!(surface instanceof HTMLElement) || typeof document === 'undefined') return;
		if (typeof window !== 'undefined' && window.getSelection && window.getSelection().toString()) return;

		const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
		const hitNodes = [];
		const range = document.createRange();
		let node;
		while ((node = walker.nextNode())) {
			const text = node.nodeValue;
			if (!text || !text.trim()) continue;
			let p = node.parentElement;
			let skip = false;
			while (p && p !== surface) {
				if (SKIP_TEXT_PARENTS.has(p.tagName)) {
					skip = true;
					break;
				}
				p = p.parentElement;
			}
			if (skip || !node.parentNode) continue;
			range.selectNodeContents(node);
			const nr = range.getBoundingClientRect();
			if (nr.width < 1 || nr.height < 1) continue;
			const distY = contactY < nr.top ? nr.top - contactY : contactY > nr.bottom ? contactY - nr.bottom : 0;
			const distX = side === 1 ? Math.max(0, nr.left - contactX) : Math.max(0, contactX - nr.right);
			if (distY <= 92 && distX <= 190) {
				hitNodes.push(node);
			}
		}
		if (!hitNodes.length) return;

		const restores = [];
		const animTargets = [];
		let budget = 54;

		for (const textNode of hitNodes) {
			if (budget <= 0) break;
			const parent = textNode.parentNode;
			if (!parent) continue;
			const str = textNode.nodeValue || '';
			const frag = document.createDocumentFragment();
			const inserted = [];
			const nodeSpans = [];

			let i = 0;
			while (i < str.length) {
				const ch = str[i];
				if (/\s/.test(ch)) {
					let j = i + 1;
					while (j < str.length && /\s/.test(str[j])) j += 1;
					const tn = document.createTextNode(str.slice(i, j));
					frag.appendChild(tn);
					inserted.push(tn);
					i = j;
					continue;
				}
				let j = i + 1;
				while (j < str.length && !/\s/.test(str[j])) j += 1;
				const word = str.slice(i, j);
				range.setStart(textNode, i);
				range.setEnd(textNode, j);
				const wr = range.getBoundingClientRect();
				const wDistY = contactY < wr.top ? wr.top - contactY : contactY > wr.bottom ? contactY - wr.bottom : 0;
				const wDistX = side === 1 ? Math.max(0, wr.left - contactX) : Math.max(0, contactX - wr.right);

				if (budget > 0 && wDistY <= 88 && wDistX <= 185) {
					const wordSpan = document.createElement('span');
					wordSpan.style.display = 'inline-block';
					wordSpan.style.whiteSpace = 'nowrap';
					for (let k = 0; k < word.length; k++) {
						const idx = i + k;
						range.setStart(textNode, idx);
						range.setEnd(textNode, idx + 1);
						const cr = range.getBoundingClientRect();
						const cx = cr.left + cr.width / 2;
						const cy = cr.top + cr.height / 2;
						const dx = cx - contactX;
						const dy = cy - contactY;
						const dist = Math.hypot(dx, dy);
						const sp = document.createElement('span');
						sp.textContent = word[k];
						sp.style.display = 'inline-block';
						sp.style.willChange = 'transform';
						wordSpan.appendChild(sp);
						if (dist <= 195 && budget > 0) {
							nodeSpans.push({ sp, dx, dy, dist, idx });
							budget -= 1;
						}
					}
					frag.appendChild(wordSpan);
					inserted.push(wordSpan);
				} else {
					const tn = document.createTextNode(word);
					frag.appendChild(tn);
					inserted.push(tn);
				}
				i = j;
			}

			if (!nodeSpans.length) continue;
			parent.replaceChild(frag, textNode);
			restores.push({ parent, textNode, inserted });
			for (const entry of nodeSpans) animTargets.push(entry);
		}

		if (!restores.length) return;

		let restoreTimer = 0;
		const cleanup = () => {
			if (restoreTimer) {
				clearTimeout(restoreTimer);
				restoreTimer = 0;
			}
			for (const { parent, textNode, inserted } of restores) {
				const first = inserted.find((n) => n.parentNode === parent);
				if (first) {
					parent.insertBefore(textNode, first);
					for (const n of inserted) {
						if (n.parentNode === parent) parent.removeChild(n);
					}
				}
			}
			if (letterCleanup === cleanup) letterCleanup = null;
		};
		letterCleanup = cleanup;

		let maxEnd = 0;
		for (const { sp, dx, dy, dist, idx } of animTargets) {
			const falloff = Math.exp(-dist / 86) * strength;
			if (falloff < 0.04) continue;
			const delay = Math.round(Math.min(165, dist * 1.1));
			const dur = 520;
			maxEnd = Math.max(maxEnd, delay + dur);

			let tx;
			let ty;
			let rot;
			if (kind === 'ghost') {
				tx = side * falloff * 5.5;
				ty = -falloff * (8.5 + (idx % 3) * 2.4);
				rot = (idx % 2 ? 1 : -1) * falloff * 8;
			} else {
				tx = side * falloff * (14.5 + (dist < 42 ? 4.5 : 0));
				ty = (dy / Math.max(20, dist)) * falloff * 7.5 + (idx % 2 ? -1.8 : 1.8) * falloff;
				rot = (dy >= 0 ? 1 : -1) * side * falloff * (kind === 'mesh' ? 15 : 11.5);
			}

			sp.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
					{ transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`, offset: 0.24 },
					{ transform: `translate3d(${(-tx * 0.22).toFixed(1)}px, ${(-ty * 0.18).toFixed(1)}px, 0) rotate(${(-rot * 0.22).toFixed(1)}deg)`, offset: 0.62 },
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
				],
				{ duration: dur, delay, easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)' },
			);
		}

		restoreTimer = setTimeout(cleanup, maxEnd + 70);
	};

	const impactBubble = (side, kind, strength = 1) => {
		const target = anchors.message;
		if (!(target instanceof HTMLElement)) return;
		const surface = resolveBubbleSurface(target, hostEl);
		if (!surface) return;
		const hr = hostEl ? hostEl.getBoundingClientRect() : surface.getBoundingClientRect();
		const sr = surface.getBoundingClientRect();
		const contactX = side === 1 ? sr.left : sr.right;
		const contactY = Math.max(sr.top + 18, Math.min(sr.bottom - 18, hr.top + hr.height / 2));

		triggerWallDent(surface, contactY, side, kind, strength);
		triggerLetterShockwave(surface, contactX, contactY, side, kind, strength);

		if (typeof surface.animate === 'function') {
			const px = (2.2 * strength * side).toFixed(1);
			surface.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0)' },
					{ transform: `translate3d(${px}px, 0px, 0)`, offset: 0.25 },
					{ transform: 'translate3d(0px, 0px, 0)' },
				],
				{ duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
			);
		}
	};

	const playForActivity = (activity, reducedMotion, opts = {}) => {
		stop();
		if (reducedMotion || !hostEl || typeof hostEl.animate !== 'function') return;
		const bubbleOk = opts.bubbleInteraction !== false;
		const kind = opts.kind || 'glass';
		if (activity === 'reading') {
			const target = anchors.composer || anchors.message;
			if (!target) return;
			const vec = gazeVectorToElement(hostEl, target);
			if (!vec) return;
			const [ux, uy] = vec;
			const dist = Math.min(8, Math.max(3, hostEl.offsetWidth * 0.09));
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0)' },
					{ transform: `translate3d(${(ux * dist).toFixed(1)}px, ${(uy * dist * 0.7).toFixed(1)}px, 0)` },
				],
				{ duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
			);
			return;
		}
		if (activity === 'nudge') {
			const side = sideToMessage();
			const reach = Math.min(26, Math.max(16, hostEl.offsetWidth * 0.34));
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) scale(1, 1) rotate(0deg)', offset: 0 },
					{ transform: `translate3d(${(-side * 4).toFixed(1)}px, -1px, 0) scale(0.95, 1.05) rotate(${-side * 5}deg)`, offset: 0.14 },
					{ transform: `translate3d(${(side * reach).toFixed(1)}px, -1px, 0) scale(0.91, 1.09) rotate(${side * 6}deg)`, offset: 0.27 },
					{ transform: `translate3d(${(-side * 3).toFixed(1)}px, 0px, 0) scale(1.03, 0.97) rotate(${-side * 2}deg)`, offset: 0.44 },
					{ transform: `translate3d(${(side * (reach + 2)).toFixed(1)}px, -1px, 0) scale(0.89, 1.11) rotate(${side * 7}deg)`, offset: 0.57 },
					{ transform: `translate3d(${(-side * 2).toFixed(1)}px, 0px, 0) scale(1.02, 0.98) rotate(0deg)`, offset: 0.78 },
					{ transform: 'translate3d(0px, 0px, 0) scale(1, 1) rotate(0deg)', offset: 1 },
				],
				{ duration: 980, easing: 'ease-in-out' },
			);
			if (bubbleOk && anchors.message instanceof Element) {
				bubbleTimers.push(setTimeout(() => impactBubble(side, kind, 0.85), 240));
				bubbleTimers.push(setTimeout(() => impactBubble(side, kind, 1.1), 540));
			}
			return;
		}
		if (activity === 'done') {
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) scale(1)' },
					{ transform: 'translate3d(0px, -5px, 0) scale(1.04)', offset: 0.35 },
					{ transform: 'translate3d(0px, 0px, 0) scale(1)' },
				],
				{ duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
			);
			if (bubbleOk && anchors.message instanceof Element && typeof anchors.message.animate === 'function') {
				anchors.message.animate(
					[
						{ transform: 'translate3d(0px, 0px, 0)' },
						{ transform: 'translate3d(0px, -2px, 0)', offset: 0.38 },
						{ transform: 'translate3d(0px, 0px, 0)' },
					],
					{ duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
				);
			}
			return;
		}
		if (activity === 'dormant') {
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0)' },
					{ transform: 'translate3d(0px, 2px, 0)' },
				],
				{ duration: 600, easing: 'ease-out', fill: 'forwards' },
			);
		}
	};

	const playForAffect = (mood, reducedMotion, opts = {}) => {
		if (reducedMotion || !hostEl || typeof hostEl.animate !== 'function') return;
		const bubbleOk = opts.bubbleInteraction !== false;
		const kind = opts.kind || 'glass';
		const side = sideToMessage();
		if (mood === 'confused') {
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
					{ transform: `translate3d(${(-side * 5).toFixed(1)}px, -1px, 0) rotate(${-side * 6}deg)`, offset: 0.3 },
					{ transform: `translate3d(${(-side * 3).toFixed(1)}px, 0px, 0) rotate(${side * 3}deg)`, offset: 0.65 },
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
				],
				{ duration: 540, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
			);
		} else if (mood === 'surprised') {
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) scale(1)' },
					{ transform: 'translate3d(0px, -6px, 0) scale(1.06)', offset: 0.25 },
					{ transform: 'translate3d(0px, 0px, 0) scale(1)' },
				],
				{ duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
			);
		} else if (mood === 'happy') {
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) scale(1)' },
					{ transform: 'translate3d(0px, -5px, 0) scale(1.04)', offset: 0.28 },
					{ transform: 'translate3d(0px, 0px, 0) scale(1)', offset: 0.55 },
					{ transform: 'translate3d(0px, -3px, 0) scale(1.02)', offset: 0.78 },
					{ transform: 'translate3d(0px, 0px, 0) scale(1)' },
				],
				{ duration: 580, easing: 'ease-out' },
			);
			if (bubbleOk && anchors.message instanceof Element) {
				impactBubble(side, kind, 0.45);
			}
		}
	};

	return {
		setAnchors: (next) => { anchors = next || {}; },
		getAnchors: () => anchors,
		measureStage: () => measureStageClearance(hostEl, anchors),
		resolveAttention: (target) => {
			if (!target || target === 'user') return null;
			const el = typeof target === 'string' ? anchors[target] : target instanceof Element ? target : null;
			return gazeVectorToElement(hostEl, el);
		},
		playForActivity,
		playForAffect,
		destroy: stop,
	};
};
