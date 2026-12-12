const isRect = (r) =>
	r != null &&
	[r.left, r.right, r.top, r.bottom].every(Number.isFinite) &&
	r.left < r.right &&
	r.top < r.bottom;

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const fitMotion = ({
	slot,
	clip,
	avoid = [],
	allowOverflow = false,
	maxScale = 2.25,
	side = 1,
	gap = 3,
	maxRise = 1.65,
}) => {
	if (!isRect(slot) || !isRect(clip) || !Array.isArray(avoid) || !avoid.every(isRect)) return null;

	const { min, max, floor } = Math;
	const base = min(slot.right - slot.left, slot.bottom - slot.top);
	const center = (slot.left + slot.right) / 2;
	const foot = slot.bottom;
	const home = { left: center - base / 2, right: center + base / 2, top: foot - base, bottom: foot };
	if (
		home.left < clip.left ||
		home.right > clip.right ||
		home.top < clip.top ||
		foot > clip.bottom ||
		avoid.some((obstacle) => overlaps(home, obstacle))
	)
		return null;

	const compact = { x: home.left, y: home.top, size: base, circle: true, rise: 0 };
	if (
		allowOverflow !== true ||
		![maxScale, maxRise, gap].every(Number.isFinite) ||
		maxScale <= 1 ||
		gap < 0 ||
		maxRise < 0 ||
		![1, -1].includes(side)
	)
		return compact;

	const ceiling = max(clip.top, home.top - base * maxRise);
	const place = (size) => {
		const top = foot - size;
		let left = max(clip.left, center - size / 2 - base * 0.41, home.right - size);
		let right = min(clip.right - size, center - size / 2 + base * 0.41, home.left);
		for (const rect of avoid) {
			if (rect.bottom + gap <= top || rect.top - gap >= foot) continue;
			if (rect.right <= center) left = max(left, rect.right + gap);
			else right = min(right, rect.left - size - gap);
		}
		if (right < left) return null;

		const x = min(right, max(left, center - size / 2 + side * (size - base) * 0.16));
		let limit = ceiling;
		for (const rect of avoid) {
			if (rect.right + gap > x && rect.left - gap < x + size && rect.bottom + gap <= top)
				limit = max(limit, rect.bottom + gap);
		}
		return { x, y: top, size, circle: false, rise: floor(max(0, top - limit)) };
	};

	let low = floor(base) + 1;
	let high = min(
		Number.MAX_SAFE_INTEGER,
		floor(min(maxScale * base, clip.right - clip.left, foot - ceiling)),
	);
	let best = compact;
	while (low <= high) {
		const size = low + floor((high - low) / 2);
		const box = place(size);
		if (box) {
			best = box;
			low = size + 1;
		} else high = size - 1;
	}
	if (best.circle) {
		const vertical = place(base);
		if (vertical?.rise > 0) return { ...vertical, circle: true };
	}
	return best;
};

export { fitMotion };
