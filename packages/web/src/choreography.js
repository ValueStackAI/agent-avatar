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

const isTransparentColor = (col) => {
	if (!col || col === 'transparent' || col === 'none') return true;
	const rgba = col.match(/rgba?\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
	if (rgba && Number(rgba[1]) <= 0.04) return true;
	const slash = col.match(/\/\s*([\d.]+)(%?)\s*\)/);
	if (slash) {
		const val = Number(slash[1]) / (slash[2] ? 100 : 1);
		if (val <= 0.04) return true;
	}
	return false;
};

const hasVisiblePaint = (el) => {
	const st = getComputedStyle(el);
	const hasBg = !isTransparentColor(st.backgroundColor);
	const hasBorder =
		((parseFloat(st.borderLeftWidth) || 0) > 0.4 && !isTransparentColor(st.borderLeftColor)) ||
		((parseFloat(st.borderRightWidth) || 0) > 0.4 && !isTransparentColor(st.borderRightColor));
	return hasBg || hasBorder;
};

const hasTextContent = (el) => Boolean(el.textContent && el.textContent.trim().length > 0);

const resolveBubbleSurface = (target, hostEl) => {
	if (!(target instanceof HTMLElement)) return null;
	const branded = target.matches('[data-message-branding], [data-branded-surface]')
		? target
		: target.querySelector('[data-message-branding], [data-branded-surface]');
	if (branded instanceof HTMLElement && hasTextContent(branded)) {
		return branded;
	}
	if (hasVisiblePaint(target) && hasTextContent(target)) return target;
	const hr = hostEl ? hostEl.getBoundingClientRect() : null;
	const hy = hr ? hr.top + hr.height / 2 : 0;
	let best = null;
	let bestScore = -1;
	const candidates = target.querySelectorAll('div, article, section');
	for (const el of candidates) {
		if (!(el instanceof HTMLElement)) continue;
		if (el.getAttribute('aria-hidden') === 'true') continue;
		if (!hasTextContent(el)) continue;
		const r = el.getBoundingClientRect();
		if (r.width < 80 || r.height < 28) continue;
		if (!hasVisiblePaint(el)) continue;
		if (hr && (r.bottom < hr.top - 48 || r.top > hr.bottom + 48)) continue;
		const overlapsY = hr && hy >= r.top - 14 && hy <= r.bottom + 14 ? 100000 : 0;
		const score = overlapsY + r.width * r.height;
		if (score > bestScore) {
			best = el;
			bestScore = score;
		}
	}
	return best || target;
};

const resolveBorderStyle = (surface, side) => {
	const st = getComputedStyle(surface);
	const isFaceted = surface.hasAttribute('data-faceted');
	if (isFaceted) {
		const mat = surface.querySelector('.facet-material');
		const matBg = mat instanceof HTMLElement ? getComputedStyle(mat).backgroundColor : '';
		return {
			width: 1.5,
			color: !isTransparentColor(matBg) ? matBg : 'rgba(128,128,128,0.45)',
		};
	}
	const w = parseFloat(side === 1 ? st.borderLeftWidth : st.borderRightWidth) || 1;
	const col = side === 1 ? st.borderLeftColor : st.borderRightColor;
	return {
		width: Math.max(1.25, w),
		color: !isTransparentColor(col) ? col : 'rgba(128,128,128,0.4)',
	};
};

const buildDentPaths = (w, h, r, side, cy, span, depth, angular) => {
	const tl = Math.min(r.tl, w / 2, h / 2);
	const tr = Math.min(r.tr, w / 2, h / 2);
	const br = Math.min(r.br, w / 2, h / 2);
	const bl = Math.min(r.bl, w / 2, h / 2);
	const minCorner = side === 1 ? tl : tr;
	const maxCorner = h - (side === 1 ? bl : br);
	const apexY = Math.max(minCorner + 12, Math.min(maxCorner - 12, cy));
	const yTop = Math.max(minCorner, apexY - span);
	const yBot = Math.min(maxCorner, apexY + span);
	const topHalf = Math.max(4, apexY - yTop);
	const botHalf = Math.max(4, yBot - apexY);

	if (side === 1) {
		const d = depth;
		const dentDown = angular
			? `L ${d.toFixed(2)},${apexY.toFixed(2)} L 0,${yBot.toFixed(2)}`
			: `C 0,${(yTop + topHalf * 0.36).toFixed(2)} ${d.toFixed(2)},${(apexY - topHalf * 0.48).toFixed(2)} ${d.toFixed(2)},${apexY.toFixed(2)} C ${d.toFixed(2)},${(apexY + botHalf * 0.48).toFixed(2)} 0,${(yBot - botHalf * 0.36).toFixed(2)} 0,${yBot.toFixed(2)}`;
		const dentUp = angular
			? `L ${d.toFixed(2)},${apexY.toFixed(2)} L 0,${yTop.toFixed(2)}`
			: `C 0,${(yBot - botHalf * 0.36).toFixed(2)} ${d.toFixed(2)},${(apexY + botHalf * 0.48).toFixed(2)} ${d.toFixed(2)},${apexY.toFixed(2)} C ${d.toFixed(2)},${(apexY - topHalf * 0.48).toFixed(2)} 0,${(yTop + topHalf * 0.36).toFixed(2)} 0,${yTop.toFixed(2)}`;
		const clip = `M ${tl},0 L ${w - tr},0 Q ${w},0 ${w},${tr} L ${w},${h - br} Q ${w},${h} ${w - br},${h} L ${bl},${h} Q 0,${h} 0,${h - bl} L 0,${yBot.toFixed(2)} ${dentUp} L 0,${tl} Q 0,0 ${tl},0 Z`;
		const edge = `M 0,${yTop.toFixed(2)} ${dentDown}`;
		return { clip, edge, apexX: d, apexY };
	}

	const x = w - depth;
	const dentDown = angular
		? `L ${x.toFixed(2)},${apexY.toFixed(2)} L ${w},${yBot.toFixed(2)}`
		: `C ${w},${(yTop + topHalf * 0.36).toFixed(2)} ${x.toFixed(2)},${(apexY - topHalf * 0.48).toFixed(2)} ${x.toFixed(2)},${apexY.toFixed(2)} C ${x.toFixed(2)},${(apexY + botHalf * 0.48).toFixed(2)} ${w},${(yBot - botHalf * 0.36).toFixed(2)} ${w},${yBot.toFixed(2)}`;
	const clip = `M ${tl},0 L ${w - tr},0 Q ${w},0 ${w},${tr} L ${w},${yTop.toFixed(2)} ${dentDown} L ${w},${h - br} Q ${w},${h} ${w - br},${h} L ${bl},${h} Q 0,${h} 0,${h - bl} L 0,${tl} Q 0,0 ${tl},0 Z`;
	const edge = `M ${w},${yTop.toFixed(2)} ${dentDown}`;
	return { clip, edge, apexX: x, apexY };
};

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInQuad = (t) => t * t;

const sampleNudgeX = (ms, kissDist, indentMax) => {
	const peak1 = kissDist + indentMax * 0.85;
	const peak2 = kissDist + indentMax * 1.05;
	const restMid = Math.max(-2, kissDist * 0.18);

	if (ms < 150) {
		return -7 * easeInOut(ms / 150);
	}
	if (ms < 310) {
		const p = (ms - 150) / 160;
		return -7 + (peak1 + 7) * easeInQuad(p);
	}
	if (ms < 365) {
		const p = (ms - 310) / 55;
		return peak1 + Math.sin(p * Math.PI) * 1.5;
	}
	if (ms < 520) {
		const p = (ms - 365) / 155;
		return peak1 + (restMid - peak1) * easeOutCubic(p);
	}
	if (ms < 670) {
		const p = (ms - 520) / 150;
		return restMid + (peak2 - restMid) * easeInQuad(p);
	}
	if (ms < 735) {
		const p = (ms - 670) / 65;
		return peak2 + Math.sin(p * Math.PI) * 1.8;
	}
	if (ms < 1080) {
		const p = (ms - 735) / 345;
		return peak2 * (1 - easeOutCubic(p));
	}
	return 0;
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
	let nudgeCleanup = null;
	let letterCleanup = null;

	const clearAll = () => {
		if (nudgeCleanup) {
			nudgeCleanup();
			nudgeCleanup = null;
		}
		if (letterCleanup) {
			letterCleanup();
			letterCleanup = null;
		}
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
				if (SKIP_TEXT_PARENTS.has(p.tagName) || p.getAttribute('aria-hidden') === 'true') {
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
			if (distY <= 78 && distX <= 200) {
				hitNodes.push({ node, score: Math.hypot(distX, distY * 1.4) });
			}
		}
		if (!hitNodes.length) return;
		hitNodes.sort((a, b) => a.score - b.score);

		const restores = [];
		const animTargets = [];
		let budget = 64;

		for (const { node: textNode } of hitNodes) {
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

				if (budget > 0 && wDistY <= 68 && wDistX <= 195) {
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
						if (dist <= 220 && budget > 0) {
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
		for (const { sp, dy, dist, idx } of animTargets) {
			const falloff = Math.exp(-dist / 115) * strength;
			if (falloff < 0.05) continue;
			const delay = Math.round(Math.min(130, dist * 0.62));
			const dur = 460;
			maxEnd = Math.max(maxEnd, delay + dur);

			let tx;
			let ty;
			let rot;
			let sc;
			if (kind === 'ghost') {
				tx = side * falloff * 3.5;
				ty = -falloff * (6.5 + (idx % 3) * 1.6);
				rot = (idx % 2 ? 1 : -1) * falloff * 7;
				sc = 1 + falloff * 0.04;
			} else {
				tx = side * falloff * 6.8;
				ty = (dy / Math.max(24, dist)) * falloff * 4.2 - falloff * 2.2;
				rot = (dy >= 0 ? 1 : -1) * side * falloff * (kind === 'mesh' ? 11 : 8.5);
				sc = 1 + falloff * 0.05;
			}

			sp.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg) scale(1)' },
					{ transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`, offset: 0.24 },
					{ transform: `translate3d(${(-tx * 0.2).toFixed(1)}px, ${(-ty * 0.16).toFixed(1)}px, 0) rotate(${(-rot * 0.2).toFixed(1)}deg) scale(1)`, offset: 0.62 },
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg) scale(1)' },
				],
				{ duration: dur, delay, easing: 'cubic-bezier(0.22, 1.32, 0.36, 1)' },
			);
		}

		restoreTimer = setTimeout(cleanup, maxEnd + 80);
	};

	const runCoupledNudge = (kind, bubbleOk) => {
		const target = bubbleOk && anchors.message instanceof HTMLElement ? anchors.message : null;
		const surface = target ? resolveBubbleSurface(target, hostEl) : null;
		const side = sideToMessage();

		const hr = hostEl.getBoundingClientRect();
		const ow = Math.max(1, hostEl.offsetWidth || hr.width);
		const sx = Math.max(0.25, hr.width / ow);
		const orbCx = hr.left + hr.width / 2;
		const orbCy = hr.top + hr.height / 2;
		const orbR = Math.min(hr.width, hr.height) * 0.36;

		let kissDist = 14;
		let indentMax = kind === 'ghost' ? 11 : 18;
		let surfaceState = null;

		if (surface) {
			const sr = surface.getBoundingClientRect();
			const rawKissScreen = side === 1 ? sr.left - (orbCx + orbR) : orbCx - orbR - sr.right;
			kissDist = Math.max(2, Math.min(64, rawKissScreen / sx));

			const st = getComputedStyle(surface);
			const edgePad = parseFloat(side === 1 ? st.paddingLeft : st.paddingRight) || 14;
			const safeIndent = Math.min(13, Math.max(8, edgePad - 2));
			indentMax = (kind === 'ghost' ? Math.min(9, safeIndent) : safeIndent) / sx;
			const radii = {
				tl: parseFloat(st.borderTopLeftRadius) || 0,
				tr: parseFloat(st.borderTopRightRadius) || 0,
				br: parseFloat(st.borderBottomRightRadius) || 0,
				bl: parseFloat(st.borderBottomLeftRadius) || 0,
			};
			const border = resolveBorderStyle(surface, side);
			const w = sr.width;
			const h = sr.height;
			const span = Math.min(Math.max(30, hr.height * 0.68), h * 0.48);
			const cy = Math.max(16, Math.min(h - 16, orbCy - sr.top));
			const contactX = side === 1 ? sr.left : sr.right;
			const contactY = sr.top + cy;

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
			glow.setAttribute('r', String(Math.round(span * 0.68)));
			glow.setAttribute('fill', kind === 'ghost' ? 'rgba(147,197,253,0.24)' : 'rgba(255,255,255,0.28)');
			glow.setAttribute('opacity', '0');

			const strokePath = document.createElementNS(svgNS, 'path');
			strokePath.setAttribute('fill', 'none');
			strokePath.setAttribute('stroke', border.color);
			strokePath.setAttribute('stroke-width', String(border.width));
			strokePath.setAttribute('stroke-linecap', 'round');
			strokePath.setAttribute('opacity', '0');

			overlay.appendChild(glow);
			overlay.appendChild(strokePath);
			surface.appendChild(overlay);

			surfaceState = {
				surface,
				w,
				h,
				radii,
				span,
				cy,
				contactX,
				contactY,
				angular: kind === 'mesh',
				prevClip,
				prevPos,
				wasStatic,
				overlay,
				glow,
				strokePath,
			};
		}

		const liftTarget = hostEl.closest('button') || hostEl;
		const prevZ = liftTarget instanceof HTMLElement ? liftTarget.style.zIndex : '';
		if (liftTarget instanceof HTMLElement) liftTarget.style.zIndex = '30';

		let rafId = 0;
		const t0 = performance.now();
		const totalDur = 1180;
		let wallD = 0;
		let wallV = 0;
		let lastNow = t0;
		let beat1Hit = false;
		let beat2Hit = false;

		const cleanup = () => {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			hostEl.style.transform = '';
			if (liftTarget instanceof HTMLElement) liftTarget.style.zIndex = prevZ;
			if (surfaceState) {
				surfaceState.surface.style.clipPath = surfaceState.prevClip;
				if (surfaceState.wasStatic) surfaceState.surface.style.position = surfaceState.prevPos;
				surfaceState.overlay.remove();
			}
			if (nudgeCleanup === cleanup) nudgeCleanup = null;
		};
		nudgeCleanup = cleanup;

		const frame = (now) => {
			const ms = now - t0;
			const dt = Math.min(0.033, Math.max(0.001, (now - lastNow) / 1000));
			lastNow = now;

			const xLocal = sampleNudgeX(ms, kissDist, indentMax);
			const penLocal = Math.max(0, xLocal - kissDist);
			const penScreen = penLocal * sx;

			const squashRatio = Math.min(0.14, (penLocal / Math.max(1, indentMax)) * 0.13);
			const scX = 1 - squashRatio;
			const scY = 1 + squashRatio;
			const leanDeg = side * Math.max(-6, Math.min(8, (xLocal / Math.max(1, kissDist + indentMax)) * 7));
			hostEl.style.transform = `translate3d(${(side * xLocal).toFixed(2)}px, 0px, 0) scale(${scX.toFixed(3)}, ${scY.toFixed(3)}) rotate(${leanDeg.toFixed(2)}deg)`;

			if (surfaceState) {
				if (penScreen >= wallD) {
					wallD = penScreen;
					wallV = 0;
				} else {
					const kSpring = 210;
					const damping = 16;
					const accel = -kSpring * wallD - damping * wallV;
					wallV += accel * dt;
					wallD += wallV * dt;
					if (wallD < 0 && wallD < -3) wallD = -3;
				}

				if (!beat1Hit && ms < 450 && penScreen > 3) {
					beat1Hit = true;
					triggerLetterShockwave(surfaceState.surface, surfaceState.contactX, surfaceState.contactY, side, kind, 0.9);
				}
				if (!beat2Hit && ms >= 520 && penScreen > 3) {
					beat2Hit = true;
					triggerLetterShockwave(surfaceState.surface, surfaceState.contactX, surfaceState.contactY, side, kind, 1.15);
				}

				if (wallD > 0.35) {
					const { clip, edge, apexX, apexY } = buildDentPaths(
						surfaceState.w,
						surfaceState.h,
						surfaceState.radii,
						side,
						surfaceState.cy,
						surfaceState.span,
						wallD,
						surfaceState.angular,
					);
					surfaceState.surface.style.clipPath = `path("${clip}")`;
					surfaceState.strokePath.setAttribute('d', edge);
					surfaceState.strokePath.setAttribute('opacity', String(Math.min(1, wallD / 2)));
					surfaceState.glow.setAttribute('cx', apexX.toFixed(1));
					surfaceState.glow.setAttribute('cy', apexY.toFixed(1));
					surfaceState.glow.setAttribute('opacity', String(Math.min(0.75, (wallD / Math.max(1, indentMax * sx)) * 0.7)));
				} else {
					surfaceState.surface.style.clipPath = surfaceState.prevClip;
					surfaceState.strokePath.setAttribute('opacity', '0');
					surfaceState.glow.setAttribute('opacity', '0');
				}
			}

			if (ms >= totalDur && Math.abs(wallD) < 0.3 && Math.abs(wallV) < 2) {
				cleanup();
				return;
			}
			if (ms >= totalDur + 360) {
				cleanup();
				return;
			}
			rafId = requestAnimationFrame(frame);
		};

		rafId = requestAnimationFrame(frame);
	};

	const playForActivity = (activity, reducedMotion, opts = {}) => {
		clearAll();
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
			runCoupledNudge(kind, bubbleOk);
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
		destroy: clearAll,
	};
};
