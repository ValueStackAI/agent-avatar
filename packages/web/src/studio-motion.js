import { createLiveCues } from './live-cues.js';
const pi = Math.PI,
	{ cos, sin, hypot, atan2, min, max, abs, pow } = Math,
	cl = (x) => min(1, max(0, x)),
	lerp = (a, b, u) => a + (b - a) * u,
	smooth = (u) => cl(u) ** 2 * (3 - 2 * cl(u)),
	ramp = (t, a, b) => smooth((t - a) / (b - a));
const key = (t, ...v) => {
	for (let i = 2; i < v.length; i += 2)
		if (t < v[i]) return lerp(v[i - 1], v[i + 1], ramp(t, v[i - 2], v[i]));
	return v.at(-1);
};
const rot = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
const tau = 2 * pi;

export const durations = Object.freeze({
	think: 4.9,
	search: 4.6,
	reading: 4.2,
	nudge: 3,
	waiting: 4.35,
	sleep: 5.3,
	happy: 3.8,
	surprised: 2.8,
	error: 3.56,
	confused: 4,
	tools: 3.9,
	done: 3.7,
	idle: 4,
});
export const hero = Object.freeze({
	reading: 1.88,
	nudge: 1.05,
	waiting: 1.1,
	sleep: 3.6,
	happy: 1.48,
	surprised: 0.35,
	error: 1,
	confused: 0.92,
	think: 1.81,
	search: 1.22,
	tools: 1.1,
	done: 0.62,
	idle: 0,
});

const drawingTools = (g) => {
	const stops = (grad, colors) => {
		colors.forEach((col, i) => grad.addColorStop(i / (colors.length - 1), col));
		return grad;
	};
	const lin = (x, y, u, v, ...colors) => stops(g.createLinearGradient(x, y, u, v), colors),
		rad = (x, y, r, ...colors) => stops(g.createRadialGradient(x, y, 0, x, y, r), colors);
	const save = (x = 0, y = 0, a = 0) => {
		g.save();
		g.translate(x, y);
		g.rotate(a);
	};
	const end = () => {
		g.restore();
	};
	const draw = (path, color, stroke, w = 1) => {
		if (color) {
			g.fillStyle = color;
			g.fill(path);
		}
		if (stroke) {
			g.strokeStyle = stroke;
			g.lineWidth = w;
			g.stroke(path);
		}
	};
	const oval = (x, y, r, h, color, stroke, w) => {
		const path = new Path2D();
		path.ellipse(x, y, r, h, 0, 0, 2 * pi);
		draw(path, color, stroke, w);
	};
	const dot = (x, y, r, color, stroke, w) => {
		oval(x, y, r, r, color, stroke, w);
	};
	const box = (x, y, w, h, r, color, stroke, width) => {
		const path = new Path2D();
		path.roundRect(x, y, w, h, r);
		draw(path, color, stroke, width);
	};
	const line = (s, col, w) => {
		draw(new Path2D(s), null, col, w);
	};
	const shape = (s, col, outline, w) => {
		draw(new Path2D(s), col, outline, w);
	};

	const rain = (a, ...cols) => stops(g.createConicGradient(a, 0, 0), cols);
	const scale = (x, y = x) => g.scale(x, y);
	return { save, end, draw, oval, dot, box, lin, rad, rain, line, shape, scale };
};

const pose = (t, action, tool, follow) => {
	const k = (...v) => key(t, ...v),
		q = (l, h) => ramp(t, l, h),
		b = sin((2 * pi * t) / durations[action] + 1.3),
		vx = 224,
		vy = 203;
	let p = {
		lean: 0.018 * b,
		x: 0,
		y: 4 * b,
		jump: 0,
		kick: 0,
		tablet: 0.034 * b,
		eyeX: 3 * b,
		eyeY: 1,
		spin: 0.04 * b,
		hx: 443,
		hy: 381 + b * 5,
		hand: -0.2 + 0.06 * b,
		thought: 0,
		idea: 0,
		lens: 0,
		lx: 452,
		ly: 214,
		angle: 0.75,
		work: 0,
		turn: 0,
		press: 0,
		joy: 0,
		thumb: 0,
		burst: 0,
		fist: 0,
		point: 0,
		blink: 0,
		read: 0,
		watch: 0,
		knock: 0,
		sleep: 0,
		fail: 0,
		question: 0,
		heart: 0,
		shock: 0,
		display: 0,
		slide: 0,
		step: 0,
	};
	if (action === 'think') {
		const focus = k(0, 0, 0.26, 1, 0.58, 1, 0.95, 0, 3.65, 0, 4.15, 0.82, 4.55, 0),
			lift = k(0, 0, 0.23, 0, 0.64, 1, 3.8, 1, 4.36, 0),
			look = k(0, 0, 0.58, 0, 1, 1, 1.18, 0.89, 2.8, 0.89, 3.14, 1.17, 3.48, 0.95, 3.8, 0.9, 4.22, 0),
			tap = k(0, 0, 1.27, 0, 1.46, 1, 1.66, 0, 2.05, 0, 2.22, 1, 2.43, 0),
			aha = k(0, 0, 2.83, 0, 2.99, -0.36, 3.22, 1, 3.5, 0.78, 3.74, 0.84, 4.13, 0);
		p.thought = q(0.53, 1.04) * (1 - q(3.77, 4.15));
		p.idea = q(2.92, 3.22) * (1 - q(3.72, 3.94));
		p.lean += -0.115 * focus - 0.11 * look + 0.067 * aha;
		p.x = 13 * look - 8 * focus;
		p.y += 11 * focus - 7 * look - 24 * aha + 4 * tap;
		p.tablet = -0.23 * focus + 0.32 * look;
		p.eyeX = -14 * focus + 13 * look;
		p.eyeY = 13 * focus - 15 * look + 4 * tap;
		p.spin = 0;
		p.hx = lerp(p.hx, vx + 48 + 10 * tap, lift) + 98 * aha + 15 * sin(lift * pi);
		p.hy = lerp(p.hy, vy + 113 + 10 * tap, lift) - 76 * aha + 33 * sin(lift * pi);
		p.hand = lerp(p.hand, -0.53, lift) + 0.67 * aha;
		p.fist = lift;
		p.point = cl(aha * 1.2);
		p.blink = k(0, 0, 0.54, 0, 0.6, 1, 0.7, 0, 2.87, 0, 2.97, 1, 3.11, 0);
	} else if (action === 'search') {
		const raise = k(0, 0, 0.15, 0.06, 0.55, 1, 3.96, 1, 4.44, 0),
			sweep = (v) =>
				key(v, 0, 0, 0.52, 0, 1.08, -1, 1.48, -1, 2.45, 1, 2.86, 1, 3.24, 0.26, 3.73, 0.26, 4.13, 0),
			turn = sweep(t),
			scan = sweep(t + 0.17),
			dip = k(
				0,
				0,
				0.63,
				0,
				1.1,
				0.15,
				1.54,
				0.24,
				1.98,
				0.97,
				2.6,
				0.38,
				2.94,
				0.45,
				3.37,
				1,
				3.66,
				1,
				4.12,
				0,
			);
		p.lens = q(0.03, 0.31) * (1 - q(4.22, 4.56));
		p.lean += 0.205 * turn - 0.068 * dip;
		p.x = turn * 25;
		p.y += dip * 37 - raise * 8;
		p.eyeX = scan * 16;
		p.eyeY = 12 * dip - 3 * raise;
		p.tablet = 0.41 * raise - 0.12 * turn;
		p.lx = lerp(443, vx + scan * 35, raise);
		p.ly = lerp(195, vy + dip * 23 - 5, raise) - 46 * sin(pi * raise);
		p.angle = lerp(0.07, 0.87 - 0.25 * scan, raise);
		p.hx = p.lx + 186 * sin(p.angle);
		p.hy = p.ly + 186 * cos(p.angle);
		p.hand = -p.angle + 0.16;
		p.fist = p.lens;
		p.press = k(0, 0, 3.01, 0, 3.26, 1, 3.73, 1, 3.96, 0);
	} else if (action === 'tools' && tool === 'wrench') {
		const show = q(0.08, 0.5) * (1 - q(3.37, 3.86)),
			engage = q(0.32, 0.65) * (1 - q(3.23, 3.62)),
			swing = k(
				0,
				0,
				0.71,
				0,
				1.07,
				1,
				1.23,
				1,
				1.53,
				0,
				1.75,
				0,
				2.07,
				1,
				2.22,
				1,
				2.49,
				0,
				2.63,
				0,
				2.94,
				1,
				3.24,
				1,
				3.56,
				0,
			),
			hit = k(0, 0, 0.97, 0, 1.09, 1, 1.32, 0, 1.98, 0, 2.11, 1, 2.34, 0, 2.87, 0, 2.97, 1, 3.21, 0);
		p.work = show;
		p.turn = -0.78 + 1.5 * swing;
		p.press = hit;
		p.lean += 0.11 * engage - 0.17 * swing + 0.04 * hit;
		p.y += 15 * swing - 9 * engage + 7 * hit;
		p.x = 12 * engage - 17 * swing;
		p.tablet = 0.38 * engage;
		p.eyeX = 16 * engage;
		p.eyeY = 10 * engage + 6 * swing;
		const [localX, localY] = rot(430 - 256 - p.x, 265 - 450 - p.y, -p.lean);
		p.lx = lerp(460, 256 + localX, engage);
		p.ly = lerp(221, 450 + localY, engage) - 24 * sin(engage * pi);
		p.angle = lerp(0.12, p.turn + p.lean, engage);
		p.hx = p.lx + 144 * sin(p.angle);
		p.hy = p.ly + 144 * cos(p.angle);
		p.hand = -p.angle * 0.76;
		p.fist = show;
	} else if (action === 'tools') {
		const e = q(0.06, 0.47) * (1 - q(3.46, 3.89)),
			u = (t - 0.46) / 0.98,
			j = min(2, max(0, Math.floor(u))),
			f = cl(u - j),
			hit = key(f, 0, 0, 0.13, 1, 0.33, 0, 0.8, 0),
			grab = smooth((f - 0.12) / 0.59);
		let x, y;
		if (tool === 'cards') {
			x = 472 - 98 * grab + 98 * ramp(f, 0.75, 1);
			y = 267 - 49 * sin(pi * grab) + 10 * hit;
		}
		if (tool === 'steps') {
			x = 381 + 73 * grab - 73 * ramp(f, 0.77, 1);
			y = 203 + 61 * (j + ramp(f, 0.8, 1) * (j < 2 ? 1 : 0)) + 7 * hit;
		}
		if (tool === 'window') {
			x = 404 + 176 * (j === 1 ? 1 - grab : grab);
			y = 216 + j * 54 + 54 * ramp(f, 0.74, 1) * (j < 2 ? 1 : 0);
		}
		if (tool === 'tray') {
			x = 353 + 83 * (j + ramp(f, 0.74, 1) * (j < 2 ? 1 : 0));
			y = 314 - 136 * sin(pi * grab);
		}
		p.display = e;
		p.slide = grab;
		p.step = j;
		p.lean += e * (0.032 + (x - 413) * 0.00049);
		p.x = e * (x - 385) * 0.064;
		p.y += e * (y - 220) * 0.14 + hit * 6;
		p.tablet = 0.27 * e;
		p.eyeX = e * (x - 320) * 0.13;
		p.eyeY = e * (y - 176) * 0.14;
		if (tool === 'steps') x += 32;
		const [xx, yy] = rot(x - 256 - p.x, y - 450 - p.y, -p.lean);
		p.hand = (-0.32 - p.lean) * e;
		const [fx, fy] = rot(-9, -21, p.hand),
			[ex, ey] = rot(0, -75, 0.39 + p.hand);
		p.hx = lerp(443, 256 + xx - fx - ex, e);
		p.hy = lerp(381, 450 + yy - fy - ey, e);
		p.fist = e;
		p.point = e;
	} else if (action === 'reading') {
		const e = q(0.06, 0.64) * (1 - q(3.6, 4.15)),
			row = (t - 0.6) / 0.86,
			s = k(
				0,
				0,
				0.55,
				0,
				0.87,
				1,
				1.13,
				1,
				1.36,
				0,
				1.71,
				1,
				1.98,
				1,
				2.22,
				0,
				2.61,
				1,
				2.87,
				1,
				3.1,
				0,
				3.46,
				0.8,
				3.78,
				0,
			),
			page = k(0, 0, 2.72, 0, 3.02, 1, 3.5, 0);
		p.read = e;
		p.lean -= 0.115 * e;
		p.x -= 9 * e;
		p.y += 16 * e + 4 * s;
		p.eyeX = e * (-17 + s * 16);
		p.eyeY = e * (7 + 10 * cl(row / 3));
		p.tablet = -0.12 * e;
		p.hx = lerp(443, 293 + 27 * s, e);
		p.hy = lerp(381, 354 - 72 * page + 16 * cl(row), e);
		p.fist = e;
		p.hand = -1.56 * e;
		p.point = e;
		p.blink = k(0, 0, 2.81, 0, 2.88, 1, 3, 0);
	} else if (action === 'waiting') {
		const e = q(0.15, 0.65) * (1 - q(3.6, 4.2)),
			watch = k(0, 0, 0.35, 0, 0.72, 1, 1.6, 1, 1.93, 0, 2.71, 0, 2.99, 1, 3.43, 1, 3.81, 0);
		p.watch = e;
		p.hx = lerp(443, 318, e);
		p.hy = lerp(381, 327 + 32 * (1 - watch), e);
		p.fist = e;
		p.hand = -1.18 * e;
		p.lean += 0.093 * watch - 0.052 * (1 - watch);
		p.eyeY = 16 * watch - 4;
		p.eyeX = 11 * watch - 6 * (1 - watch);
		p.tablet = 0.36 * e;
		p.y += watch * 14;
		p.kick = 0.127 * pow(max(0, sin(t * pi * 4)), 2) * e;
		p.blink = k(0, 0, 1.85, 0, 1.93, 1, 2.01, 0);
	} else if (action === 'nudge') {
		const e = q(0.03, 0.44) * (1 - q(2.1, 2.7)),
			knock = k(0, 0, 0.4, 0, 0.53, 1, 0.8, 0, 0.89, 0, 1.03, 1, 1.32, 0, 1.58, 0, 1.72, 1, 2, 0);
		p.knock = knock;
		p.fist = e;
		p.hx += e * 11 - 63 * knock;
		p.hy -= 128 * e - 26 * knock;
		p.lean += 0.082 * e + 0.094 * knock;
		p.y += 8 * knock;
		p.eyeX = 9 * e;
		p.eyeY = -6 * e;
		p.hand = -0.33 * e;
		p.tablet = 0.18 * e;
	} else if (action === 'sleep') {
		const e = q(0, 1.14) * (1 - q(4.63, 5.26)),
			drop = k(0, 0, 0.43, 0.6, 0.66, 0.27, 1.19, 1, 3.35, 0.84, 3.64, 1, 4.6, 0.95, 5.18, 0);
		p.sleep = e;
		p.blink = e;
		p.lean += 0.178 * drop;
		p.y += 43 * drop + 6 * sin(t * 3.1) * e;
		p.tablet = -0.39 * e;
		p.hx -= 44 * e;
		p.hy += 94 * e;
		p.hand = 0.66 * e;
		p.eyeY += drop * 16;
		p.fist = 0.52 * e;
	} else if (action === 'error') {
		const j = k(0, 0, 0.18, 1, 0.48, 0),
			e = q(0.23, 0.71) * (1 - q(2.62, 3.34));
		p.fail = q(0.04, 0.21) * (1 - q(2.53, 3.13));
		p.x += j * 21 + sin(t * 26) * 12 * j;
		p.lean += 0.13 * j - 0.18 * e;
		p.y += 42 * e - 19 * j;
		p.hx = lerp(443, vx + 34, e);
		p.hy = lerp(382, vy + 9, e);
		p.hand = -2.37 * e;
		p.tablet = 0.43 * e;
		p.eyeY = 13 * e;
	} else if (action === 'confused') {
		const e = q(0.13, 0.63) * (1 - q(3.24, 3.91)),
			tilt = k(0, 0, 0.57, -1, 1.38, -1, 1.88, 1, 2.38, 1, 2.71, 0.6, 3.2, 0.88, 3.86, 0),
			scratch = sin(t * 13) * e;
		p.lean += 0.226 * tilt;
		p.eyeX = 14 * tilt;
		p.eyeY = -12 * e;
		p.question = e;
		p.hx = lerp(443, 388 + scratch * 9, e);
		p.hy = lerp(381, 253 + 15 * scratch, e);
		p.hand = e * (-1 + 0.16 * scratch);
		p.point = e;
		p.fist = e;
		p.tablet = -0.26 * tilt;
	} else if (action === 'happy') {
		const e = q(0, 0.45) * (1 - q(3.08, 3.74)),
			dance = sin(t * 5.1) * e;
		p.lean += dance * 0.17;
		p.x += dance * 24;
		p.y += e * 14 * cos(t * 10.2);
		p.joy = e;
		p.heart = e;
		p.hx += 23 * e;
		p.hy -= 89 * e + dance * 43;
		p.hand = -0.67 * e;
		p.tablet = 0.25 * dance;
		p.kick = 0.29 * max(0, dance);
		p.jump = -15 * abs(dance);
	} else if (action === 'surprised') {
		const e = k(0, 0, 0.08, -0.22, 0.3, 1, 0.68, 0.68, 0.95, 0.22, 1.18, 0.96, 1.68, 0.81, 2.29, 0),
			u = cl((t - 0.08) / 0.58),
			h = 4 * u * (1 - u);
		p.shock = cl(e * 1.5);
		p.jump = -78 * h;
		p.kick = 0.53 * h;
		p.y -= 14 * e;
		p.lean += 0.17 * e - 0.13 * h;
		p.hx += 32 * e;
		p.hy -= 146 * e;
		p.hand = -1.69 * e;
		p.tablet = -0.47 * e;
		p.eyeX = -17 * e;
		p.blink = k(0, 0, 0.72, 0, 0.87, 1, 0.98, 0);
	} else if (action === 'done') {
		const crouch = k(0, 0, 0.24, 1, 0.365, 0, 0.87, 0, 1.01, 0.84, 1.28, 0),
			u = cl((t - 0.29) / 0.66),
			air = u * 4 * (1 - u),
			pump = k(
				0,
				0,
				0.22,
				-0.15,
				0.52,
				1,
				0.72,
				0.98,
				1.04,
				0.37,
				1.34,
				0.72,
				1.65,
				0.61,
				2.56,
				0.63,
				3.14,
				0,
			),
			yes = k(0, 0, 1, 0, 1.33, 1, 2.57, 1, 3, 0),
			nod = k(0, 0, 1.65, 0, 1.82, 1, 2.05, 0, 2.2, 0, 2.36, 0.7, 2.54, 0);
		p.jump = -112 * air;
		p.kick = air;
		p.lean += 0.095 * crouch - 0.15 * air - 0.06 * yes + 0.07 * nod;
		p.y += 43 * crouch + 14 * nod;
		p.x = -18 * air;
		p.eyeY = 9 * crouch - 9 * air + 6 * nod;
		p.spin = 0;
		p.tablet = 0.45 * air + 0.14 * yes - 0.17 * crouch;
		p.joy = q(0.34, 0.46) * (1 - q(2.52, 2.91));
		p.fist = q(0.04, 0.26) * (1 - q(2.83, 3.14));
		p.burst = q(0.34, 0.97);
		p.thumb = yes;
		p.hx += 17 * pump - 25 * yes;
		p.hy -= 268 * pump - 50 * yes;
		p.hand = lerp(p.hand, 0.33, pump) - 0.25 * yes;
	}
	if (follow && action === 'idle') {
		p.eyeX = follow.x * 14;
		p.eyeY = follow.y * 13;
	}
	return p;
};

const actor = (g, { images: im, visorCanvas, faceMode = 'original', eyes = 'pill' }) => {
	const canvas = g.canvas,
		vx = 224,
		vy = 203,
		ground = 722,
		hip = 474,
		ax = 353,
		ay = 354;
	let small = false;
	const shade = '#005172',
		mid = '#00bedc',
		light = '#93ffff',
		pale = '#efffff',
		black = '#161520';
	const { save, end, draw, oval, dot, box, lin, rad, line, shape } = drawingTools(g);
	const shine = (x, y, r) => {
		dot(x, y, r, rad(x, y, r, '#ffffffe0', light + '64', mid + '00'));
	};
	const hex = (x, y, r, col, edge, w) => {
		const a = new Path2D();
		for (let i = 0; i < 6; i++) a.lineTo(x + cos((i * pi) / 3) * r, y + sin((i * pi) / 3) * r);
		a.closePath();
		draw(a, col, edge, w);
	};
	const star = (x, y, r, a, col) => {
		save(x, y, a);
		g.scale(r / 20, r / 20);
		shape('M0 -24 Q3 -3 19 0 Q3 3 0 24 Q-3 3 -19 0 Q-3 -3 0 -24', col);
		end();
	};
	const fadeLayer = (side) => {
		const layer = canvas.ownerDocument?.createElement('canvas') ?? new OffscreenCanvas(512, 768);
		layer.width = 512;
		layer.height = 768;
		const d = layer.getContext('2d');
		if (!side) {
			d.clip(
				new Path2D('M0 0H512V480L342 480Q293 490 281 459L259 460Q242 482 219 470L180 467Q167 491 125 486H0Z'),
			);
		} else {
			d.clip(new Path2D(side === 1 ? 'M241 503H512V768H255Z' : 'M0 503H241L255 768H0Z'));
		}
		d.drawImage(im.body, 0, 0, 512, 768);
		if (side) {
			d.globalCompositeOperation = 'destination-in';
			const v = d.createLinearGradient(0, 559, 0, 580);
			v.addColorStop(0, 'transparent');
			v.addColorStop(1, 'black');
			d.fillStyle = v;
			d.fillRect(0, 0, 512, 768);
		} else {
			d.globalCompositeOperation = 'destination-out';
			const v = d.createLinearGradient(0, 421, 0, 451);
			v.addColorStop(0, 'transparent');
			v.addColorStop(1, 'black');
			d.fillStyle = v;
			d.fill(new Path2D('M143 483Q176 487 182 419H271Q280 481 335 478V499H143Z'));
		}
		return layer;
	};
	const body = fadeLayer(0),
		legs = [fadeLayer(-1), fadeLayer(1)];
	const leg = (p, side) => {
		const right = side === 1,
			thigh = right ? 292 : 189,
			r = 45;
		const [dx, dy] = rot(thigh - 256, hip - 450, p.lean),
			X = 256 + p.x + dx,
			Y = 450 + p.y + dy;
		const a = p.kick * (right ? -0.28 : 0.53),
			up = p.kick * (right ? 9 : 43);
		save(thigh, hip - up, a);
		g.translate(-thigh, -hip);
		const [xx, yy] = rot(X - thigh, Y - hip + up, -a),
			x = thigh + xx,
			y = hip + yy;
		const [l1, l2, r1, r2] = right ? [261, 267, 345, 369] : [141, 119, 227, 231];
		const L = x - r,
			R = x + r,
			m = (l2 + r2) / 2;
		const path = new Path2D();
		path.moveTo(L, y - 31);
		path.bezierCurveTo(L, y + 10, l1, 542, l2, 580);
		path.lineTo(r2, 580);
		path.bezierCurveTo(r1, 542, R, y + 10, R, y - 31);
		path.closePath();
		const skin = lin(
			m - 54,
			549,
			m + 52,
			549 - (m - x) * 0.62,
			'#151518',
			'#262528',
			'#3c3b3e',
			'#2a292c',
			'#141416',
		);
		draw(path, skin);
		g.save();
		g.clip(path);
		oval(x, y - 10, 85, 77, rad(x, y - 10, 76, '#060609e8', '#06060900'));
		end();
		g.drawImage(legs[right ? 1 : 0], 0, 0);
		end();
	};
	const hips = (p) => {
		save(256 + p.x, 450 + p.y, p.lean);
		g.translate(-256, -450);
		const x = 239;
		oval(x, hip - 34, 87, 38, rad(x, hip - 50, 61, '#27262a', '#171619', '#0c0c0f'));
		end();
	};
	const visor = (p) => {
		save(vx, vy);
		const r = 59;
		g.beginPath();
		g.arc(0, 0, r, 0, 2 * pi);
		g.clip();
		dot(0, 0, r, rad(0, 0, 60, '#083440', '#10101a', '#060709'));
		if (visorCanvas) {
			const halfSize = r * 1.54;
			g.drawImage(visorCanvas, -halfSize, -halfSize, 2 * halfSize, 2 * halfSize);
			oval(-11, -40, 28, 6, '#ffffff17');
			end();
			return;
		}
		save(p.eyeX, p.eyeY);
		g.scale(1, 1 - 0.89 * p.blink);
		g.globalAlpha = 1 - p.joy;
		if (faceMode === 'eyes') {
			if (eyes !== 'none') {
				g.shadowBlur = (9 * canvas.width) / 880;
				g.shadowColor = mid;
				for (const x of [-18, 18]) {
					if (eyes === 'round') dot(x, 0, 10, light);
					else box(x - 7, -16, 14, 32, 7, light);
				}
			}
		} else {
			g.rotate(p.spin);
			g.beginPath();
			g.arc(0, 0, 51, 0, 2 * pi);
			g.clip();
			g.scale(0.87, 0.87);
			g.drawImage(im.body, -vx, -vy, 512, 768);
		}
		end();
		if (p.joy > 0.001 && (faceMode !== 'eyes' || eyes !== 'none')) {
			save(0, p.eyeY);
			g.globalAlpha = p.joy;
			g.shadowBlur = (15 * canvas.width) / 880;
			g.shadowColor = mid;
			line('M-43 3Q-30 -33 -14 1M13 1Q28 -33 43 3', light, 10);
			line('M-12 22 Q0 34 12 22', light, 6);
			end();
		}
		if (p.work > 0.01) {
			save();
			g.globalAlpha = p.work * 0.44;
			dot(0, 0, 56, rad(28, 25, 77, light, mid + '00'));
			end();
		}
		if (faceMode !== 'eyes' || eyes !== 'none') displayFace(p);
		oval(-11, -40, 28, 6, '#ffffff17');
		end();
	};
	const forearm = (x, y, x2, y2, r) => {
		const l = hypot(x2 - x, y2 - y);
		save(x, y, atan2(y2 - y, x2 - x));
		const shell = lin(0, -r, 0, r, '#d5d3db', '#fcfcff', '#f8f7fa', '#dfdfe5', '#b9b9c2');
		box(-r, -r, l + r * 1.93, 2 * r, r, shell, '#62657740', 1.5);
		end();
	};
	const arm = (p) => {
		const x = p.hx,
			y = p.hy;
		const d = hypot(x - ax, y - ay),
			bend = min(80, Math.sqrt(max(0, 113 ** 2 - (d / 2) ** 2)) * 0.8);
		const out = ramp(ay - y, -36, 69);
		const ex = (ax + x) / 2 + lerp(0.42, 1, out) * bend,
			ey = (ay + y) / 2 + lerp(0.95, 0.2, out) * bend;
		oval(ax, ay, 32, 42, lin(ax - 32, ay, ax + 30, ay, black, '#38373c', '#89898f'));
		forearm(ax, ay, ex, ey, 34);
		forearm(ex, ey, x, y, 37);
		save(x, y, atan2(y - ey, x - ex));
		oval(-18, 0, 27, 39, lin(0, -39, 0, 39, '#dddce3', '#fff', '#cbcad5'), '#bdbcc9', 1.2);
		oval(-12, 0, 24, 34, black);
		end();
	};
	const glove = (x, y, a, w, h) => {
		save(x, y, a);
		g.scale(w / 42, h / 42);
		dot(0, 0, 42, rad(-13, -20, 63, '#53535a', '#303036', '#19191d', '#08090e'), '#111116', 1.6);
		end();
	};
	const palm = (p) => {
		save(p.hx, p.hy, p.hand);
		g.scale(1 + 0.52 * p.knock, 1 + 0.52 * p.knock);
		glove(0, 2, 0, 44, 43);
		end();
	};
	const hand = (p) => {
		save(p.hx, p.hy, p.hand);
		g.scale(1 + 0.52 * p.knock, 1 + 0.52 * p.knock);
		const thumb = cl(p.thumb),
			f = p.fist,
			grip = max(p.lens, p.work);
		const thumbX = lerp(-24, -19, thumb) + 14 * p.point,
			thumbY = lerp(-19, -50, thumb) + 9 * p.point;
		if (p.point > 0.01) {
			save(-9, -21, 0.39 * p.point);
			const h = 27 + 57 * p.point;
			box(-12, -h, 24, h + 7, 12, lin(-12, 0, 12, 0, '#15151b', '#48484f', '#17171b'), '#131316', 1.4);
			dot(0, 9 - h, 9, rad(-3, 9 - h, 9, '#ffffff3b', '#ffffff00'));
			end();
		}
		for (let i = 3; i >= 0; i--) {
			const gap = (1 - f) * (14 - i * 3),
				x = lerp(28 - i * 13, 13 - i * 1.6, f) + gap + grip * 2,
				y = lerp(8 + 11 * i, -24 + i * 18, f);
			save(x, y, lerp(0.82 + i * 0.04, -0.22 + i * 0.044, f));
			const w = lerp(24, 24 - i * 1.1, f),
				h = lerp(12, 11.8, f);
			box(-w, -h, w * 2, h * 2, h, lin(0, -h, 0, h, '#47474e', '#34343c', '#0d0d13'), '#101016', 1.3);
			oval(-w + 10, -2, 11, h * 0.75, rad(-w + 10, -5, 11, '#ffffff2e', '#ffffff00'));
			end();
		}
		save(thumbX, thumbY, lerp(lerp(0.65, -0.79, f), 0.1, thumb));
		box(
			-14,
			-25 - 8 * thumb,
			28,
			54 + thumb * 16,
			14,
			lin(-14, 0, 14, 0, '#12121a', '#47474d', '#19191f'),
			'#14141a',
			1.4,
		);
		dot(0, -11 - 7 * thumb, 13, rad(-3, -16 - 7 * thumb, 14, '#ffffff25', '#ffffff00'));
		end();
		end();
	};
	const lens = (p) => {
		save(p.lx, p.ly, -p.angle);
		g.globalAlpha = p.lens;
		const r = 93 + 9 * p.press;
		box(-16, r - 10, 32, 162, 14, lin(-17, 0, 17, 0, '#060814', '#575965', '#111320', '#050610'), black, 3);
		for (const y of [r + 13, 232]) box(-17, y, 34, 10, 4, lin(-17, 0, 17, 0, shade, light, mid, shade));
		save();
		g.rotate(p.angle);
		g.beginPath();
		g.arc(0, 0, r - 8, 0, 2 * pi);
		g.clip();
		dot(0, 0, r, lin(-60, -90, 70, 90, '#efffffab', mid + '27', light + '55'));
		save();
		g.scale(1.31 + p.press * 0.23, 1.31 + p.press * 0.23);
		g.translate(-p.lx, -p.ly);
		g.drawImage(body, 0, 0);
		visor(p);
		end();
		dot(0, 0, r, lin(-61, -85, 55, 79, '#ffffff90', mid + '16', '#8be8ff2b'));
		end();
		dot(0, 0, r, null, '#20202a', small ? 35 : 22);
		dot(0, 0, r, null, lin(-93, -80, 35, 95, '#f8fdff', '#6a7182', '#333244', '#dedfeb', '#363c4b'), 15);
		dot(0, 0, r - 6, null, mid, small ? 12 : 5);
		line('M-69 -14Q-59 -56 -19 -66', '#fff9', 10);
		line('M22 69Q48 62 62 43', '#fff9', 5);
		shine(-65, -57, 24);
		end();
	};
	const bench = (p, t) => {
		save(p.lx, p.ly, -p.lean);
		g.globalAlpha = p.work;
		const s = 0.76 + 0.24 * p.work;
		g.scale(s, s);
		if (small) {
			dot(0, 0, 104, shade, light, 8);
			save(0, 0, -1.5 * (ramp(t, 0.71, 1.07) + ramp(t, 1.75, 2.07) + ramp(t, 2.63, 2.94)));
			hex(0, 0, 39, mid, light, 5);
			box(-20, -7, 40, 14, 5, pale);
			end();
			end();
			return;
		}
		hex(0, 0, 102, lin(-55, -84, 54, 81, shade + 'e9', '#182532f5', shade + 'eb'), light, 5);
		hex(0, 0, 92, null, mid, 2);
		for (let i = 0; i < 6; i++) {
			save(0, 0, (i * pi) / 3);
			line('M-17 -73H17', i < 3 ? light : mid, 5);
			end();
		}
		const count = ramp(t, 0.71, 1.07) + ramp(t, 1.75, 2.07) + ramp(t, 2.63, 2.94);
		save(0, 0, -1.5 * count);
		hex(0, 0, 43, lin(-30, -32, 35, 27, '#a3a9b9', '#fafcff', '#747b8a'), black, 4);
		hex(0, 0, 29, '#272739', '#626574', 4);
		box(-18, -5, 36, 10, 4, light);
		end();
		end();
	};
	const wrench = (p) => {
		save(p.lx, p.ly, -p.angle);
		g.globalAlpha = p.work;
		if (small) {
			g.scale(1.4, 1.15);
		}
		const metal = small
			? '#fff'
			: lin(-60, -10, 55, 10, '#686f81', '#f4f9ff', '#b3bece', '#f7fbff', '#74798b');
		shape(
			'M-14 183L-18 66Q-19 57 -32 49Q-77 17 -49 -35L-38 -42L-37 11L0 31L37 11L38 -42L49 -35Q77 17 32 49Q19 57 18 66L15 183Q0 206 -14 183Z',
			metal,
			small ? black : '#343749',
			small ? 9 : 5,
		);
		line('M-46 -23Q-57 23 -25 39L-13 45', '#fff', 5);
		if (!small) {
			box(-9, 61, 18, 88, 7, shade);
			box(-4, 65, 8, 58, 4, light);
		}
		dot(0, 177, 7, '#262637');
		end();
		if (p.press > 0) {
			save(p.lx, p.ly);
			g.globalAlpha = p.press * p.work;
			for (let i = 0; i < 5; i++) {
				save(0, 0, -1.45 + i * 0.7);
				line('M0 -108L0 -133', '#fff', 9);
				line('M0 -109L0 -132', mid, 5);
				end();
			}
			end();
		}
	};
	const thought = (p, t) => {
		const u = p.thought;

		const [cx, cy] = rot(317 - 256, 76 - 450, p.lean),
			x = 256 + cx,
			y = 450 + cy;
		const X = 444 - p.x * 0.45,
			Y = -6 - p.y * 0.56 + 5 * sin(t * 3.4);
		save(256, 450, -p.lean);
		g.translate(-256, -450);
		const dotWave = (i) => pow(max(0, sin(6.1 * t - i * 1.1)), 3);
		for (let i = 0; i < 2; i++) {
			const a = cl(u * 3 - i * 0.58),
				d = 14 + i * 23,
				r = ((small ? 14 : 10) + i * 6 + dotWave(i) * 2) * a;
			if (r > 0.1) {
				const px = x + 12 + i * 22,
					py = y - d;
				dot(px, py, r + 2, '#ffffff', shade, 2);
				dot(px, py, r, rad(px - r * 0.35, py - r * 0.55, r * 1.5, pale, mid, shade));
			}
		}
		const open = cl((u - 0.3) / 0.7);
		if (open > 0) {
			save(X, Y);
			g.globalAlpha = open;
			let s = 0.77 + 0.23 * open + 0.06 * sin(open * pi) + p.idea * 0.04;
			g.scale(s * (small ? 1.12 : 1), s * (small ? 1.1 : 1));
			const bubble =
				'M-67 55 C-118 56 -125 -14 -81 -28 C-76 -69 -36 -79 -9 -63 C21 -94 73 -69 76 -35 C126 -26 123 47 76 52 Q54 78 22 64 Q-8 81 -31 64 Q-56 71 -67 55Z';
			shape(bubble, lin(0, -74, 15, 74, '#f8fbff', '#c7c8d6', '#f6faff', '#9e9eaf'), shade, 4);
			save();
			g.scale(0.926, 0.89);
			shape(bubble, lin(0, -72, 21, 71, shade, black, '#171225', shade), light, 3);
			end();
			line('M-70 -24Q-57 -64 -15 -46', '#ffffff40', 6);
			if (p.idea < 1) {
				save();
				g.globalAlpha *= 1 - p.idea;
				for (let i = 0; i < 3; i++) {
					const v = dotWave(i + 1),
						px = (i - 1) * 49,
						py = 5 - 14 * v;
					shine(px, py, 24 + 8 * v);

					for (let j = 2; j >= 0; j--) oval(px, py + j * 9 - 9, 15, 7, j ? mid : light, '#1A3442', 2);
				}
				end();
			}
			if (p.idea > 0) {
				save();
				g.globalAlpha *= p.idea;
				shine(0, -6, 58);
				shape('M-13 17C-13 6 -26 3 -26 -13A26 26 0 1 1 26 -13C26 3 13 6 13 17Z', light, pale, 4);
				line('M-10 28H10M-5 38H5', light, 6);
				line('M0 15V-2L-8 -12M0 -2L8 -12', shade, 4);
				for (let i of [-1, 1]) star(55 * i, -8 * i, 13, 0, light);
				end();
			}
			end();
		}
		end();
	};
	const burst = (p) => {
		const s = p.burst;
		if (s <= 0 || s >= 1) return;
		save(256, 202);
		g.globalAlpha = 1 - ramp(s, 0.51, 1);
		for (let i = 0; i < 13; i++) {
			const a = (i * 2 * pi) / 13 + 0.22,
				r = (i % 2 ? 266 : 338) * (1 - (1 - s) ** 3),
				x = cos(a) * r,
				y = sin(a) * r * 0.56 + 94 * s * s;
			if (i % 3 === 0) star(x, y, 21 + 9 * sin(s * pi), s, mid);
			else {
				save(x, y, a + s * 4);
				box(-5, -14, 10, 28, 4, i % 2 ? shade : mid);
				end();
			}
		}
		end();
	};
	const panel = (p, tool) => {
		save(256, 450, -p.lean);
		g.translate(-256 - p.x, -450 - p.y);
		g.globalAlpha = p.display;
		const j = Math.round(p.step),
			v = p.slide;
		if (tool === 'window') g.translate(60, 0);
		if (tool === 'steps') g.translate(32, 0);
		const glass = (x, y, w, h, r = 22) => {
			box(x, y, w, h, r, lin(x, y, x + w, y + h, shade, '#171933', '#11112a', shade), mid, 6);
			box(x + 5, y + 5, w - 10, h - 10, r - 4, null, light, 2);
		};
		const mark = (x, y, i, s = 1) => {
			save(x, y);
			g.scale(s, s);
			if (i % 3 === 0) {
				dot(0, 0, 28, mid);
				line('M-13 2L-3 13L16 -11', pale, 8);
			} else if (i % 3 === 1) {
				for (let k = 0; k < 3; k++) box(k * 19 - 26, 7 - 13 * k, 13, 17 + 13 * k, 5, k === 1 ? light : mid);
			} else {
				line('M-14 -18L-31 0L-14 18M14 -18L31 0L14 18M4 -23L-5 23', light, 7);
			}
			end();
		};
		if (tool === 'cards') {
			for (let i = 2; i >= 0; i--) {
				save(
					464 + i * 24 - (i === 0 ? 78 * v : 24 * v),
					234 + i * 4 - (i === 0 ? 43 * sin(pi * v) : 0),
					0.1 * i - (i === 0 ? 0.28 * v : 0.1 * v),
				);
				if (i === 0) g.globalAlpha *= 1 - ramp(v, 0.69, 1);
				glass(-78, -93, 156, 186);
				mark(0, -23, (j + i) % 3, 1.37);
				box(-48, 40, 96, 10, 5, pale);
				box(-48, 61, 62, 7, 3, light);
				end();
			}
		} else if (tool === 'steps') {
			glass(325, 147, 244, 223);
			for (let i = 0; i < 3; i++) {
				let y = 202 + 61 * i,
					ok = i < j || (i === j && v > 0.12);
				box(348, y - 21, 42, 42, 12, ok ? mid : '#252847', light, 3);
				if (ok) line('M357 ' + y + 'l9 9 16 -18', pale, 6);
				box(409, y - 10, 124 - i * 16, 16, 7, ok ? light : '#9695b8');
			}
		} else if (tool === 'window') {
			glass(306, 122, 258, 244);
			for (let i = 0; i < 3; i++) dot(333 + 21 * i, 150, 6, i ? light : mid);
			line('M310 175h250', light, 2);
			for (let i = 0; i < 3; i++) {
				const a = i === j ? (j === 1 ? 1 - v : v) : i < j ? (i === 1 ? 0 : 1) : i === 1 ? 1 : 0;
				box(337, 208 + 54 * i, 192, 16, 8, '#e3eaff58');
				box(337, 208 + 54 * i, 16 + 176 * a, 16, 8, mid);
				dot(344 + 176 * a, 216 + i * 54, 17, pale, mid, 5);
			}
		} else {
			glass(307, 264, 260, 105);
			for (let i = 0; i < 3; i++) {
				let y = 315 - (i === j ? 136 * sin(pi * v) : 0);
				save(350 + 83 * i, y, i === j ? pi * 2 * v : 0);
				box(-36, -36, 72, 72, 17, i === j ? shade : '#151731', i === j ? light : mid, 4);
				mark(0, 0, i, 0.78);
				end();
			}
		}
		end();
	};
	const displayFace = (p) => {
		const e = max(p.fail, p.sleep, p.shock);
		if (e < 0.01) return;
		save();
		g.globalAlpha = e;
		dot(0, 0, 58, '#090819');
		g.shadowBlur = (12 * canvas.width) / 880;
		g.shadowColor = light;
		if (p.fail > 0.1) {
			g.shadowColor = '#ff4556';
			line('M-39 -14l21 21m0 -21l-21 21M18 -14l21 21m0 -21l-21 21M-12 28Q0 14 12 28', '#ff8a85', 8);
		} else if (p.sleep > 0.1) {
			line('M-44 1q13 13 29 0M13 1q14 13 29 0', light, 7);
		} else {
			oval(-24, -10, 12, 21, pale);
			oval(24, -10, 12, 21, pale);
			oval(0, 27, 10, 12, null, light, 6);
		}
		end();
	};
	const accents = (p, t) => {
		if (p.watch > 0.01) {
			save(p.hx + 51, p.hy + 14, p.lean);
			g.globalAlpha = p.watch;
			box(-40, -43, 80, 86, 22, '#222331', '#747888', 4);
			dot(0, 0, 32, shade, light, 4);
			line('M0 -20V0L15 6', pale, 6);
			save(0, 0, 4 * t);
			line('M0 0V-26', mid, 3);
			end();
			end();
		}
		if (p.question > 0.02) {
			save(442, 94 + sin(t * 4) * 12, -p.lean + 0.14);
			g.globalAlpha = p.question;
			g.shadowColor = mid;
			g.shadowBlur = (10 * canvas.width) / 880;
			for (const [color, w] of [
				[shade, 31],
				[light, 16],
			]) {
				line('M-35 -24C-38 -85 57 -77 36 -18C28 1 2 -1 2 26', color, w);
				dot(2, 60, w * 0.6, color);
			}
			end();
		}
		if (p.sleep > 0.03) {
			for (let i = 0; i < 3; i++) {
				const f = (t * 0.45 + i / 3) % 1;
				save(355 + f * 86, 112 - 144 * f, -p.lean + 0.16 * sin(t * 3 + i));
				g.globalAlpha = sin(pi * f) * p.sleep;
				g.scale(0.53 + f, 0.53 + f);
				line('M-17 -19h35L-18 19h36', shade, 11);
				end();
			}
		}
		if (p.heart > 0.03) {
			save(p.hx + 20, p.hy - 123 + 13 * sin(t * 6), -0.8 * p.lean);
			g.globalAlpha = p.heart;
			let scale = 0.97 + 0.15 * pow(max(0, sin(t * 10.2)), 3);
			g.scale(scale, scale);
			shine(0, 0, 112);
			shape(
				'M0 62 C-120 -11 -55 -100 0 -44 C55 -100 120 -11 0 62',
				lin(-26, -69, 0, 55, '#ffb4ea', '#ff4288', '#c5195c'),
				'#fff',
				6,
			);
			oval(-32, -37, 12, 6, '#fff9');
			end();
		}
		if (p.knock > 0.01) {
			save(p.hx, p.hy);
			g.globalAlpha = p.knock;
			dot(0, 0, 58 + (1 - p.knock) * 58, null, mid, 7);
			end();
		}
	};
	let lastPose,
		from,
		elapsed = 1;
	const render = (t, action, dt, tool, follow) => {
		let p = pose(t, action, tool, follow);
		elapsed += dt;
		if (from && elapsed < 0.22)
			for (const k of Object.keys(p)) p[k] = lerp(from[k], p[k], smooth(elapsed / 0.22));
		lastPose = p;
		small = canvas.width <= 192;
		g.setTransform(canvas.width / 880, 0, 0, canvas.height / 880, 0, 0);
		g.clearRect(0, 0, 880, 880);
		g.lineCap = g.lineJoin = 'round';
		g.imageSmoothingQuality = 'high';
		save(394, 819);
		g.globalAlpha = 0.87 + p.jump * 0.004;
		g.scale(1 + p.jump * 0.001, 0.115);
		dot(0, 0, 261, rad(0, 0, 261, '#17132576', '#1713254a', '#17132500'));
		end();
		save(138, 819 - ground + p.jump);
		hips(p);
		leg(p, -1);
		leg(p, 1);
		save(256 + p.x, 450 + p.y, p.lean);
		g.translate(-256, -450);
		g.drawImage(body, 0, 0);
		visor(p);
		const tx = 110,
			ty = 351;
		if (p.read > 0.01) forearm(tx + 6, ty, tx + 30 * p.read, ty - 36 * p.read, 37);
		save(tx + p.read * 36, ty - p.read * 39, p.tablet);
		g.translate(-tx, -ty);
		g.clip(
			new Path2D(
				'M68 304 L84 308 L82 290 Q86 277 99 281 L175 307 Q184 311 185 327 L200 448 Q199 464 183 458 L164 451 Q126 460 106 445 Q64 457 39 425 L29 337 Z',
			),
		);
		g.drawImage(im.source, 0, 0, 512, 768);
		end();
		arm(p);
		if (p.display > 0.01) panel(p, tool);
		if (p.work > 0.001) bench(p, t);
		palm(p);
		if (p.lens > 0.001) lens(p);
		if (p.work > 0.001) wrench(p);
		hand(p);
		accents(p, t);
		if (p.thought > 0.001) thought(p, t);
		if (action === 'done') burst(p);
		end();
		end();
	};
	return {
		render,
		change: () => {
			from = lastPose ? { ...lastPose, burst: 0 } : null;
			elapsed = 0;
		},
	};
};

const expression = (t, mode, i, tool, follow) => {
	const spring = [0.68, 1.06, 1.27, 1.12, 0.53, 0.78, 0.86, 1.32][i];
	if (mode === 'think' || mode === 'search' || mode === 'tools') {
		const fraction = t / durations[mode];
		t += (1 - spring) * 0.24 * sin(tau * fraction);
	}
	const q = (a, b) => ramp(t, a, b),
		k = (...v) => key(t, ...v),
		s = t / durations[mode],
		d = sin(tau * s + i * 0.47),
		e = q(0, 0.38) * (1 - q(durations[mode] - 0.51, durations[mode]));
	const p = {
		x: 0,
		y: 6 * d,
		roll: d * 0.046,
		gx: 0.12 * d,
		gy: 0,
		scale: 1 + 0.024 * d,
		open: 1,
		shut: 0,
		joy: 0,
		sad: 0,
		lit: 0,
		speed: 0,
		focus: 0,
		fling: 0,
		squash: 0,
		tilt: 0,
		ask: 0,
		work: 0,
		thought: 0,
		scan: 0,
		stroke: 0,
		grip: 0,
		turn: 0,
		read: 0,
		wait: 0,
		tap: 0,
		doze: 0,
	};
	const blink = 1 - abs(s - (0.45 + 0.017 * i)) * 26;
	p.shut = cl(blink);
	if (mode === 'think') {
		const dip = k(0, 0, 0.25, 1, 0.63, 0, 2.77, 0, 3.04, 1, 3.23, 0, 3.55, 0.26, 3.8, 0);
		const ponder = q(0.25, 0.78) * (1 - q(3, 3.32));
		const glance = k(
			0,
			0,
			0.23,
			-0.46,
			0.34,
			-0.46,
			0.47,
			0.96,
			1.43,
			0.96,
			1.56,
			-0.53,
			2.13,
			-0.53,
			2.24,
			0.83,
			2.91,
			0.83,
			3.06,
			0.06,
			3.18,
			0.82,
			3.9,
			0.82,
			4.08,
			0,
		);
		p.thought = q(0.32, 0.74) * (1 - q(3.99, 4.33));
		p.lit = q(3.04, 3.25) * (1 - q(4.21, 4.56));
		p.gx = glance;
		p.gy = 0.54 * dip - 0.92 * q(0.34, 0.52) * (1 - q(3.91, 4.12));
		p.x = -36 * p.thought + 8 * glance - 11 * p.lit;
		p.y = 28 * p.thought + 22 * dip - 28 * spring * p.lit;
		p.scale = 1 - 0.14 * p.thought + 0.08 * p.lit;
		p.roll = k(
			0,
			0,
			0.24,
			0.12,
			0.74,
			-0.29,
			1.56,
			-0.24,
			1.94,
			0.12,
			2.19,
			0.12,
			2.58,
			-0.22,
			3.02,
			-0.1,
			3.25,
			0.09,
			3.62,
			-0.06,
			4.6,
			0,
		);
		p.tilt = -0.52 * ponder;
		p.open = 1 - 0.32 * ponder + 0.4 * p.lit;
		p.squash = spring * (0.17 * dip - 0.09 * q(3.03, 3.2) * (1 - q(3.2, 3.46)));
		p.shut = max(cl(1 - abs(t - 0.31) * 9), cl(1 - abs(t - 3.03) * 8));
		p.speed = -0.7 * ponder + 1.1 * p.lit;
	} else if (mode === 'search') {
		const sweep = (u) =>
			key(
				u,
				0,
				0,
				0.18,
				0,
				0.46,
				-1,
				1.24,
				-1,
				1.68,
				0.12,
				1.96,
				0.12,
				2.25,
				1,
				2.86,
				1,
				3.08,
				-0.32,
				3.29,
				-0.32,
				3.42,
				0.43,
				4,
				0.43,
				4.46,
				0,
			);
		const spot = q(3.25, 3.44) * (1 - q(3.97, 4.38));
		p.scan = e;
		p.focus = 0.54 * e + 0.46 * spot;
		p.gx = sweep(t + 0.14);
		p.gy = k(
			0,
			0,
			0.5,
			0.34,
			0.98,
			-0.42,
			1.18,
			-0.42,
			1.67,
			0.62,
			2.28,
			-0.26,
			2.7,
			0.3,
			3.12,
			0.54,
			3.34,
			0.14,
			4.01,
			0.14,
			4.43,
			0,
		);
		p.x = 39 * sweep(t);
		p.y = 21 * p.gy - 12 * e + 14 * spot;
		p.roll = (0.09 + 0.2 * spring) * sweep(t - 0.08 * spring);
		p.scale = 1 - 0.06 * e + 0.18 * spot;
		p.open = 1 - 0.29 * e + 0.54 * spot;
		p.tilt = -0.28 * e * sweep(t);
		p.lit = spot;
		p.shut = cl(1 - abs(t - 1.41) * 11);
		p.speed = -0.42 * e;
	} else if (mode === 'tools') {
		const step = min(3, max(0, (t - 0.33) / 1.03));
		const phase = step % 1;
		const stroke = key(phase, 0, 0, 0.19, -0.15, 0.47, 1, 0.55, 0.93, 0.67, 0.93, 1, 0);
		const impact = key(phase, 0, 0, 0.33, 0, 0.48, 1, 0.76, 0);
		const isWrench = tool === 'wrench';
		p.work = e;
		p.stroke = stroke;
		p.turn = step;
		p.lit = impact * e;
		p.gy = 0.85 * e;
		p.gx = 0.6 * e;
		p.y = -50 * e + (isWrench ? 10 : 16) * p.lit;
		p.open = 1 - 0.15 * e - 0.33 * p.lit;
		p.speed = -0.56 * e + 1.2 * p.lit;
		p.squash = 0.145 * spring * p.lit;
		p.grip = isWrench ? e : 0;
		p.shut = isWrench ? cl(1 - abs(t - 1.83) * 10) : 0;
		if (isWrench) {
			p.x = (-26 + 58 * stroke) * e;
			p.gx = (0.12 + 0.8 * ramp(phase, 0.07, 0.32) * (1 - ramp(phase, 0.59, 0.92))) * e;
			p.roll = (-0.19 + 0.48 * stroke) * e;
		} else {
			const slide = ramp(phase, 0.1, 0.47);
			if (tool === 'cards') p.gx = e * (0.88 - 1.76 * slide + 1.76 * ramp(phase, 0.71, 0.92));
			if (tool === 'steps') {
				p.gx = -0.45 * e;
				p.gy = e * (0.35 + 0.23 * min(2, Math.floor(step)));
			}
			if (tool === 'window') {
				p.gx = e * (1.4 * (phase - ramp(phase, 0.84, 1)) - 0.7);
				p.y += 5 * e * sin(phase * 8 * pi);
			}
			if (tool === 'tray') {
				p.gx = e * (0.73 - 0.88 * slide + 0.88 * ramp(phase, 0.81, 1));
				p.gy = e * (0.82 - 0.83 * sin(pi * slide));
			}
			p.x = 29 * p.gx;
			p.roll = 0.22 * p.gx;
		}
	} else if (mode === 'reading') {
		let row = max(0, (t - 0.22) / 0.91),
			phase = row % 1;
		p.gx = e * (-0.91 + 1.82 * (smooth(phase / 0.83) - ramp(phase, 0.84, 1)));
		p.gy = e * (0.1 + 0.18 * Math.floor(row));
		p.x = p.gx * 14;
		p.y += p.gy * 22;
		p.roll = p.gx * 0.095;
		p.open = 1 - 0.22 * e;
		p.shut = cl(1 - abs(phase - 0.91) * 24) * e;
		p.read = e;
		p.focus = 0.24 * e;
	} else if (mode === 'waiting') {
		const glance = k(0, 0, 0.7, 1, 1.32, 1, 1.57, 0, 2.85, 0, 3.06, 1, 3.59, 1, 4.2, 0);
		p.wait = glance;
		p.gx = glance * 0.7;
		p.gy = 0.48 * glance;
		p.roll = 0.19 * glance;
		p.x = glance * 13;
		p.open += 0.14 * e;
		p.y += e * 7;
		p.shut = max(p.shut, cl(1 - abs(t - 2.17) * 11));
	} else if (mode === 'done' || mode === 'happy') {
		const u = cl((t - 0.23) / 0.9),
			up = 4 * u * (1 - u),
			jump = mode === 'done' ? up : abs(sin(5 * t)) * e * 0.58;
		p.joy = q(0.22, 0.5) * (1 - q(2.8, 3.4));
		p.y += -47 * jump;
		p.squash = k(0, 0, 0.19, 0.22, 0.39, -0.05, 0.82, 0, 1.19, 0.19, 1.45, 0);
		p.roll = mode === 'done' ? -0.25 * jump : 0.36 * sin(5 * t) * e;
		p.x = mode === 'done' ? 0 : 30 * sin(t * 5) * e;
		p.fling = jump;
		p.lit = jump;
		p.speed = jump * 3;
		p.shut = 0;
	} else if (mode === 'confused') {
		const tilt = k(0, 0, 0.49, -1, 1.52, -1, 1.96, 0.94, 3.18, 0.94, 3.94, 0);
		p.ask = e;
		p.roll = 0.48 * tilt;
		p.x = 22 * tilt;
		p.gx = tilt * 0.73;
		p.gy = -0.46 * e;
		p.tilt = 0.6 * tilt;
		p.scale -= 0.075 * e;
		p.open = 1 - 0.28 * e;
		p.y += 8 * e;
	} else if (mode === 'nudge') {
		const hop = k(0, 0, 0.35, 1, 0.66, 0, 0.9, 1, 1.24, 0, 1.63, 0.7, 1.95, 0);
		p.tap = hop;
		p.y -= hop * 17;
		p.scale += hop * 0.07;
		p.open += hop * 0.26;
		p.gx = 0.7 * e;
		p.x = hop * 27;
		p.roll = 0.19 * hop;
		p.lit = hop;
		p.squash = -0.05 * hop;
	} else if (mode === 'surprised') {
		const j = k(0, 0, 0.07, -0.23, 0.34, 1, 0.7, 0.38, 0.97, 0.2, 1.17, 0.86, 1.77, 0.68, 2.46, 0);
		p.y -= j * 38;
		p.open += 0.44 * j;
		p.gy = -0.26 * j;
		p.roll = -0.24 * j;
		p.scale += 0.089 * j;
		p.fling = j;
		p.shut = cl(1 - abs(t - 0.88) * 8);
		p.lit = j;
	} else if (mode === 'error') {
		const a = q(0, 0.19) * (1 - q(2.43, 3.47));
		p.sad = a;
		p.x += 22 * a * sin(t * 29) * (1 - q(0.38, 0.87));
		p.roll = -0.24 * a;
		p.gy = 0.62 * a;
		p.open -= 0.51 * a;
		p.squash = 0.21 * a;
		p.shut = 0;
	} else if (mode === 'sleep') {
		let z = q(0, 1.24) * (1 - q(4.56, 5.24));
		p.doze = z;
		p.shut = z;
		p.y += 45 * z;
		p.gy = z * 0.61;
		p.squash = z * (0.19 + 0.04 * sin(t * 3));
		p.roll += 0.24 * z;
		p.speed = -0.93 * z;
		p.open -= 0.45 * z;
	}
	if (follow && mode === 'idle') {
		p.gx = follow.x * 0.86;
		p.gy = follow.y * 0.8;
	}
	return p;
};

const palettes = {
	lagoon: ['#9dfff0', '#00b5df', '#2857b6', '#01becb', '#9dfff0'],
	ember: ['#fff2ad', '#ff853d', '#fc3346', '#ff9942', '#fff2ad'],
	orchid: ['#ffd5fd', '#fc56ef', '#7236fb', '#bb61ff', '#ffd5fd'],
};
const liveActor = (i, g, eyeStyle, iris, isVisor) => {
	const canvas = g.canvas,
		col = ['#a798ff', '#66deff', '#70fff2', '#ff79ae', '#ffe5af', '#c0a7ff', '#81f8ff', '#d9ddff'][i];
	const brushes = drawingTools(g);
	const irisColors = Object.hasOwn(palettes, iris)
		? palettes[iris]
		: ['#4eefff', '#626bff', '#e74bff', '#ff7979', '#ffe8ad', '#62f5d9', '#4eefff'];
	const drawCues = isVisor ? null : createLiveCues(g, brushes, liveKinds[i], irisColors);
	const { save, end, draw: paint, oval: ellipse, dot, box, lin, rad, rain, line: path, scale } = brushes;
	const arc = (x, y, r, a, b, c, w) => {
		let l = new Path2D();
		l.arc(x, y, r, a, b);
		paint(l, null, c, w);
	};
	const clip = (r) => {
		g.beginPath();
		g.arc(0, 0, r, 0, tau);
		g.clip();
	};
	const glint = (r) => {
		save();
		scale(r / 130);
		g.globalCompositeOperation = 'screen';
		paint(
			new Path2D('M-110 -40C-91 -135 61 -148 103 -58Q31 -104 -110 -40'),
			lin(-26, -123, -11, -56, '#ffffffbc', '#ffffff00'),
		);
		arc(0, 0, 122, 0.21, 1.25, '#ffffff4d', 3);
		ellipse(-64, -86, 14, 6, '#ffffffa0');
		dot(-85, -70, 4, '#fff');
		end();
	};
	const eyes = (p, x, y, r, color, dark = false) => {
		save(x + p.gx * r * 0.29, y + p.gy * r * 0.22);
		if (p.scan) drawCues?.focus();
		if (eyeStyle === 'none') {
			end();
			return;
		}
		scale(r / 80);
		g.shadowColor = color;
		g.shadowBlur = dark ? 0 : (12 * canvas.width) / 448;
		for (const s of [-1, 1]) {
			save(s * 35, p.tilt * s * 14, s * p.sad * 0.27);
			const h = max(3, 30 * p.open * (1 - p.shut) * (1 + p.tilt * s * 0.38));
			if (p.joy > 0.05) {
				path('M-18 4Q0 -28 18 4', color, 12);
			} else if (p.shut > 0.83) {
				path('M-17 0Q0 12 17 0', color, 7);
			} else if (p.sad > 0.5) {
				path('M-12 -12L12 12M12 -12L-12 12', dark ? '#892054' : '#ff878a', 10);
			} else {
				const height = eyeStyle === 'round' ? h * 0.57 : h;
				if (eyeStyle === 'round') ellipse(0, 0, 17, height, color);
				else box(-12, -height, 24, 2 * height, 12, color);
				if (dark && height > 10) dot(-3, -height + 9, 4, '#fff');
			}
			end();
		}
		if (p.joy > 0.1) path('M-12 27Q0 42 12 27', color, 6);
		else if (p.open > 1.27) ellipse(0, 26, 8, 10, color);
		end();
	};
	const eye = (p, t) => {
		const spectrum = rain(t * 0.5, ...irisColors);
		dot(0, 0, 141, rad(-8, -29, 170, '#1c2454', '#07081e', '#05091b', '#363762'), spectrum, 3);
		save();
		clip(138);
		save(46 * p.gx, 43 * p.gy, p.roll * 0.36);
		if (p.scan) drawCues?.focus();
		g.globalAlpha = 1 - ramp(p.shut, 0.78, 0.97);
		scale(1 - 0.14 * abs(p.gx), max(0.025, 1 - p.shut * 0.98));
		const r = 84 + 12 * p.focus + 6 * p.lit - 30 * p.scan;
		dot(0, 0, r + 30, rad(0, 0, r + 30, '#100818', '#292063', '#45347c', '#00000000'));
		dot(0, 0, r, spectrum);
		dot(0, 0, r, rad(0, 0, r, '#06031e', '#251a49dc', '#11152b66', '#04082215', '#050a2399'));
		save();
		g.globalCompositeOperation = 'lighter';
		for (let n = 0; n < 158; n++) {
			let a = (n * tau) / 158 + 0.1 * t,
				len = r * (0.69 + 0.31 * (0.5 + 0.5 * sin(n * 53.7 + t)));
			save(0, 0, a);
			g.globalAlpha = 0.26 + 0.29 * abs(sin(n * 32));
			path('M0 29 Q' + 7 * sin(n * 97 + t) + ' 59 0 ' + len, n % 4 ? '#aaa0ff' : '#fff', n % 5 ? 1.3 : 3);
			end();
		}
		end();
		const pupil = 39 * p.open + 2 * sin(t * 3) - 8 * p.wait + 9 * p.tap;
		if (p.read > 0.01) {
			save(0, 0, t * 0.45);
			g.globalAlpha *= p.read * 0.6;
			for (let j = 0; j < 6; j++) {
				save(0, 0, (j * tau) / 6);
				const blade = new Path2D();
				blade.moveTo(pupil - 2, 0);
				blade.quadraticCurveTo(pupil + 8, 32, r * 0.68, r * 0.55);
				blade.lineTo(r * 0.34, r * 0.79);
				blade.lineTo(pupil * 0.5, pupil * 0.866);
				blade.closePath();
				paint(blade, '#130e3688', spectrum, 2.5);
				end();
			}
			end();
		}
		dot(0, 0, pupil, '#040419', spectrum, 3);
		if (p.sad > 0.01) {
			save();
			g.globalAlpha *= p.sad;
			arc(0, 0, r - 4, 0.36, pi - 0.36, '#ff596c', 9);
			arc(0, 0, r - 4, pi + 0.36, tau - 0.36, '#ff596c', 9);
			path('M-19 -7H19', '#ff8e99', 10);
			end();
		}
		dot(0, 0, r, null, spectrum, 3);
		if (p.joy > 0.1) {
			dot(0, 0, r, '#101028a0');
			path('M-49 12Q0 -51 49 12', '#fff', 14);
		}
		ellipse(-21, -29, 15, 13, '#ffffffed');
		dot(21, 15, 6, '#ffffff96');
		end();
		const lid = max(p.thought, p.work, p.scan) * cl(1 - p.open);
		if (lid > 0) {
			save(0, -146 + lid * 155, p.roll * 0.4);
			paint(
				new Path2D('M-160 0Q0 30 160 0V-150H-160Z'),
				lin(0, -92, 0, 14, '#30305b', '#090924'),
				spectrum,
				5,
			);
			end();
		}
		if (p.shut > 0.86) path('M-54 0Q0 34 54 0', col, 5);
		arc(0, 0, 126, -0.13 + t, 0.39 + t, '#befaff', 2);
		end();
		glint(141);
	};
	const plasma = (p, t) => {
		dot(0, 0, 141, rad(-48, -55, 198, '#248fff', '#0a60f9', '#0415ad', '#060b51'), '#89ebff', 3);
		save();
		clip(140);
		g.globalCompositeOperation = 'screen';
		for (let n = 0; n < 38; n++) {
			const a = t * 0.65 + n * 0.114;
			save(0, 0, 0.47 * sin(a) + n * 0.008);
			g.globalAlpha = 0.11 + 0.28 * pow(sin(n * 0.38), 6);
			const yy = (55 - 37 * p.read + 15 * p.tap) * sin(a * 1.2) + p.read * p.gy * 55;
			path(
				'M-165 ' + yy + 'C-80 ' + (-224 + 102 * cos(a)) + ' 94 ' + 205 * sin(a * 0.91) + ' 165 ' + -yy,
				n % 3 ? '#43b9ff' : '#d5f9ff',
				1.3 + 2 * pow(cos(n * 0.5), 6),
			);
			end();
		}
		end();
		if (p.thought > 0.01) {
			save();
			g.globalAlpha = p.thought;
			for (let j = 0; j < 6; j++) {
				const arc = new Path2D();
				arc.moveTo(-112, 95 - 23 * j);
				arc.bezierCurveTo(15, -180 + 25 * j, 100, 84 * sin(t * 1.6 + j), 91, -100);
				paint(arc, null, '#62dfff8a', 3);
			}
			dot(91, -100, 37, rad(91, -100, 37, '#fff', '#56faff', '#097dff00'));
			end();
		}
		dot(0, 3, 125, rad(0, 3, 125, '#031740', '#030a58cb', '#0125c400'));
		eyes(p, 0, 0, 94, '#edffff');
		glint(140);
	};
	const liquid = (p, t) => {
		dot(0, 0, 136, rad(-45, -38, 201, '#cbfff9', '#36e8db', '#078398', '#144166'), '#f8fffe', 4);
		save();
		clip(135);
		for (let i = 0; i < 4; i++) {
			let a = t * 1.4 + i * 0.86,
				h = -12 + 31 * sin(a) + p.gy * 23 - p.thought * (17 + 9 * cos(t)) + p.doze * 60 - 33 * p.tap;
			save(0, 0, p.gx * 0.27 + 0.1 * sin(a));
			paint(
				new Path2D('M-151 ' + h + ' Q-80 ' + (h - 126 * cos(a)) + ' 0 ' + h + ' T151 ' + h + 'V164H-151Z'),
				lin(0, -44, 0, 140, '#032666a8', '#07859895', '#84fff9bb'),
				'#c4fffcb5',
				2,
			);
			end();
		}
		for (let j = 0; j < 21; j++) {
			const y = 130 - ((t * 25 + j * 33) % 274);
			dot(106 * sin(j * 4 + y * 0.012), y, 1 + (j % 6), '#b4ffff94');
		}
		end();
		glint(136);
		eyes(p, 0, -6, 82, '#0a2844', true);
		for (let j = 0; j < 3; j++) {
			let a = t * 0.83 + j * 2.2,
				r = 154 + 10 * sin(t * 2 + j) + 10 * p.fling,
				x = r * cos(a),
				y = r * sin(a);
			save();
			g.globalAlpha *= 1 - max(p.thought, p.fling, p.work, p.scan, p.ask);
			dot(x, y, 11 + j * 4, rad(x - 6, y - 7, 25, '#fff', '#2ae6d1', '#134066'), '#c4ffff', 2);
			end();
		}
	};
	const ribbon = (p, t) => {
		dot(0, 0, 117, rad(0, -49, 169, '#4b245b', '#150d28', '#0a0921'));
		for (let j = 0; j < 4; j++) {
			let shape = new Path2D();
			for (let n = 0; n <= 128; n++) {
				let a = (tau * n) / 128,
					r =
						120 +
						(14 + 13 * p.tap - 10 * p.doze) * cos(3 * a + t * 1.45 + j * 1.48) +
						p.work * 6 * sin(8 * a + t) +
						p.thought * 17 * cos(2 * a - t * 1.6);
				shape.lineTo(cos(a) * r, sin(a) * r);
			}
			shape.closePath();
			let grad = rain(0.73 * t + j * 1.54, '#ff8368', '#ff3c93', '#9624ef', '#48e2ff', '#ff8368');
			paint(shape, null, grad, 24);
			paint(shape, null, '#ffffff5b', 3);
		}
		eyes(p, 0, 0, 80, '#fff0fe');
	};
	const core = (p, t) => {
		const bands = [];
		for (let j = 0; j < 3; j++) {
			let ring = [];
			for (let n = 0; n <= 64; n++) {
				const a = (n * tau) / 64,
					r = 141 - 19 * j + p.thought * 13 * cos(t + j) + sin(t * 2 + j) * p.tap * 14 - p.doze * 8 * j,
					b = 0.84 * sin(t * 0.86 + j * 1.4) + 1.24 + p.gy * 0.6;
				const [x, y] = rot(cos(a) * r, sin(a) * r * cos(b), j * 1.07 + t * 0.37 + p.gx * 0.55);
				ring.push([x, y, sin(a) * sin(b)]);
			}
			bands.push(ring);
		}
		for (const front of [false, true]) {
			for (let j = 0; j < bands.length; j++) {
				const l = new Path2D(),
					points = bands[j];
				for (let n = 1; n < points.length; n++) {
					let [x, y, z] = points[n];
					if (z > 0 !== front) continue;
					l.moveTo(...points[n - 1].slice(0, 2));
					l.lineTo(x, y);
				}
				let metal = rain(t * 0.36 + j, '#915117', '#ffefbc', '#c87c35', '#fff6d8', '#bf7122', '#915117');
				save();
				if (front) g.globalAlpha *= 1 - 0.82 * max(p.thought, p.work, p.scan);
				paint(l, null, '#533516', 14);
				paint(l, null, metal, 11);
				paint(l, null, '#fff9d866', 3);
				let [x, y, z] = points[Math.floor((t * 12 + j * 17) % 64)];
				if (z > 0 === front) dot(x, y, 14, rad(x - 5, y - 6, 20, '#fff', '#fada86', '#883511'));
				end();
			}
			if (!front) {
				save(p.gx * 17, p.gy * 16);
				dot(0, 0, 68, rad(-11, -19, 87, '#ffffef', '#ffdb89', '#ad5721', '#311433'), '#fff1b9', 4);
				dot(0, 0, 52, '#1d1226');
				eyes(p, 0, 0, 46, '#fff4c5');
				end();
			}
		}
	};
	const mesh = (p, t) => {
		dot(0, 0, 136, rad(-34, -49, 193, '#573eb7', '#271763', '#100f39'));
		save();
		let points = [];
		for (let j = 0; j <= 10; j++) {
			const b = (j * pi) / 10,
				band = [];
			for (let k = 0; k < 17; k++) {
				let a = (k * tau) / 17 + t * 0.51 + 0.17 * (j % 2),
					r = 134 + sin(a * 3 + t * 1.9 + b * 4) * (6 + p.work * 8);
				let x = cos(a) * sin(b) * r,
					y = cos(b) * r,
					z = sin(a) * sin(b) * r;
				[y, z] = rot(y, z, 0.43 * sin(t * 0.69) + 0.3 * p.gy);
				band.push([x, y, z]);
			}
			points.push(band);
		}
		for (let j = 0; j < 11; j++)
			for (let k = 0; k < 17; k++) {
				let [x, y, z] = points[j][k];
				if (z < -22) continue;
				const path = new Path2D();
				for (let [l, m] of [
					[j, k + 1],
					[j + 1, k],
					[j + 1, k + (j % 2 ? 1 : -1)],
				]) {
					if (l >= 11) continue;
					let u = points[l][(m + 17) % 17];
					path.moveTo(x, y);
					path.lineTo(u[0], u[1]);
				}
				const pulse =
					p.thought * pow(max(0, cos(0.029 * (x - y) - t * 2)), 4) +
					p.read * cl(1 - abs(y - p.gy * 122 + 24) / 23) +
					p.tap * cl(x / 120);
				paint(path, null, pulse > 0.25 ? '#a3fcff' : '#c5c7ff7d', 1.8 + 3.2 * pulse);
				dot(x, y, 2.4 + 2 * sin(j + k + t), '#cfeeff');
			}
		end();
		save(p.gx * 43, p.gy * 37);
		dot(0, 0, 102, rad(0, 0, 102, '#0a0633', '#120c42df', '#18053900'));
		eyes(p, 0, 0, 60, '#c4ffff');
		end();
	};
	const pod = (p, t) => {
		const shell = lin(-100, -145, 78, 133, '#fff', '#f3f2ff', '#b8bccc', '#7884a4');
		for (const s of [-1, 1]) box(136 * s - 19, -54, 38, 110, 19, shell, '#7181a6', 3);
		save(
			0,
			-102,
			0.28 * p.wait +
				0.46 * p.tap -
				0.85 * p.doze +
				0.43 * p.thought +
				0.32 * p.scan * p.gx -
				0.52 * p.lit * p.work,
		);
		path('M0 0v-51', '#363d5b', 9);
		dot(0, -53, 13, rad(-3, -57, 16, '#fff', col, '#0088b3'), '#285068', 2);
		end();
		box(-143, -118, 286, 248, 86, shell, '#747c99', 3);
		box(-129, -106, 258, 218, 77, null, '#ffffffdb', 4);
		save(13 * p.gx, 9 * p.gy);
		box(-119, -97, 238, 182, 64, lin(-50, -102, 58, 109, '#47526d', '#070c20', '#151e38'), '#73788f', 5);
		eyes(p, 0, -6, 89, '#8af8ff');
		end();
		for (let j = -2; j <= 2; j++)
			dot(
				16 * j,
				105,
				4,
				(p.thought > 0.2 && sin(t * 3 - j) > 0) || (p.read > 0.3 && j <= p.gx * 2) || p.tap > 0.42
					? '#00d7ff'
					: '#414863',
			);
	};
	const ghost = (p, t) => {
		const path = new Path2D();
		path.moveTo(-126, 0);
		path.bezierCurveTo(-144, -194, 135, -191, 126, 0);
		for (let j = 0; j <= 6; j++) {
			const x = 126 - j * 42,
				y = 101 + 20 * sin(t * 3 + j * 0.9);
			if (j === 0) path.lineTo(x, y);
			else path.quadraticCurveTo(x + 19, y + 63 * (j % 2 ? -1 : 1), x, y);
		}
		path.closePath();
		paint(
			path,
			lin(-126, -114, 83, 118, '#fbffff', '#ccd8ff', '#9d85fa', '#6752cb', '#5dd8ff'),
			'#b8caff',
			3,
		);
		save();
		g.clip(path);
		dot(-25, -34, 139, rad(-25, -34, 139, '#fafbff', '#e6e5ff', '#dedef800'));
		end();
		eyes(p, 0, -13, 91, '#241852', true);
		for (const s of [-1, 1]) {
			save();
			g.globalAlpha *= 1 - (s === 1 ? p.scan : p.grip);
			const chin = s === 1 ? p.thought * (1 - p.lit) : 0;
			const wave = s === 1 ? p.tap : 0;
			save(
				s * (116 - 73 * chin + 17 * wave),
				41 + 14 * sin(t * 3 + s) * (1 - chin) - p.joy * 50 + 7 * chin - 87 * wave + 12 * p.doze,
				s * (0.6 + p.work * 0.6 * p.stroke) + chin * 0.55,
			);
			ellipse(0, 0, 24, 39, lin(-24, -39, 18, 39, '#fff', '#bba9ff', '#8f7dda'), '#dbe1ff', 3);
			end();
			end();
		}
	};
	let elapsed = 0,
		from,
		current,
		run = 0;
	const drawCharacter = [eye, plasma, liquid, ribbon, core, mesh, pod, ghost][i];
	const render = (t, mode, dt, tool, follow) => {
		let p = expression(t, mode, i, tool, follow);
		elapsed += dt;
		if (from && elapsed < 0.2) for (let k in p) p[k] = lerp(from[k], p[k], smooth(elapsed / 0.2));
		current = p;
		if (dt === 1) run = t;
		else run += dt * (1 + p.speed);
		const a = run + i * 0.57;
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, canvas.width, canvas.height);
		g.lineCap = 'round';
		g.lineJoin = 'round';
		g.translate(canvas.width / 2, canvas.height / 2);
		scale(canvas.width / 448);
		save(0, 171);
		scale(1 - p.fling * 0.26, 0.09);
		dot(0, 0, 147, rad(0, 0, 147, '#00000070', '#00000033', '#00000000'));
		end();
		const x = isVisor ? 0 : p.x,
			y = isVisor ? 0 : p.y;
		save(x, y, p.roll);
		const factor = p.scale * (1 - 0.094 * max(p.fling, p.work, p.focus));
		const sx = factor * (1 + 0.46 * p.squash),
			sy = factor * (1 - p.squash);
		scale(sx, sy);
		dot(0, 0, 201, rad(0, 0, 201, col + '8a', col + '43', col + '00'));
		if (p.sad > 0.01) g.globalAlpha = 1 - 0.15 * p.sad;
		drawCharacter(p, a);
		g.globalAlpha = 1;

		end();
		drawCues?.free(p, t, tool);
	};
	return {
		render,
		change: () => {
			from = current;
			elapsed = 0;
		},
	};
};

const liveKinds = Object.freeze(['glass', 'halo', 'liquid', 'face', 'core', 'mesh', 'pod', 'ghost']);
const tools = Object.freeze(['cards', 'steps', 'window', 'tray', 'wrench']);
export const createMotion = (canvas, options) => {
	const { kind, eyes = 'pill', images } = options;
	const isRobot = kind === 'gen';
	const index = liveKinds.indexOf(kind);
	if (!isRobot && index < 0) throw new RangeError('Unknown character ' + kind);
	if (isRobot && (!images?.body || !images?.source))
		throw new TypeError('Robot motion needs both body and source images');
	const g = canvas.getContext('2d');
	if (!g) throw new Error('Motion requires a 2D canvas context');
	const renderer = isRobot ? actor(g, options) : liveActor(index, g, eyes, options.iris, options.isVisor);
	let follow = null;
	return {
		change: renderer.change,
		look(x, y) {
			follow =
				Number.isFinite(x) && Number.isFinite(y) ? { x: min(1, max(-1, x)), y: min(1, max(-1, y)) } : null;
		},
		render(t, action, dt = 1, tool = isRobot ? 'cards' : 'wrench') {
			if (!Object.hasOwn(durations, action)) throw new RangeError('Unknown action ' + action);
			if (action === 'tools' && !tools.includes(tool)) throw new RangeError('Unknown tool ' + tool);
			g.save();
			try {
				renderer.render(t, action, dt, tool, follow);
			} finally {
				g.restore();
			}
		},
	};
};
