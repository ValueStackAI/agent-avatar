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

export const createChoreographer = (hostEl) => {
	let anchors = {};
	let activeAnim = null;
	let bubbleTimers = [];

	const clearBubbleTimers = () => {
		for (const id of bubbleTimers) clearTimeout(id);
		bubbleTimers = [];
	};

	const stop = () => {
		clearBubbleTimers();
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

	const bumpMessage = (side, strength = 1) => {
		const target = anchors.message;
		if (!(target instanceof Element) || typeof target.animate !== 'function') return;
		const px = (5 * strength * side).toFixed(1);
		const back = (-1.4 * strength * side).toFixed(1);
		const deg = (0.35 * strength * side).toFixed(2);
		target.animate(
			[
				{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
				{ transform: `translate3d(${px}px, -1px, 0) rotate(${deg}deg)`, offset: 0.28 },
				{ transform: `translate3d(${back}px, 0px, 0) rotate(${(-0.1 * strength * side).toFixed(2)}deg)`, offset: 0.68 },
				{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
			],
			{ duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
		);
	};

	const playForActivity = (activity, reducedMotion, opts = {}) => {
		stop();
		if (reducedMotion || !hostEl || typeof hostEl.animate !== 'function') return;
		const bubbleOk = opts.bubbleInteraction !== false;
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
			const reach = Math.min(12, Math.max(7, hostEl.offsetWidth * 0.16));
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)', offset: 0 },
					{ transform: `translate3d(${(-side * 3).toFixed(1)}px, -1px, 0) rotate(${-side * 4}deg)`, offset: 0.14 },
					{ transform: `translate3d(${(side * reach).toFixed(1)}px, -2px, 0) rotate(${side * 6}deg)`, offset: 0.28 },
					{ transform: `translate3d(${(-side * 2).toFixed(1)}px, 0px, 0) rotate(${-side * 2}deg)`, offset: 0.42 },
					{ transform: `translate3d(${(side * (reach + 1.5)).toFixed(1)}px, -2px, 0) rotate(${side * 7}deg)`, offset: 0.56 },
					{ transform: `translate3d(${(-side * 1.5).toFixed(1)}px, 0px, 0) rotate(0deg)`, offset: 0.76 },
					{ transform: 'translate3d(0px, 0px, 0) rotate(0deg)', offset: 1 },
				],
				{ duration: 960, easing: 'ease-in-out' },
			);
			if (bubbleOk && anchors.message instanceof Element) {
				bubbleTimers.push(setTimeout(() => bumpMessage(side, 0.9), 240));
				bubbleTimers.push(setTimeout(() => bumpMessage(side, 1.1), 520));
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
				bumpMessage(side, 0.45);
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
