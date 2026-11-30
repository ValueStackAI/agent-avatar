const TAU = Math.PI * 2;

export const SKIN_MODES = [
	{ id: 'live', label: 'Default', about: 'Smooth 60 fps real-time volumetric rendering.', fps: 0 },
	{ id: 'twos', label: 'On twos (12 fps)', about: 'Clean 12 fps stepped cadence to test animated-on-twos feel.', fps: 12 },
	{ id: 'sketch', label: 'Ink sketch (60 fps)', about: 'Monochrome graphite contours and paper hatching at smooth 60 fps.', fps: 0 },
	{ id: 'riso', label: 'Riso print (60 fps)', about: 'Off-register pink and cobalt ink drums with tactile paper grain.', fps: 0 },
	{ id: 'hologram', label: 'Hologram (60 fps)', about: 'Projected cyan and violet beam with soft moving scanlines.', fps: 0 },
	{ id: 'pixel', label: 'Pixel sprite (60 fps)', about: 'Crisp hi-bit nearest-neighbour sprite moving smoothly at 60 fps.', fps: 0 },
	{ id: 'crt', label: 'CRT phosphor (60 fps)', about: 'RGB phosphor sub-pixel split with scanlines and phosphor bloom.', fps: 0 },
	{ id: 'chrome', label: 'Liquid chrome (60 fps)', about: 'High-contrast silver metallic finish with cool specular highlights.', fps: 0 },
	{ id: 'thermal', label: 'Thermal (60 fps)', about: 'Infrared heat-map palette from indigo through magenta to molten gold.', fps: 0 },
];

export const skinMeta = (id) => SKIN_MODES.find((s) => s.id === id) || SKIN_MODES[0];

const rng = (seed) => {
	let a = (seed >>> 0) || 1;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

const PAT_CACHE = {};

const getHatchTile = (ink) => {
	const key = `hatch:${ink}`;
	if (PAT_CACHE[key]) return PAT_CACHE[key];
	const c = document.createElement('canvas');
	c.width = 48;
	c.height = 48;
	const g = c.getContext('2d');
	g.strokeStyle = ink;
	g.globalAlpha = 0.34;
	g.lineWidth = 1.4;
	for (let d = -48; d < 96; d += 6) {
		g.beginPath();
		g.moveTo(d, 0);
		g.lineTo(d - 34, 48);
		g.stroke();
	}
	g.globalAlpha = 0.14;
	g.lineWidth = 1;
	for (let d = -48; d < 96; d += 12) {
		g.beginPath();
		g.moveTo(d, 0);
		g.lineTo(d + 28, 48);
		g.stroke();
	}
	return (PAT_CACHE[key] = c);
};

const getGrainTile = () => {
	if (PAT_CACHE.grain) return PAT_CACHE.grain;
	const c = document.createElement('canvas');
	c.width = 96;
	c.height = 96;
	const g = c.getContext('2d');
	const rand = rng(4049);
	g.fillStyle = '#000';
	for (let i = 0; i < 300; i++) {
		g.globalAlpha = 0.16 + rand() * 0.35;
		g.fillRect(rand() * 96, rand() * 96, 1 + rand() * 1.2, 1 + rand() * 1.2);
	}
	return (PAT_CACHE.grain = c);
};

const getScanlineTile = () => {
	if (PAT_CACHE.scan) return PAT_CACHE.scan;
	const c = document.createElement('canvas');
	c.width = 8;
	c.height = 6;
	const g = c.getContext('2d');
	g.fillStyle = 'rgba(0,0,0,0.22)';
	g.fillRect(0, 0, 8, 2);
	return (PAT_CACHE.scan = c);
};

const ensureBuf = (scratch, key, w, h) => {
	let entry = scratch[key];
	if (!entry) {
		const canvas = document.createElement('canvas');
		canvas.width = w;
		canvas.height = h;
		entry = scratch[key] = { canvas, ctx: canvas.getContext('2d') };
	}
	if (entry.canvas.width !== w || entry.canvas.height !== h) {
		entry.canvas.width = w;
		entry.canvas.height = h;
	}
	return entry;
};

const drawTinted = (scratch, key, src, color, w, h, preserveLuma) => {
	const buf = ensureBuf(scratch, key, w, h);
	const c = buf.ctx;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalCompositeOperation = 'source-over';
	c.globalAlpha = 1;
	c.clearRect(0, 0, w, h);
	c.drawImage(src, 0, 0);
	if (preserveLuma) {
		c.globalCompositeOperation = 'saturation';
		c.fillStyle = '#808080';
		c.fillRect(0, 0, w, h);
		c.globalCompositeOperation = 'multiply';
		c.fillStyle = color;
		c.fillRect(0, 0, w, h);
		c.globalCompositeOperation = 'destination-in';
		c.drawImage(src, 0, 0);
	} else {
		c.globalCompositeOperation = 'source-in';
		c.fillStyle = color;
		c.fillRect(0, 0, w, h);
	}
	c.globalCompositeOperation = 'source-over';
	return buf.canvas;
};

export const applySkin = (ctx, src, skinId, seed, onDark, scratch, darkGround = false, clipMask = false) => {
	const w = src.width;
	const h = src.height;
	const minDim = Math.min(w, h);
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = 'source-over';
	ctx.globalAlpha = 1;
	ctx.clearRect(0, 0, w, h);

	if (skinId === 'live' || skinId === 'twos') {
		ctx.drawImage(src, 0, 0);
		return;
	}

	if (skinId === 'sketch') {
		const ink = onDark ? '#f2efe6' : '#14161c';
		const outline = Math.max(1.2, minDim * 0.0055);
		const sil = drawTinted(scratch, 'sketchSil', src, ink, w, h, false);

		const mono = ensureBuf(scratch, 'sketchMono', w, h);
		const mc = mono.ctx;
		mc.setTransform(1, 0, 0, 1, 0, 0);
		mc.globalCompositeOperation = 'source-over';
		mc.globalAlpha = 1;
		mc.clearRect(0, 0, w, h);
		mc.drawImage(src, 0, 0);
		mc.globalCompositeOperation = 'saturation';
		mc.fillStyle = '#808080';
		mc.fillRect(0, 0, w, h);
		mc.globalCompositeOperation = 'overlay';
		mc.globalAlpha = onDark ? 0.55 : 0.42;
		mc.fillStyle = onDark ? '#e6e3da' : '#262933';
		mc.fillRect(0, 0, w, h);
		mc.globalCompositeOperation = 'source-atop';
		const pat = mc.createPattern(getHatchTile(ink), 'repeat');
		if (pat) {
			const patScale = Math.max(0.65, minDim / 320);
			pat.setTransform(new DOMMatrix().scale(patScale, patScale));
			mc.fillStyle = pat;
			mc.globalAlpha = onDark ? 0.36 : 0.28;
			mc.fillRect(0, 0, w, h);
		}
		mc.globalCompositeOperation = 'destination-in';
		mc.globalAlpha = 1;
		mc.drawImage(src, 0, 0);
		mc.globalCompositeOperation = 'source-over';

		ctx.save();
		ctx.globalAlpha = onDark ? 0.46 : 0.58;
		ctx.drawImage(sil, outline, 0);
		ctx.drawImage(sil, -outline, 0);
		ctx.drawImage(sil, 0, outline);
		ctx.drawImage(sil, 0, -outline);
		ctx.globalAlpha = 1;
		ctx.drawImage(mono.canvas, 0, 0);
		ctx.restore();
		return;
	}

	if (skinId === 'riso') {
		const pink = drawTinted(scratch, 'risoA', src, '#ff48b0', w, h, darkGround);
		const blue = drawTinted(scratch, 'risoB', src, onDark || darkGround ? '#38bdf8' : '#0078bf', w, h, darkGround);
		const off = Math.max(1.5, minDim * 0.015);

		const comp = ensureBuf(scratch, 'risoComp', w, h);
		const cc = comp.ctx;
		cc.setTransform(1, 0, 0, 1, 0, 0);
		cc.globalCompositeOperation = 'source-over';
		cc.clearRect(0, 0, w, h);
		cc.globalAlpha = 0.9;
		cc.drawImage(pink, off, -off * 0.65);
		cc.globalCompositeOperation = onDark || darkGround ? 'screen' : 'multiply';
		cc.globalAlpha = 0.9;
		cc.drawImage(blue, -off * 0.7, off * 0.65);
		cc.globalCompositeOperation = 'destination-out';
		const gPat = cc.createPattern(getGrainTile(), 'repeat');
		if (gPat) {
			cc.fillStyle = gPat;
			cc.globalAlpha = 0.68;
			cc.fillRect(0, 0, w, h);
		}
		cc.globalCompositeOperation = 'source-over';
		cc.globalAlpha = 1;

		ctx.save();
		if (!clipMask) {
			ctx.fillStyle = darkGround ? '#100c1b' : onDark ? '#151924' : '#f4efe4';
			ctx.beginPath();
			ctx.arc(w / 2, h / 2, minDim * 0.46, 0, TAU);
			ctx.fill();
		}
		ctx.drawImage(comp.canvas, 0, 0);
		ctx.restore();
		return;
	}

	if (skinId === 'hologram') {
		const cyan = drawTinted(scratch, 'holoA', src, '#3ff4ff', w, h, darkGround);
		const violet = drawTinted(scratch, 'holoB', src, '#a855f7', w, h, darkGround);
		const flicker = 0.94 + 0.06 * Math.sin(seed * 0.8);

		if (clipMask) {
			const comp = ensureBuf(scratch, 'holoComp', w, h);
			const cc = comp.ctx;
			cc.setTransform(1, 0, 0, 1, 0, 0);
			cc.globalCompositeOperation = 'source-over';
			cc.globalAlpha = 1;
			cc.clearRect(0, 0, w, h);
			cc.globalAlpha = 0.42 * flicker;
			cc.drawImage(violet, -minDim * 0.012, 0);
			cc.globalCompositeOperation = 'lighter';
			cc.globalAlpha = 0.88 * flicker;
			cc.drawImage(cyan, minDim * 0.008, 0);
			cc.globalAlpha = 0.52 * flicker;
			cc.drawImage(src, 0, 0);
			cc.globalCompositeOperation = 'destination-out';
			const sPat = cc.createPattern(getScanlineTile(), 'repeat');
			if (sPat) {
				sPat.setTransform(new DOMMatrix().translate(0, (seed * 0.6) % 6));
				cc.fillStyle = sPat;
				cc.globalAlpha = 0.72;
				cc.fillRect(0, 0, w, h);
			}
			cc.globalCompositeOperation = 'source-over';
			cc.globalAlpha = 1;
			ctx.drawImage(comp.canvas, 0, 0);
			return;
		}

		ctx.save();
		const bg = ctx.createRadialGradient(w / 2, h * 0.54, minDim * 0.04, w / 2, h / 2, minDim * 0.48);
		bg.addColorStop(0, 'rgba(10, 143, 168, 0.28)');
		bg.addColorStop(1, 'rgba(3, 6, 12, 0.94)');
		ctx.fillStyle = bg;
		ctx.beginPath();
		ctx.arc(w / 2, h / 2, minDim * 0.46, 0, TAU);
		ctx.fill();

		ctx.beginPath();
		ctx.arc(w / 2, h / 2, minDim * 0.46, 0, TAU);
		ctx.clip();

		ctx.globalCompositeOperation = 'lighter';
		ctx.globalAlpha = 0.35 * flicker;
		ctx.drawImage(violet, -minDim * 0.011, 0);
		ctx.globalAlpha = 0.85 * flicker;
		ctx.drawImage(cyan, minDim * 0.007, 0);
		ctx.globalAlpha = 0.6 * flicker;
		ctx.drawImage(src, 0, 0);

		ctx.globalCompositeOperation = 'source-over';
		const sPat = ctx.createPattern(getScanlineTile(), 'repeat');
		if (sPat) {
			sPat.setTransform(new DOMMatrix().translate(0, (seed * 0.6) % 6));
			ctx.fillStyle = sPat;
			ctx.fillRect(0, 0, w, h);
		}
		ctx.restore();
		return;
	}

	if (skinId === 'pixel') {
		const res = 84;
		const sw = Math.max(24, Math.round((w / minDim) * res));
		const sh = Math.max(24, Math.round((h / minDim) * res));
		const pix = ensureBuf(scratch, 'pix', sw, sh);
		const pc = pix.ctx;
		pc.setTransform(1, 0, 0, 1, 0, 0);
		pc.clearRect(0, 0, sw, sh);
		pc.imageSmoothingEnabled = false;
		pc.drawImage(src, 0, 0, w, h, 0, 0, sw, sh);
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(pix.canvas, 0, 0, sw, sh, 0, 0, w, h);
		ctx.imageSmoothingEnabled = true;
		return;
	}

	if (skinId === 'crt') {
		const rCh = drawTinted(scratch, 'crtR', src, '#ff3b5c', w, h, true);
		const gCh = drawTinted(scratch, 'crtG', src, '#3bff8a', w, h, true);
		const bCh = drawTinted(scratch, 'crtB', src, '#3ba8ff', w, h, true);
		const shift = Math.max(1, minDim * 0.012);
		if (clipMask) {
			const comp = ensureBuf(scratch, 'crtComp', w, h);
			const cc = comp.ctx;
			cc.setTransform(1, 0, 0, 1, 0, 0);
			cc.globalCompositeOperation = 'source-over';
			cc.globalAlpha = 1;
			cc.clearRect(0, 0, w, h);
			cc.globalAlpha = 0.85;
			cc.drawImage(rCh, -shift, 0);
			cc.globalCompositeOperation = 'lighter';
			cc.drawImage(gCh, 0, 0);
			cc.drawImage(bCh, shift, 0);
			cc.globalAlpha = 0.42;
			cc.drawImage(src, 0, 0);
			cc.globalCompositeOperation = 'destination-out';
			const sPat = cc.createPattern(getScanlineTile(), 'repeat');
			if (sPat) {
				cc.fillStyle = sPat;
				cc.globalAlpha = 0.65;
				cc.fillRect(0, 0, w, h);
			}
			cc.globalCompositeOperation = 'source-over';
			cc.globalAlpha = 1;
			ctx.drawImage(comp.canvas, 0, 0);
			return;
		}
		ctx.save();
		const bg = ctx.createRadialGradient(w / 2, h / 2, minDim * 0.06, w / 2, h / 2, minDim * 0.47);
		bg.addColorStop(0, '#0e161d');
		bg.addColorStop(1, '#04070b');
		ctx.fillStyle = bg;
		ctx.beginPath();
		ctx.arc(w / 2, h / 2, minDim * 0.46, 0, TAU);
		ctx.fill();
		ctx.clip();

		ctx.globalCompositeOperation = 'lighter';
		ctx.globalAlpha = 0.85;
		ctx.drawImage(rCh, -shift, 0);
		ctx.drawImage(gCh, 0, 0);
		ctx.drawImage(bCh, shift, 0);
		ctx.globalAlpha = 0.35;
		ctx.drawImage(src, 0, 0);

		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
		const sPat = ctx.createPattern(getScanlineTile(), 'repeat');
		if (sPat) {
			ctx.fillStyle = sPat;
			ctx.fillRect(0, 0, w, h);
		}
		const vig = ctx.createRadialGradient(w / 2, h / 2, minDim * 0.28, w / 2, h / 2, minDim * 0.47);
		vig.addColorStop(0, 'rgba(0,0,0,0)');
		vig.addColorStop(1, 'rgba(0,0,0,0.52)');
		ctx.fillStyle = vig;
		ctx.fillRect(0, 0, w, h);
		ctx.restore();
		return;
	}

	if (skinId === 'chrome') {
		const mono = ensureBuf(scratch, 'chromeMono', w, h);
		const mc = mono.ctx;
		mc.setTransform(1, 0, 0, 1, 0, 0);
		mc.globalCompositeOperation = 'source-over';
		mc.globalAlpha = 1;
		mc.clearRect(0, 0, w, h);
		mc.drawImage(src, 0, 0);
		mc.globalCompositeOperation = 'saturation';
		mc.fillStyle = '#808080';
		mc.fillRect(0, 0, w, h);
		mc.globalCompositeOperation = 'overlay';
		const sheen = mc.createLinearGradient(0, 0, w, h);
		sheen.addColorStop(0, '#ffffff');
		sheen.addColorStop(0.45, '#7a879e');
		sheen.addColorStop(0.55, '#eef4ff');
		sheen.addColorStop(1, '#2f3848');
		mc.fillStyle = sheen;
		mc.fillRect(0, 0, w, h);
		mc.globalCompositeOperation = 'destination-in';
		mc.drawImage(src, 0, 0);
		mc.globalCompositeOperation = 'source-over';

		ctx.save();
		ctx.drawImage(mono.canvas, 0, 0);
		ctx.globalCompositeOperation = onDark ? 'lighter' : 'screen';
		ctx.globalAlpha = onDark ? 0.32 : 0.22;
		ctx.drawImage(mono.canvas, -minDim * 0.004, -minDim * 0.004);
		ctx.restore();
		return;
	}

	if (skinId === 'thermal') {
		const cool = drawTinted(scratch, 'thA', src, '#7c3aed', w, h, clipMask);
		const mid = drawTinted(scratch, 'thB', src, '#ff2d78', w, h, true);
		const hot = drawTinted(scratch, 'thC', src, '#ffd147', w, h, true);
		if (clipMask) {
			const comp = ensureBuf(scratch, 'thComp', w, h);
			const cc = comp.ctx;
			cc.setTransform(1, 0, 0, 1, 0, 0);
			cc.globalCompositeOperation = 'source-over';
			cc.globalAlpha = 0.85;
			cc.clearRect(0, 0, w, h);
			cc.drawImage(cool, 0, 0);
			cc.globalCompositeOperation = 'lighter';
			cc.globalAlpha = 0.82;
			cc.drawImage(mid, 0, 0);
			cc.globalAlpha = 0.62;
			cc.drawImage(hot, 0, 0);
			cc.globalCompositeOperation = 'destination-in';
			cc.globalAlpha = 1;
			cc.drawImage(src, 0, 0);
			cc.globalCompositeOperation = 'source-over';
			ctx.drawImage(comp.canvas, 0, 0);
			return;
		}
		ctx.save();
		const bg = ctx.createRadialGradient(w / 2, h / 2, minDim * 0.05, w / 2, h / 2, minDim * 0.47);
		bg.addColorStop(0, '#1e0b3a');
		bg.addColorStop(1, '#080416');
		ctx.fillStyle = bg;
		ctx.beginPath();
		ctx.arc(w / 2, h / 2, minDim * 0.46, 0, TAU);
		ctx.fill();
		ctx.clip();

		ctx.globalAlpha = 0.72;
		ctx.drawImage(cool, 0, 0);
		ctx.globalCompositeOperation = 'lighter';
		ctx.globalAlpha = 0.85;
		ctx.drawImage(mid, 0, 0);
		ctx.globalAlpha = 0.65;
		ctx.drawImage(hot, 0, 0);
		ctx.restore();
	}
};

export const disposeSkinScratch = (scratch) => {
	if (!scratch) return;
	for (const k of Object.keys(scratch)) {
		const entry = scratch[k];
		if (entry && entry.canvas) {
			entry.canvas.width = 0;
			entry.canvas.height = 0;
		}
		delete scratch[k];
	}
};
