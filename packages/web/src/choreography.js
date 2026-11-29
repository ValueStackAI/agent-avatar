const boxOf = (el) => {
	const r = el.getBoundingClientRect();
	return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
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

	const stop = () => {
		if (activeAnim) {
			activeAnim.cancel();
			activeAnim = null;
		}
		hostEl.style.transform = '';
	};

	const playForActivity = (activity, reducedMotion) => {
		stop();
		if (reducedMotion) return;
		const target = activity === 'reading'
			? (anchors.composer || anchors.message)
			: activity === 'nudge'
				? (anchors.message || anchors.composer)
				: null;
		if (!target) return;
		const vec = gazeVectorToElement(hostEl, target);
		if (!vec) return;
		const [ux, uy] = vec;
		const dist = Math.min(14, Math.max(6, hostEl.offsetWidth * 0.14));
		if (activity === 'reading') {
			activeAnim = hostEl.animate(
				[{ transform: 'translate(0px, 0px)' }, { transform: `translate(${(ux * dist).toFixed(1)}px, ${(uy * dist).toFixed(1)}px)` }],
				{ duration: 420, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)', fill: 'forwards' },
			);
		} else if (activity === 'nudge') {
			const kx = (ux * dist * 1.15).toFixed(1);
			const ky = (uy * dist * 1.15).toFixed(1);
			activeAnim = hostEl.animate(
				[
					{ transform: 'translate(0px, 0px)' },
					{ transform: `translate(${kx}px, ${ky}px)` },
					{ transform: 'translate(0px, 0px)' },
					{ transform: `translate(${kx}px, ${ky}px)` },
					{ transform: 'translate(0px, 0px)' },
				],
				{ duration: 900, easing: 'ease-in-out' },
			);
		}
	};

	return {
		setAnchors: (next) => { anchors = next || {}; },
		resolveAttention: (target) => {
			if (!target || target === 'user') return null;
			const el = typeof target === 'string' ? anchors[target] : target instanceof Element ? target : null;
			return gazeVectorToElement(hostEl, el);
		},
		playForActivity,
		destroy: stop,
	};
};
