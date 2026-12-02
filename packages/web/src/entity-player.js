import { applySkin, disposeSkinScratch, skinMeta } from './skins.js';

export const ENTITIES = [
	{ name: 'Glass ball', kind: 'glass', eyes: false, canEyes: false },
	{ name: 'Face ball', kind: 'face', eyes: true, canEyes: true },
	{ name: 'Blue ring', kind: 'halo', eyes: false, canEyes: true },
	{ name: 'Tick ring', kind: 'ticks', eyes: false, canEyes: true },
];

export const MANNERS = {
	calm: { id: 'calm', label: 'Cody (Calm)', about: 'Balanced weight, smooth settle, steady gaze.', weight: 0.5, idle: 'none', gaze: 'steady' },
	sprightly: { id: 'sprightly', label: 'Sprightly', about: 'Light & bouncy: 1.3× tempo, elastic overshoot, eager wide eyes.', weight: 0.14, idle: 'bouncy', gaze: 'darting' },
	heavy: { id: 'heavy', label: 'Strategist', about: 'Heavy gravitas: 0.6× tempo, overdamped settle, grounded posture.', weight: 0.88, idle: 'still', gaze: 'steady' },
	restless: { id: 'restless', label: 'Researcher', about: 'Curious & alert: leans into gaze, head tilts, brisk double-checks.', weight: 0.28, idle: 'fidget', gaze: 'away' },
	sway: { id: 'sway', label: 'Dreamy', about: 'Unhurried pendulum sway and soft drifting focus.', weight: 0.65, idle: 'sway', gaze: 'away' },
};

const mannerParams = (I) => {
	const mn = I.spec.manner;
	if (!mn) return null;
	const w = clamp(mn.weight ?? 0.5, 0, 1);
	const idle = mn.idle || 'none';
	return {
		w,
		idle,
		gaze: mn.gaze || 'steady',
		tempo: 1.44 - w * 0.9,
		hopHeight: 1.55 - w * 1.12,
		hopDur: 0.28 + w * 0.36,
		postureY: (w - 0.5) * 0.15,
		eyeOpenMul: 1.16 - w * 0.42,
		bodyW: 17.5 - w * 12.0,
		bodyZ: 0.24 + w * 0.72,
		leanToGaze: idle === 'fidget' ? 0.16 : idle === 'still' ? 0.02 : (1 - w) * 0.08,
	};
};

const makePrng = (seed) => {
	let a = (seed >>> 0) || 1;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
const randOf = (I) => (I.prng ? I.prng() : Math.random());
const rndOf = (I, a, b) => a + randOf(I) * (b - a);

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const eio = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const rnd = (a, b) => a + Math.random() * (b - a);
const noiseHash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const valueNoise = (x, seed = 0) => {
	const i = Math.floor(x), f = x - i, s = seed * 17.17;
	return (mix(noiseHash(i + s), noiseHash(i + 1 + s), f * f * (3 - 2 * f)) - 0.5) * 2;
};
const reducedMQ = typeof matchMedia === 'function'
	? matchMedia('(prefers-reduced-motion: reduce)')
	: { matches: false, addEventListener: () => {}, removeEventListener: () => {} };

const ACT = {
	idle: { spin: 0.3, glow: 0.85, look: 'wander', near: 0.35, pupil: 1, halo: 1, P: 4.2, whip: 0.75, tw: 0.3, eye: [1, 0, 0] },
	listening: { spin: 0.45, glow: 0.95, look: 'read', near: 0.55, pupil: 0.85, iris: 1, P: 3, whip: 0.55, tw: 0.45, eye: [1.08, 0, 0.3] },
	thinking: { spin: 0.6, glow: 0.92, look: 'up', near: 0.25, pupil: 0.8, tilt: 1, iris: 0.8, rib: 0.75, P: 2, whip: 0.75, tw: 0.6, eye: [0.9, -0.5, -0.6] },
	working: { spin: 1.4, glow: 1.05, look: 'busy', near: 0.6, pupil: 0.85, fib: 1, rib: 0.45, halo: 0.5, P: 1.15, whip: 0.8, tw: 1.3, eye: [0.8, 0.3, 0.1] },
	searching: { spin: 1, glow: 1, look: 'scan', near: 0.5, pupil: 0.8, fib: 0.6, halo: 0.6, P: 1.6, whip: 0.6, tw: 1, eye: [1.05, 0.4, 0] },
	waiting: { spin: 0.25, glow: 1, look: 'you', near: 0.8, pupil: 1.15, halo: 1, P: 3, whip: 0, even: 1, tw: 0.22, eye: [1.05, 0, 0.1] },
	nudge: { spin: 0.9, glow: 1.05, look: 'you', near: 0.75, pupil: 1.1, halo: 1, P: 1.4, whip: 0.9, even: 0.15, tw: 0.8, eye: [1.2, 0, 0] },
	error: { spin: 0.12, glow: 0.9, red: 1, look: 'down', near: 0.2, pupil: 0.45, halo: 1, P: 3.5, whip: 0.3, even: 0.5, tw: 0.2, eye: [0.42, 0, 0.15] },
	sleeping: { spin: 0.05, glow: 0.4, dim: 0.75, look: 'down', near: 0, pupil: 0.1, halo: 1, P: 7, whip: 0.2, even: 1, tw: 0.08, eye: [0.06, 0, 0.3] },
	done: { spin: 1, glow: 1.15, happy: 1, look: 'you', near: 1, pupil: 1.25, swirl: 1, P: 2.5, whip: 0.4, even: 1, tw: 0.9, eye: [1, 0, 0] },
};
ACT.reading = ACT.listening; ACT.remembering = ACT.thinking; ACT.writing = ACT.working;

const BASE = { reading: 'listening', remembering: 'thinking', writing: 'working' };
const baseOf = (a) => BASE[a] || a;
const GLASS = {
	idle: { look: 'calm', glow: 0.8, near: 0.4 },
	thinking: { look: 'ponder', near: 0.2 },
	working: { look: 'focus', near: 0.1, pupil: 0.72 },
	searching: { look: 'scan', near: 0.42, pupil: 0.78 },
	waiting: { near: 0.62 },
	nudge: { near: 0.6 },
	done: { near: 0.68 },
};
const GACT = Object.fromEntries(Object.entries(ACT).map(([k, a]) => [k, { ...a, ...GLASS[baseOf(k)] }]));

export const GLASS_FX = {
	idle: [['calm', 'Calm gaze'], ['breathe', 'Slow breath'], ['blink', 'Slow blink']],
	thinking: [['mix', 'Bubbles, then dots'], ['bubbles', 'Thought bubbles'], ['motes', 'Star cloud'], ['dots', 'Three dots']],
	searching: [['ping', 'Sonar pings'], ['beam', 'Torch beam'], ['lens', 'Magnifying glass']],
	working: [['cards', 'Tool cards'], ['list', 'List of steps'], ['window', 'Work window'], ['tray', 'Tool tray']],

	done: [['swoop', 'Swoops a tick'], ['morph', 'Eye turns into a tick'], ['gather', 'Sparks make a tick']],
	waiting: [['beckon', 'Rings that draw in'], ['shoot', 'Shoots at the box'], ['glance', 'Pulls the box up']],
	nudge: [['bounce', 'Double bounce'], ['wiggle', 'Wiggle'], ['knock', 'Knock knock']],

	surprise: [['jump', 'Jumps back'], ['pop', 'Swells and bursts'], ['double', 'Double take']],
	confused: [['look', 'Looks round and asks'], ['trail', 'Trail of question marks'], ['pop', 'Question marks from the eye']],

	happy: [['sunny', 'Beams like the sun'], ['dance', 'Happy dance'], ['squeeze', 'Squeezes with joy']],
};

const FACE_FX = {
	idle: [['wander', 'Looks about'], ['breathe', 'Slow breath'], ['blink', 'Slow blink']],
	thinking: [['up', 'Looks up'], ['swirl', 'Busy shells'], ['roll', 'Eyes go round']],
	searching: [['scan', 'Looks round'], ['torch', 'Glow sweeps'], ['peer', 'Squints']],
	working: [['busy', 'Busy'], ['spin', 'Shells spin'], ['steps', 'Step by step']],
	done: [['smile', 'Happy eyes'], ['flare', 'Shells flare'], ['twirl', 'Spin of joy']],
	waiting: [['open', 'Opens to you'], ['nod', 'Nods'], ['glance', 'Looks at the box']],
	nudge: [['hop', 'Hop and wide eyes'], ['flare', 'Shells flare'], ['wiggle', 'Wiggle']],
};
const HALO_FX = {
	idle: [['grid', 'Calm grid'], ['breathe', 'Slow breath'], ['turn', 'Slow turn']],
	thinking: [['ribbons', 'Tilts, with ribbons'], ['dots', 'Three dots'], ['focus', 'Iris focus']],
	searching: [['sweep', 'Radar sweep'], ['look', 'Tilts to look round'], ['ping', 'Lens pings']],
	working: [['fibres', 'Fibres and ribbons'], ['spinner', 'Spinner'], ['sparks', 'Sparks fly']],
	done: [['swirl', 'Swirl of colour'], ['burst', 'Burst of sparks'], ['flip', 'Coin flip']],
	waiting: [['open', 'Lens opens'], ['down', 'Light runs down'], ['nod', 'Nods']],
	nudge: [['tap', 'Tapped coin'], ['flash', 'Ring flash'], ['wiggle', 'Wiggle']],
};
const TICK_FX = {
	idle: [['wave', 'Slow wave'], ['tide', 'Slow tide'], ['turn', 'Cards turn']],
	thinking: [['wave', 'Quick wave'], ['dots', 'Three dots'], ['back', 'Back and forth']],
	searching: [['radar', 'Radar sweep'], ['two', 'Looks both ways'], ['ping', 'Pings']],
	working: [['wave', 'Fast wave'], ['spinner', 'Spinner'], ['flip', 'Cards flip']],
	done: [['full', 'All full'], ['fill', 'Fills round'], ['burst', 'Burst']],
	waiting: [['breathe', 'Breathes'], ['point', 'Points to the box'], ['nod', 'Nods']],
	nudge: [['hop', 'Hop'], ['jump', 'Cards jump'], ['whip', 'Whips round']],
};
export const STYLE_FX = { glass: GLASS_FX, face: FACE_FX, halo: HALO_FX, ticks: TICK_FX, hex: FACE_FX, wave: FACE_FX, aurora: FACE_FX, liquid: FACE_FX, core: FACE_FX, flux: FACE_FX, mesh: FACE_FX, pod: FACE_FX, ghost: FACE_FX };

const FXK = Object.keys(GLASS_FX).filter((k) => !['surprise', 'confused', 'happy'].includes(k));

const fxOf = (I, a) => { const L = STYLE_FX[I.spec.kind][a], f = I.spec.fx?.[a]; return L.some(([k]) => k === f) ? f : L[0][0]; };

const VER = {
	'face:idle:breathe': { look: 'calm' }, 'face:idle:blink': { look: 'calm' },
	'face:thinking:swirl': { look: 'ponder' }, 'face:thinking:roll': { look: 'ponder' },
	'face:searching:torch': { look: 'you' },
	'face:working:spin': { look: 'focus' }, 'face:working:steps': { look: 'focus' },
	'halo:thinking:dots': { tilt: 0.12, rib: 0, iris: 0.2 }, 'halo:thinking:focus': { tilt: 0, rib: 0, iris: 1 },
	'halo:searching:sweep': { fib: 0.1, halo: 1 }, 'halo:searching:look': { fib: 0.15, tilt: 0.55, halo: 0.3 }, 'halo:searching:ping': { fib: 0, halo: 0.8 },
	'halo:working:spinner': { fib: 0.2, rib: 0 }, 'halo:working:sparks': { fib: 0.3, rib: 0 },
	'halo:done:burst': { swirl: 0, even: 0.6 }, 'halo:done:flip': { swirl: 0, even: 0.6 },
	'ticks:idle:turn': { even: 0.7, tw: 0.5 }, 'ticks:thinking:dots': { tw: 0.15 },
	'ticks:searching:radar': { tw: 0.3 }, 'ticks:working:flip': { tw: 0.05 }, 'ticks:nudge:whip': { P: 6, whip: 0.2 },
};
const VCACHE = {};
const actOf = (I) => {
	const kind = I.spec.kind, A = (kind === 'glass' ? GACT : ACT)[I.act] || ACT.idle, b = baseOf(I.act);
	if (kind === 'glass' || !(b in GLASS_FX)) return A;
	const key = `${kind}:${b}:${fxOf(I, b)}`, o = VER[key];
	return o ? (VCACHE[`${I.act}|${key}`] ||= { ...A, ...o }) : A;
};
const VK = ['spin', 'glow', 'red', 'dim', 'happy', 'near', 'pupil', 'halo', 'iris', 'tilt', 'fib', 'rib', 'swirl', 'P', 'whip', 'even', 'tw'];
const val = (A, k) => A[k] ?? 0;

const toRed = (h, red) => { const d = ((((355 - h) % 360) + 540) % 360) - 180; return h + d * red; };
const hsla = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${clamp(a, 0, 1).toFixed(3)})`;
const ell = (c, x, y, rot, a, b) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, a), Math.max(0.01, b), rot, 0, TAU); };

const TILE = {};
const tile = (kind) => {
	if (TILE[kind]) return TILE[kind];
	const n = document.createElement('canvas');
	if (kind === 'mesh') {
		n.width = n.height = 12;
		const nc = n.getContext('2d');
		nc.fillStyle = 'rgba(180,210,255,0.22)';
		nc.beginPath(); nc.arc(3, 3, 1.35, 0, TAU); nc.arc(9, 9, 1.35, 0, TAU); nc.fill();
		return (TILE[kind] = n);
	}
	n.width = n.height = 96;
	const nc = n.getContext('2d'), d = nc.createImageData(96, 96);
	for (let i = 0; i < d.data.length; i += 4) {
		if (kind === 'dither') { d.data[i] = 3; d.data[i + 1] = 2; d.data[i + 2] = 25; d.data[i + 3] = Math.random() < 0.22 ? 235 : 0; }
		else { const k = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = k; d.data[i + 3] = Math.random() * 60; }
	}
	nc.putImageData(d, 0, 0);
	return (TILE[kind] = n);
};
const pattern = (I, c, kind) => (I.pat[kind] ||= c.createPattern(tile(kind), 'repeat'));

const ground = (c, x, y, r, rgb, a = 0.97) => {
	const g = c.createRadialGradient(x, y, r * 0.86, x, y, r * 1.14);
	g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.55, `rgba(${rgb},${a * 0.8})`); g.addColorStop(1, `rgba(${rgb},0)`);
	c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.14, 0, TAU); c.fill();
};

const diskOf = (I, r) => { const a = rndOf(I, 0, TAU), d = r * Math.sqrt(rndOf(I, 0.25, 1)); return [Math.cos(a) * d, Math.sin(a) * d]; };

const STILL = { wander: [0.18, 0.1], read: [0, 0.14], up: [0.36, -0.42], busy: [0.3, 0.2], you: [0, 0], down: [0, 0.5], calm: [0.04, 0.02], ponder: [0.36, -0.44], focus: [0.12, 0.26], scan: [0.52, 0.06] };
const plan = (I, t) => {
	const g = I.gz, m = actOf(I).look;
	let q, move, hold, nz = 0;
	if (m === 'read') {

		g.n = (g.n + 1) % 6;
		if (g.n === 0) { g.line = (g.line + 1) % 3; q = [-0.4, 0.1 + 0.07 * g.line]; move = 0.24; hold = 0.34; }
		else { q = [-0.4 + g.n * 0.16, 0.1 + 0.07 * g.line + rndOf(I, -0.015, 0.015)]; move = 0.11; hold = rndOf(I, 0.18, 0.32); }
	} else if (m === 'up') {

		if (randOf(I) < 0.3) g.side = -g.side;
		q = randOf(I) < 0.22 ? [rndOf(I, -0.1, 0.1), -0.22] : [g.side * rndOf(I, 0.4, 0.58), -rndOf(I, 0.45, 0.62)];
		move = rndOf(I, 0.38, 0.5); hold = rndOf(I, 1.3, 2.8); nz = rndOf(I, -0.15, 0.05);
	} else if (m === 'calm') {

		if (randOf(I) < 0.72) { q = [rndOf(I, -0.05, 0.05), rndOf(I, -0.04, 0.05)]; hold = rndOf(I, 3, 6); }
		else { const a = rndOf(I, 0, TAU), d = rndOf(I, 0.28, 0.48); q = [Math.cos(a) * d, Math.sin(a) * d * 0.7]; hold = rndOf(I, 1.4, 2.4); }
		move = rndOf(I, 0.7, 1.1); nz = rndOf(I, -0.05, 0.05);
	} else if (m === 'ponder') {

		if (randOf(I) < 0.12) g.side = -g.side;
		q = [g.side * rndOf(I, 0.3, 0.42), -rndOf(I, 0.42, 0.54)]; move = rndOf(I, 0.55, 0.75); hold = rndOf(I, 2.4, 4); nz = rndOf(I, -0.05, 0.03);
	} else if (m === 'focus') {

		q = [0.12 + rndOf(I, -0.03, 0.03), 0.26 + rndOf(I, -0.025, 0.025)]; move = 0.2; hold = rndOf(I, 0.7, 1.4);
	} else if (m === 'you' && I.act === 'waiting' && (fxOf(I, 'waiting') === 'shoot' || (I.spec.kind === 'glass' && fxOf(I, 'waiting') === 'glance'))) {

		q = [rndOf(I, -0.02, 0.02), 0.56]; move = 0.3; hold = rndOf(I, 1.6, 2.4);
	} else if (m === 'you' && I.act === 'waiting' && fxOf(I, 'waiting') === 'glance') {

		g.n = (g.n + 1) % 2;
		if (g.n) { q = [rndOf(I, -0.03, 0.03), rndOf(I, -0.03, 0.03)]; move = 0.35; hold = rndOf(I, 1.6, 2); }
		else { q = [0, 0.56]; move = 0.3; hold = 0.7; }
	} else if (m === 'scan' && I.spec.kind === 'glass' && fxOf(I, 'searching') === 'beam') {

		g.side = -g.side; q = [g.side * rndOf(I, 0.42, 0.55), rndOf(I, -0.22, -0.12)]; move = rndOf(I, 1.8, 2.3); hold = rndOf(I, 0.5, 0.9); nz = rndOf(I, -0.03, 0.02);
	} else if (m === 'scan') {

		if (randOf(I) < 0.25) { q = [I.q[0] * 0.6, rndOf(I, 0, 0.18)]; move = 0.25; hold = rndOf(I, 0.5, 0.8); nz = 0.12; }
		else { g.side = -g.side; q = [g.side * rndOf(I, 0.5, 0.62), rndOf(I, -0.08, 0.16)]; move = rndOf(I, 0.75, 1); hold = rndOf(I, 0.15, 0.3); nz = rndOf(I, -0.04, 0.02); }
	} else if (m === 'busy') { q = diskOf(I, 0.78); move = rndOf(I, 0.18, 0.26); hold = rndOf(I, 0.24, 0.6); nz = rndOf(I, -0.12, 0.12); }
	else if (m === 'you') { q = [rndOf(I, -0.05, 0.05), rndOf(I, -0.05, 0.05)]; move = 0.3; hold = rndOf(I, 1.2, 2.6); nz = rndOf(I, -0.04, 0.08); }
	else if (m === 'down') { q = [rndOf(I, -0.08, 0.08), I.act === 'sleeping' ? 0.6 : 0.48]; move = 0.6; hold = rndOf(I, 2, 3.5); }
	else {

		q = randOf(I) < 0.4 ? [rndOf(I, -0.06, 0.06), rndOf(I, -0.06, 0.06)] : diskOf(I, 0.84);
		move = rndOf(I, 0.26, 0.48); hold = rndOf(I, 0.45, 1.2); nz = rndOf(I, -0.38, 0.38);
	}
	g.q0 = [...I.q]; g.q1 = q; g.t0 = t; g.dur = move; g.until = t + move + hold; g.nz = nz;
	const mp = mannerParams(I);
	if (mp) {
		const pace = 1 / mp.tempo;
		if (mp.gaze === 'us') {
			g.q1 = [g.q1[0] * 0.14, g.q1[1] * 0.14];
		} else if (mp.gaze === 'darting' && m !== 'read') {
			const dq = diskOf(I, 0.8);
			g.q1 = [mix(g.q1[0], dq[0], 0.72), mix(g.q1[1], dq[1], 0.72)];
			move = rndOf(I, 0.1, 0.16);
			hold = rndOf(I, 0.28, 0.62);
		} else if (mp.gaze === 'away') {
			const mag = Math.hypot(g.q1[0], g.q1[1]);
			if (mag < 0.38) {
				const ang = rndOf(I, 0, TAU);
				g.q1 = [Math.cos(ang) * 0.68, Math.sin(ang) * 0.44];
			}
		}
		g.dur = Math.max(0.08, move * pace);
		g.until = t + g.dur + hold * pace;
	}
};
const stepGaze = (I, t, dt) => {
	const g = I.gz, A = actOf(I), mp = mannerParams(I);
	let tx, ty;
	if (Array.isArray(I.gazeOverride)) {
		tx = I.gazeOverride[0] + (I.rm ? 0 : 0.008 * Math.sin(t * 0.9));
		ty = I.gazeOverride[1] + (I.rm ? 0 : 0.008 * Math.cos(t * 0.7));
	} else if (I.rm) {
		const box = I.act === 'waiting' && ['glance', 'shoot'].includes(fxOf(I, 'waiting'));
		[tx, ty] = box ? [0, 0.56] : STILL[A.look];
		I.q = [tx, ty];
		I.qVel = [0, 0];
		I.zm = I.v.near;
		return;
	} else {
		if (t >= g.until) plan(I, t);
		const u = eio(clamp((t - g.t0) / g.dur, 0, 1));
		const amp = A.look === 'up' ? 0.045 : A.look === 'ponder' ? 0.03 : A.look === 'read' || A.look === 'focus' ? 0.006 : A.look === 'calm' ? 0.01 : 0.022;
		tx = mix(g.q0[0], g.q1[0], u) + amp * Math.sin(t * 0.83 + 1);
		ty = mix(g.q0[1], g.q1[1], u) + amp * Math.sin(t * 0.61);
		g.nz += dt * (A.look === 'calm' ? 0.006 : 0.02);
	}
	if (mp || Array.isArray(I.gazeOverride)) {
		const W = mp ? mp.bodyW * 1.05 : 14;
		const z = mp ? clamp(mp.bodyZ + 0.14, 0.35, 0.98) : 0.78;
		const qx = [I.q[0], I.qVel[0]];
		const qy = [I.q[1], I.qVel[1]];
		spring(qx, tx, W, z, dt);
		spring(qy, ty, W, z, dt);
		I.q = [clamp(qx[0], -1, 1), clamp(qy[0], -1, 1)];
		I.qVel = [qx[1], qy[1]];
	} else {
		I.q = [tx, ty];
	}
	I.zm += (clamp(I.v.near + (Array.isArray(I.gazeOverride) ? 0 : g.nz), 0, 1) - I.zm) * (I.rm ? 1 : Math.min(1, dt * 4));
};

const rainbow = (c, x, y, v, l, a = 1, rot = 0) => {
	const g = c.createConicGradient(-Math.PI / 2 + rot, x, y);
	for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, hsla(toRed((180 + i * 30) % 360, v.red), 100 * (1 - v.dim * 0.75), l, a));
	return g;
};

const onGlobe = (g, th, f) => {
	const [gx, gy, gz] = g, rho = Math.hypot(gx, gy);
	const u = rho < 1e-4 ? [1, 0, 0] : [(gx * gz) / rho, (gy * gz) / rho, -rho], w = rho < 1e-4 ? [0, 1, 0] : [-gy / rho, gx / rho, 0];
	const ct = Math.cos(th), st = Math.sin(th), cf = Math.cos(f), sf = Math.sin(f);
	return [ct * gx + st * (cf * u[0] + sf * w[0]), ct * gy + st * (cf * u[1] + sf * w[1]), ct * gz + st * (cf * u[2] + sf * w[2])];
};

const globeRing = (c, x, y, R, g, th) => ell(c, x + R * Math.cos(th) * g[0], y + R * Math.cos(th) * g[1], Math.atan2(g[1], g[0]), R * Math.sin(th) * g[2], R * Math.sin(th));

const glowLine = (c, col, core, w, a, minW) => {
	c.strokeStyle = col;
	c.globalAlpha = a * 0.16; c.lineWidth = w * 4.5; c.stroke();
	c.globalAlpha = a * 0.32; c.lineWidth = w * 2.2; c.stroke();
	c.strokeStyle = core; c.globalAlpha = a; c.lineWidth = Math.max(minW, w * 0.55); c.stroke();
	c.globalAlpha = 1;
};

const softGlow = (c, col, R, widths, a) => {
	c.strokeStyle = col;
	for (const [w, k] of widths) { c.globalAlpha = a * k; c.lineWidth = R * w; c.stroke(); }
	c.globalAlpha = 1;
};
const drawGlass = (I, c, x0, y0, R0, t) => {

	const M = smoothBodyMods(I, glassMods(I, t), t), v = I.v, head = I.frame === FRAMES.head, fl = I.fl + M.fl;
	const q = [I.q[0] + M.gx, I.q[1] + M.gy], m = Math.hypot(q[0], q[1]), gz = Math.sqrt(Math.max(0.05, 1 - m * m)), g = [q[0], q[1], gz];

	const s = mix(head ? 0.74 : 0.52, head ? 1.08 : 1.2, I.zm), R = R0 * s;
	const shake = v.red * I.shk * Math.sin(t * 40) * R * 0.025;

	const x = x0 + q[0] * R0 * 0.13 + shake + M.dx * R0, y = y0 + q[1] * R0 * 0.13 + M.dy * R0;

	I.gb = [x - M.dx * R0, y - M.dy * R0, R0];
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.5) * (1 - M.dim), minW = 0.7 * I.dpr;
	I.gc = [x, y, R];

	glassFx(I, c, x, y, R, t, false);
	c.save();
	if (M.sx !== 1 || M.sy !== 1) { c.translate(x, y + R); c.scale(M.sx, M.sy); c.translate(-x, -(y + R)); }
	if (M.sc !== 1) { c.translate(x, y); c.scale(M.sc, M.sc); c.translate(-x, -y); }

	ground(c, x, y, R * 1.08, '3,2,25');
	const body = c.createRadialGradient(x, y, 0, x, y, R);
	body.addColorStop(0, 'rgb(2,2,18)'); body.addColorStop(0.8, 'rgb(4,3,26)'); body.addColorStop(1, 'rgb(8,7,40)');
	c.fillStyle = body; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
	c.save();
	c.globalCompositeOperation = 'lighter';
	const col = rainbow(c, x, y, v, 56, 1, M.rot), core = rainbow(c, x, y, v, 88, 1, M.rot);

	const gF = 0.1 + 0.12 * m, gN = 0.012 + 0.088 * (1 - smooth(0, 0.55, m));
	const ux = m > 1e-3 ? q[0] / m : 0, uy = m > 1e-3 ? q[1] / m : 0, off = ((gF - gN) / 2) * R, r2 = R * (1 - (gF + gN) / 2);
	const bx = x + ux * off, by = y + uy * off;

	c.beginPath(); c.arc(x, y, R, 0, TAU); c.arc(bx, by, r2, 0, TAU);
	c.fillStyle = col; c.globalAlpha = 0.2 * lit; c.fill('evenodd');
	c.beginPath();
	for (let i = 0; i < 150; i++) {
		const a = (i / 150) * TAU, ca = Math.cos(a), sa = Math.sin(a);

		const px = bx + ca * r2, py = by + sa * r2, gap = R - Math.hypot(px - x, py - y);
		if (gap < R * 0.035) continue;
		const ln = 0.35 + 0.65 * Math.abs(Math.sin(i * 2.3));
		c.moveTo(px, py); c.lineTo(px + ca * gap * ln, py + sa * gap * ln);
	}
	c.strokeStyle = col; c.globalAlpha = 0.35 * lit; c.lineWidth = Math.max(minW * 0.6, R * 0.006); c.stroke();

	for (let i = 0; i < 132; i++) {
		const a = (i / 132) * TAU, ca = Math.cos(a), sa = Math.sin(a);
		const px = bx + ca * r2, py = by + sa * r2, gap = R - Math.hypot(px - x, py - y), k = clamp((gap - R * 0.02) / (R * 0.09), 0, 1);
		if (k < 0.05) continue;
		const ln = R * (0.035 + 0.075 * k) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.9)));
		c.beginPath(); c.moveTo(px - ca * R * 0.006, py - sa * R * 0.006); c.lineTo(px - ca * ln, py - sa * ln);
		c.strokeStyle = col; c.globalAlpha = 0.3 * k * lit; c.lineWidth = Math.max(minW * 0.6, R * 0.016); c.stroke();
	}
	c.beginPath(); c.arc(bx, by, r2, 0, TAU);
	softGlow(c, col, R, [[0.1, 0.1], [0.05, 0.2], [0.022, 0.35]], lit * 0.85);
	c.strokeStyle = core; c.globalAlpha = 0.7 * lit; c.lineWidth = Math.max(minW * 0.7, R * 0.007); c.stroke();

	c.beginPath();
	for (let i = 0; i < 180; i++) {
		const a = (i / 180) * TAU + 0.01 * (i % 2), ca = Math.cos(a), sa = Math.sin(a), ln = R * (0.03 + 0.03 * Math.abs(Math.sin(i * 1.7)));
		c.moveTo(x + ca * R * 0.985, y + sa * R * 0.985); c.lineTo(x + ca * (R * 0.985 - ln), y + sa * (R * 0.985 - ln));
	}
	c.strokeStyle = col; c.globalAlpha = 0.07 * lit; c.lineWidth = Math.max(minW * 0.5, R * 0.005); c.stroke();

	const near = 0.65 + 0.45 * I.zm;
	c.beginPath(); c.arc(x, y, R, 0, TAU);
	softGlow(c, col, R, [[0.3, 0.08], [0.17, 0.16], [0.09, 0.3], [0.045, 0.5]], lit * near);
	c.strokeStyle = core; c.globalAlpha = lit * near; c.lineWidth = Math.max(minW, R * 0.013); c.stroke();

	const open = v.pupil * (1 + fl * 0.12) * M.open;
	const th = Math.asin(clamp((0.4 * open) / (s / 0.8), 0.04, 0.66));

	const ap = Math.atan2(q[1], q[0]), hp = 270 + (ap * 180) / Math.PI, pcx = x + R * Math.cos(th) * q[0], pcy = y + R * Math.cos(th) * q[1];

	I.pup = [pcx, pcy, R * Math.sin(th)];
	const side = (l) => {
		const gr = c.createConicGradient(-Math.PI / 2, pcx, pcy);
		for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, hsla(toRed((hp + 40 * Math.sin(-Math.PI / 2 + (i / 12) * TAU - ap) + 720) % 360, v.red), 100 * (1 - v.dim * 0.75), l));
		return gr;
	};
	const wS = smooth(0.03, 0.28, m);

	const round = (Rr, th2) => globeRing(c, x, y, Rr, g, th2);
	const ring = (Rr, th2) => (M.smile > 0.01 ? smileRing(c, x, y, Rr, g, th2, M.smile) : globeRing(c, x, y, Rr, g, th2));
	const pupil = (pc, pk, a) => {

		round(R, th); c.fillStyle = pc; c.globalAlpha = (0.12 + 0.42 * M.smile) * a; c.fill();
		round(R, Math.min(1.5, th + 0.06)); c.fillStyle = pc; c.globalAlpha = (0.06 + 0.2 * M.smile) * a; c.fill();
		c.strokeStyle = pc;
		for (let i = 0; i < 14; i++) {
			round(R, Math.min(1.5, th + 0.015 + i * 0.03)); c.globalAlpha = 0.55 * a * (1 - i / 14) ** 1.5; c.lineWidth = R * 0.05; c.stroke();
		}
		c.beginPath();
		const NF = 90, d1 = 0.1 + 0.25 * Math.min(1, th);
		for (let i = 0; i < NF; i++) {
			const f = (i / NF) * TAU, ln = d1 * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7)));
			const p0 = onGlobe(g, th + 0.02, f), p1 = onGlobe(g, Math.min(1.5, th + ln), f);
			c.moveTo(x + p0[0] * R, y + p0[1] * R); c.lineTo(x + p1[0] * R, y + p1[1] * R);
		}
		c.globalAlpha = 0.2 * a * (1 - M.smile); c.lineWidth = Math.max(minW * 0.5, R * 0.006); c.stroke();

		ring(R * 0.94, th * 0.9);
		softGlow(c, pc, R, [[0.05, 0.25], [0.025, 0.35]], a);
		c.strokeStyle = pk; c.globalAlpha = 0.65 * a; c.lineWidth = Math.max(minW * 0.6, R * 0.007); c.stroke();

		ring(R, th);
		softGlow(c, pc, R, [[0.1, 0.25], [0.05, 0.45], [0.025, 0.6]], a);
		c.strokeStyle = pk; c.globalAlpha = a; c.lineWidth = Math.max(minW, R * 0.016); c.stroke();
	};
	const pl = lit * (1 - M.hide);
	if (wS < 0.99 && pl > 0.001) pupil(col, core, pl * (1 - wS));
	if (wS > 0.01 && pl > 0.001) pupil(side(56), side(88), pl * wS);
	ring(R, th);
	c.strokeStyle = '#ffffff'; c.globalAlpha = 0.6 * pl; c.lineWidth = Math.max(minW * 0.6, R * 0.006); c.stroke();
	c.restore();

	c.save();

	const gr = I.spec.onDark ? 1.2 : 1.02;
	c.beginPath(); c.arc(x, y, R * gr, 0, TAU); c.clip();
	const p = pattern(I, c, 'dither');
	const k = 1 / I.dpr;
	p.setTransform(new DOMMatrix([k * I.dpr, 0, 0, k * I.dpr, I.rm ? 0 : Math.floor(Math.random() * 96), I.rm ? 0 : Math.floor(Math.random() * 96)]));
	c.fillStyle = p; c.globalAlpha = 0.4; c.fillRect(x - R * gr, y - R * gr, R * 2 * gr, R * 2 * gr);
	c.restore();
	c.restore();
	glassFx(I, c, x, y, R, t, true);
};

const RMT = {
	idle: 0, thinking: 1.6, working: 0.55, searching: 0.5, done: 1.4, waiting: 1.2, nudge: 0.15, 'waiting:shoot': 0.6, 'nudge:bounce': 0.18, 'nudge:wiggle': 0.07, 'nudge:knock': 0.07, 'done:twirl': 0.6, 'working:cards': 1.25, 'working:list': 2.9, 'working:window': 2.1, 'working:tray': 1.7,
	'face:thinking:roll': 2.44, 'face:searching:torch': 0.9, 'face:working:steps': 0.6, 'face:done:flare': 0.15, 'face:done:twirl': 0.6, 'face:waiting:nod': 0.25, 'face:nudge:hop': 0.12, 'face:nudge:flare': 0.07, 'face:nudge:wiggle': 0.07,
	'halo:done:burst': 0.15, 'halo:done:flip': 0.34, 'halo:waiting:nod': 0.25, 'halo:nudge:flash': 0.07, 'halo:nudge:wiggle': 0.07,
	'ticks:thinking:back': 2.58, 'ticks:done:fill': 0.85, 'ticks:done:burst': 0.2, 'ticks:waiting:nod': 0.25, 'ticks:nudge:hop': 0.12, 'ticks:nudge:jump': 0.07, 'ticks:nudge:whip': 0.25,
};
const mt = (I, t, a) => {
	if (!I.rm) return I.spec.manner && I.fxU ? (I.fxU[a] ?? 0) : t - I.fxT[a];
	const k = I.spec.kind, f = fxOf(I, a);
	return RMT[k === 'glass' ? a + ':' + f : k + ':' + a + ':' + f] ?? RMT[a];
};

const BEAT = { done: 3.2, waiting: 2.8, nudge: 1.8 };

const hueAt = (dx, dy) => (((180 + (Math.atan2(dx, -dy) * 180) / Math.PI) % 360) + 360) % 360;
const fxCol = (I, h, l, a) => hsla(toRed(h, I.v.red), 100 * (1 - I.v.dim * 0.75), l, a);
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const hump01 = (p) => (p > 0 && p < 1 ? Math.sin(Math.PI * p) : 0);
const backOut = (p) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2;

export const ONCE = { hop: 1.2, surprise: 1.2, happy: 1.9, confused: 2.2 };
const STILL1 = { happy: 0.7, confused: 0.9 };

const oneShot = (I, kind, T0) => {
	const mp = mannerParams(I);
	const u = (nowSec() - T0) * (mp ? mp.tempo : 1);
	return u >= 0 && u < ONCE[kind] ? (I.rm ? STILL1[kind] ?? 0 : u) : -1;
};

const gsparks = (I, t0, n, sp, life) => {
	if (I.rm) return;
	const a0 = rnd(0, TAU), even = n >= 8;
	for (let i = 0; i < n; i++) I.gs.push({ a: even ? a0 + (i / n) * TAU + rnd(-0.15, 0.15) : rnd(0, TAU), sp: sp * rnd(0.7, 1.3), t0, life: life * rnd(0.75, 1.2), sz: rnd(0.022, 0.036) });
};
const stepFx = (I, t, dt) => {
	const b = baseOf(I.act);
	const mp = mannerParams(I);
	const tempo = mp ? mp.tempo : 1;
	if (I.fxU && !I.rm) {
		for (const k of FXK) I.fxU[k] = (I.fxU[k] ?? 0) + dt * tempo;
	}

	for (const k of FXK) I.fw[k] += ((k === b ? 1 : 0) - I.fw[k]) * (I.rm ? 1 : ease(4 * tempo, dt));
	I.gs = I.rm ? [] : I.gs.filter((p) => t - p.t0 < p.life);

	if (I.rm || !BEAT[b]) return;
	const elapsed = I.spec.manner && I.fxU ? (I.fxU[b] ?? 0) : t - I.fxT[b];
	const n = Math.floor(elapsed / BEAT[b]);
	if (n === I.cyc[b]) return;
	I.cyc[b] = n;
	const f = fxOf(I, b);
	if (I.spec.kind !== 'glass') return styleBeat(I, t, b, f, n);
	if (b === 'done') {

		if (f === 'morph') I.rips.push([t + MORPH.snap, 0.8]);
		if (f === 'gather') I.rips.push([t + GATHER.join[1], 0.9]);
	}
	if (b === 'nudge') {
		if (f === 'bounce') { I.rips.push([t + 0.36, 1]); gsparks(I, t + 0.36, 12, 0.55, 0.6); I.fl = Math.max(I.fl, 0.5); }
		if (f === 'wiggle') { I.rips.push([t, 1]); gsparks(I, t + 0.1, 10, 0.5, 0.6); I.fl = Math.max(I.fl, 0.6); }
		if (f === 'knock') { I.rips.push([t + 0.07, 0.9], [t + 0.33, 0.9]); gsparks(I, t + 0.07, 6, 0.45, 0.5); gsparks(I, t + 0.33, 6, 0.45, 0.5); }
	}
	if (b === 'waiting' && f === 'shoot') I.rips.push([t + 0.4, 0.55]);
};

const styleBeat = (I, t, b, f, n) => {
	const halo = I.spec.kind === 'halo';
	if (b === 'nudge') {
		I.rips.push([t, 0.9]); I.fl = Math.max(I.fl, 0.5);
		if (f === 'hop' || f === 'tap') I.hopT = t;
		if (f === 'tap') I.burst = 14;
		if (f === 'flash') { I.fl = 1; I.rips.push([t + 0.25, 0.8]); }
		if (f === 'flare' || f === 'jump') I.rips.push([t + 0.25, 0.7]);
		if (f === 'wiggle' && halo) I.burst = 6;
	}
	if (b === 'done') {
		if (f === 'flare' || f === 'burst') { I.rips.push([t, 1.1], [t + 0.18, 0.8]); I.fl = Math.max(I.fl, 0.8); if (halo) I.burst = 24; }
		if ((f === 'twirl' || f === 'flip') && n > 0) I.rips.push([t + 0.6, 0.7]);
		if (f === 'fill') I.rips.push([t + 1.2, 0.9]);
	}
};

const glassMods = (I, t) => {
	const M = { dx: 0, dy: 0, sx: 1, sy: 1, sc: 1, rot: 0, open: 1, smile: 0, fl: 0, gx: 0, gy: 0, hide: 0, dim: 0 }, w = I.fw;
	const hump = (p) => (p > 0 && p < 1 ? Math.sin(Math.PI * p) : 0);
	if (w.idle > 0.01) {
		const f = fxOf(I, 'idle'), u = mt(I, t, 'idle'), k = w.idle;
		if (f === 'breathe') {

			const b = 0.5 - 0.5 * Math.cos((u * TAU) / 5);
			M.sc *= 1 + k * 0.035 * b; M.fl += k * 0.18 * b; M.open *= 1 + k * 0.08 * b;
		} else if (f === 'blink') {

			const cu = u % 6.5, p = clamp((cu - 5.4) / 0.7, 0, 1), cl = p > 0 && p < 1 ? Math.sin(Math.PI * p) ** 2 : 0;
			M.open *= 1 - k * 0.85 * cl;
		}
	}
	if (w.done > 0.01) {
		const f = fxOf(I, 'done'), u = mt(I, t, 'done'), cu = I.rm ? DONE_STILL[f] : u % BEAT.done, k = w.done;
		if (f === 'swoop') {

			const [ox, oy, p] = swoopAt(cu), [d0, d1] = SWOOP.draw, [b0, b1] = SWOOP.back, sm = smooth(0, SWOOP.go, cu) * (1 - smooth(b0, b1, cu));
			M.sc *= 1 - k * (1 - SWOOP.small) * sm; M.fl += k * 0.3 * sm;
			const [ax, ay] = tickPt(Math.min(1, p + 0.03)), [bx, by] = tickPt(Math.max(0, p - 0.03));
			M.dx += k * ox; M.dy += k * oy;

			const on = I.rm ? 0 : smooth(d0 - 0.1, d0 + 0.05, cu) * (1 - smooth(d1 - 0.05, d1 + 0.15, cu)), bo = on * Math.exp(-(((p - TL[0] / (TL[0] + TL[1])) / 0.07) ** 2));
			M.sy *= 1 - k * 0.1 * bo; M.sx *= 1 + k * 0.07 * bo;

			const l = Math.hypot(ax - bx, ay - by) || 1;
			M.gx += k * on * ((0.5 * (ax - bx)) / l - I.q[0]); M.gy += k * on * ((0.5 * (ay - by)) / l - I.q[1]);
			M.fl += k * 0.5 * Math.exp(-(((cu - d1) / 0.08) ** 2)) * (I.rm ? 0 : 1);
		} else if (f === 'morph') {

			M.hide = Math.max(M.hide, k * smooth(0, 0.15, morphAt(I, cu)));
			M.gx -= k * I.q[0]; M.gy -= k * I.q[1];
			M.dy -= k * 0.08 * hump((cu - MORPH.snap + 0.05) / 0.4);
			if (!I.rm) M.dy += k * 0.05 * nodAt(cu);
			M.fl += k * 0.5 * Math.exp(-(((cu - MORPH.snap) / 0.08) ** 2)) * (I.rm ? 0 : 1);
		} else {

			const G = GATHER, st = I.rm ? 1 : smooth(G.start, G.join[1], cu) * (1 - smooth(G.back[0], G.back[1], cu));
			M.gx -= k * I.q[0]; M.gy -= k * I.q[1];
			M.hide = Math.max(M.hide, k * 0.8 * st); M.dim = Math.max(M.dim, k * 0.55 * st);
			M.sc *= 1 - k * 0.04 * hump((cu - G.start) / 0.6) + k * 0.05 * hump((cu - G.join[1] + 0.05) / 0.35);
			M.fl += k * 0.5 * Math.exp(-(((cu - G.join[1]) / 0.09) ** 2)) * (I.rm ? 0 : 1);
		}
	}
	if (w.waiting > 0.01) {
		const f = fxOf(I, 'waiting'), u = mt(I, t, 'waiting'), cu = u % BEAT.waiting, k = w.waiting;

		M.open *= 1 + k * 0.12 * Math.sin(u * 2.4);
		if (f === 'shoot') {

			const fire = I.rm ? 0.5 : clamp((cu - 0.4) / 0.5, 0, 1);
			M.open *= 1 - k * 0.3 * smooth(0.05, 0.4, cu) * (cu < 0.4 ? 1 : 0) + k * 0.2 * hump01(fire);
			M.fl += k * 0.5 * (cu >= 0.4 ? Math.exp(-(cu - 0.4) * 8) : 0) * (I.rm ? 0 : 1);
		}
	}
	if (w.nudge > 0.01) {
		const f = fxOf(I, 'nudge'), u = mt(I, t, 'nudge'), cu = u % BEAT.nudge, k = w.nudge;
		if (f === 'bounce') {

			const h1 = hump(cu / 0.36), h2 = hump((cu - 0.36) / 0.26);
			const land = Math.exp(-(((cu - 0.36) / 0.045) ** 2)) + 0.6 * Math.exp(-(((cu - 0.62) / 0.04) ** 2)) + 0.5 * Math.exp(-((cu / 0.035) ** 2));
			const fast = cu < 0.36 ? Math.abs(Math.cos((Math.PI * cu) / 0.36)) : 0;
			M.dy -= k * (0.26 * h1 + 0.1 * h2);
			M.sy *= 1 - k * (0.16 * land - 0.08 * fast); M.sx *= 1 + k * (0.12 * land - 0.05 * fast);
			M.open *= 1 + k * 0.3 * Math.exp(-cu * 3); M.gy -= k * 0.12 * h1;
		} else if (f === 'wiggle') {

			const p = cu / 0.85, s = p < 1 ? Math.sin(p * TAU * 3) * (1 - p) : 0;
			M.dx += k * 0.11 * s; M.gx -= k * 0.25 * s;
			M.open *= 1 + k * 0.25 * Math.exp(-cu * 3);
		} else {

			const b1 = Math.exp(-(((cu - 0.07) / 0.055) ** 2)), b2 = Math.exp(-(((cu - 0.33) / 0.055) ** 2));
			M.sc *= 1 + k * 0.14 * (b1 + b2); M.open *= 1 + k * 0.3 * (b1 + b2); M.fl += k * 0.35 * (b1 + b2);
		}
	}

	const hp = oneShot(I, 'happy', I.hapT);
	if (hp >= 0) {
		const f = fxOf(I, 'happy'), s = I.rm ? HAP_STILL[f] : hp, e = I.rm ? 1 : smooth(0, 0.18, hp) * (1 - smooth(1.5, 1.9, hp));
		M.smile = Math.max(M.smile, e);
		if (f === 'sunny') {

			const [gx, gy] = path(S_LOOK, s);
			M.gx += e * (gx - I.q[0]); M.gy += e * (gy - I.q[1]); M.fl += e * 0.15;
			for (const [, , at] of S_LOOK) M.dy -= e * 0.06 * hump((s - at + 0.05) / 0.32);
		} else if (f === 'dance') {

			const sd = Math.sin((Math.PI * s) / DANCE), hop = Math.abs(sd);
			M.dx += e * 0.1 * sd; M.dy -= e * 0.08 * hop; M.sy *= 1 + e * 0.05 * hop; M.sx *= 1 - e * 0.03 * hop;
			M.gx += e * (0.55 * sd - I.q[0]); M.gy += e * (-0.2 - I.q[1]);
		} else {

			const sq = smooth(0, 0.3, s) * (1 - smooth(SQ_POP - 0.05, SQ_POP + 0.05, s));
			M.sc *= 1 - e * 0.13 * sq + e * 0.14 * hump((s - SQ_POP) / 0.4);
			M.dx += e * 0.022 * sq * Math.sin(s * 70) * (I.rm ? 0 : 1);
			M.gx -= e * I.q[0]; M.gy += e * (-0.15 - I.q[1]); M.fl += e * 0.6 * Math.exp(-(((s - SQ_POP) / 0.08) ** 2)) * (I.rm ? 0 : 1);
		}
	}

	const su = oneShot(I, 'surprise', I.surT);
	if (su >= 0) {
		const f = fxOf(I, 'surprise'), s = I.rm ? SUR_STILL[f] : su, k = I.rm ? 1 : 1 - smooth(0.85, 1.2, su);

		const [tx, ty, e1] = SUR[f](s);
		M.gx += k * e1 * (tx - I.q[0]); M.gy += k * e1 * (ty - I.q[1]);
		if (f === 'jump') {

			M.dy -= k * 0.24 * hump01(s / 0.5); M.sc *= 1 - k * 0.12 * hump01(s / 0.6);
			const sq = 0.1 * hump01(s / 0.12) - 0.12 * hump01((s - 0.5) / 0.16);
			M.sy *= 1 + k * sq; M.sx *= 1 - k * sq * 0.7;
			M.open *= 1 + k * 0.7 * smooth(0, 0.06, s); M.fl += k * 0.8 * Math.exp(-s * 7);
		} else if (f === 'pop') {

			M.sc *= 1 + k * (0.24 * hump01(s / 0.34) + 0.035 * Math.sin((s - 0.34) * 26) * Math.exp(-(s - 0.34) * 5) * (s > 0.34 ? 1 : 0));
			M.open *= 1 + k * 0.8 * hump01(s / 0.5); M.fl += k * 1.1 * Math.exp(-(((s - 0.15) / 0.06) ** 2));
		} else {

			const j = hump01((s - 0.38) / 0.32);
			M.dy -= k * 0.1 * j; M.sc *= 1 + k * 0.08 * j;
			M.open *= 1 + k * 0.75 * smooth(0.36, 0.42, s); M.fl += k * 0.8 * Math.exp(-(((s - 0.4) / 0.07) ** 2));
		}
	}

	const cf = oneShot(I, 'confused', I.conT);
	if (cf >= 0) {
		const f = fxOf(I, 'confused'), s = I.rm ? CONF_STILL[f] : cf, e = I.rm ? 1 : smooth(0, 0.18, cf) * (1 - smooth(1.8, 2.2, cf));
		const [gx, gy] = CONF[f](s);
		M.gx += e * (gx - I.q[0]); M.gy += e * (gy - I.q[1]);

		M.dx += 0.05 * e * gx; M.dy += 0.03 * e * gy; M.open *= 1 - 0.3 * e;
	}
	if (w.thinking > 0.01) {

		const side = I.q[0] >= 0 ? 1 : -1;
		M.dx -= w.thinking * side * 0.12; M.dy += w.thinking * 0.1;
	}
	if (w.working > 0.01) {
		const u = mt(I, t, 'working'), k = w.working;
		M.dy += k * 0.04;
		M.gx += k * Math.sin(u * 2.1) * 0.28;
		M.gy += k * (-0.32 + Math.cos(u * 1.7) * 0.12);
		M.fl += k * (0.14 + 0.1 * Math.sin(u * 4.2)) * (I.rm ? 0 : 1);
	}

	if (w.searching > 0.01 && fxOf(I, 'searching') === 'lens') M.open *= 1 + w.searching * 0.28;
	applyLayeredMods(I, M, t, true);
	return M;
};

const smileRing = (c, x, y, R, g, th, sm) => {
	const cx = x + R * Math.cos(th) * g[0], cy = y + R * Math.cos(th) * g[1], rot = Math.atan2(g[1], g[0]);
	const a = R * Math.sin(th) * g[2], b = R * Math.sin(th), cr = Math.cos(rot), sr = Math.sin(rot);
	c.beginPath();
	for (let i = 0; i <= 48; i++) {
		const s = (i / 48) * TAU, lx = a * Math.cos(s), ly = b * Math.sin(s), X = lx * cr - ly * sr, Y = lx * sr + ly * cr;
		const py = cy + Y * (Y > 0 ? 1 - 1.72 * sm : 1) - sm * b * 0.12;
		if (i) c.lineTo(cx + X, py); else c.moveTo(cx + X, py);
	}
	c.closePath();
};

const glint = (I, c, x, y, r, h, a) => {
	if (a < 0.01 || r < 0.2) return;
	const dk = I.spec.onDark, g = c.createRadialGradient(x, y, 0, x, y, r * 3);
	g.addColorStop(0, fxCol(I, h, dk ? 92 : 45, a)); g.addColorStop(0.3, fxCol(I, h, dk ? 62 : 48, a * 0.6)); g.addColorStop(1, fxCol(I, h, 55, 0));
	c.globalCompositeOperation = dk ? 'lighter' : 'source-over'; c.globalAlpha = 1;
	c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, TAU); c.fill();
};

const star = (I, c, x, y, r, h, a) => {
	if (a < 0.01 || r < 0.3) return;
	glint(I, c, x, y, r * 0.4, h, a);
	c.fillStyle = fxCol(I, h, I.spec.onDark ? 88 : 45, a);
	c.beginPath(); c.moveTo(x, y - r);
	c.quadraticCurveTo(x, y, x + r * 0.8, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r * 0.8, y); c.quadraticCurveTo(x, y, x, y - r);
	c.fill();
};

const THINK = (I) => I.spec.onDark
	? { fill: '#2a3243', edge: '#8b97aa', dot: '#94a3b8', idea: '#fbbf24', line: '#64748b' }
	: { fill: '#ffffff', edge: '#aab4c3', dot: '#94a3b8', idea: '#d97706', line: '#aab4c3' };

const bubble = (I, c, x, y, r, a) => {
	if (a < 0.01 || r < 0.3) return;
	const T = THINK(I);
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
	c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = T.fill; c.fill();
	c.strokeStyle = T.edge; c.lineWidth = Math.max(0.8 * I.dpr, r * 0.1); c.stroke();
	c.restore();
};

const dot = (I, c, x, y, r, a) => {
	if (a < 0.01 || r < 0.2) return;
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
	c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = THINK(I).dot; c.fill();
	c.restore();
};

const idea = (I, c, x, y, r, a) => {
	if (a < 0.01 || r < 0.3) return;
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.fillStyle = THINK(I).idea;
	c.beginPath(); c.moveTo(x, y - r);
	c.quadraticCurveTo(x, y, x + r * 0.8, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r * 0.8, y); c.quadraticCurveTo(x, y, x, y - r);
	c.fill();
	c.restore();
};

const PUFF = [[0, 0, 0.62], [-0.6, 0.12, 0.42], [-0.3, -0.36, 0.48], [0.22, -0.4, 0.5], [0.62, -0.02, 0.44], [0.3, 0.34, 0.4], [-0.22, 0.36, 0.4]];
const cloud = (I, c, x, y, r, t, a) => {
	if (a < 0.01 || r < 0.5) return;
	const T = THINK(I), at = (p, i) => [x + p[0] * r * 1.25, y + p[1] * r, p[2] * r * (1 + 0.04 * Math.sin(t * 1.6 + i * 1.9))];
	const all = () => { c.beginPath(); PUFF.forEach((p, i) => { const [px, py, pr] = at(p, i); c.moveTo(px + pr, py); c.arc(px, py, pr, 0, TAU); }); };
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
	all(); c.strokeStyle = T.edge; c.lineWidth = 2 * Math.max(0.8 * I.dpr, r * 0.045); c.stroke();
	all(); c.fillStyle = T.fill; c.fill();
	c.restore();
};

const qmark = (I, c, x, y, s, a, rot) => {
	if (a < 0.01 || s < 1) return;

	const dk = I.spec.onDark, minW = 0.6 * I.dpr, col = dk ? `rgba(251,191,36,${a.toFixed(3)})` : `rgba(217,119,6,${a.toFixed(3)})`;
	c.save(); c.translate(x, y); c.rotate(rot); c.lineCap = 'round'; c.lineJoin = 'round';
	c.globalCompositeOperation = 'source-over';
	const path = () => {
		c.beginPath(); c.arc(0, -s * 0.24, s * 0.22, Math.PI, Math.PI * 2.32);
		c.quadraticCurveTo(0, s * 0.02, 0, s * 0.14);
	};
	if (dk) { path(); c.strokeStyle = `rgba(251,191,36,${(a * 0.22).toFixed(3)})`; c.lineWidth = Math.max(minW * 3, s * 0.24); c.stroke(); }
	path(); c.strokeStyle = col; c.lineWidth = Math.max(minW * 1.5, s * 0.11); c.stroke();
	c.beginPath(); c.arc(0, s * 0.32, Math.max(minW, s * 0.075), 0, TAU); c.fillStyle = col; c.fill();
	c.restore();
};

const MAT = {
	steel: ['#f1f4f8', '#8d98a7', '#3f4855'],
	grip: ['#5b6474', '#20252e', '#0d1016'],
};

const solid = (I, c, path, x, y, r, mat, a, rule = 'evenodd') => {
	if (a < 0.01 || r < 0.5) return;
	const [hi, lo, edge] = MAT[mat], dk = I.spec.onDark, minW = 0.6 * I.dpr;
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.lineJoin = 'round'; c.lineCap = 'round';
	const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
	g.addColorStop(0, hi); g.addColorStop(0.42, hi); g.addColorStop(0.58, lo); g.addColorStop(1, lo);
	path(); c.fillStyle = g; c.fill(rule);
	c.strokeStyle = dk ? 'rgba(226,232,240,0.6)' : edge; c.lineWidth = Math.max(minW, r * 0.06); c.stroke();
	c.restore();
};

const flat = (I) => I.spec.onDark
	? { tile: '#1e2535', edge: '#475569', ink: '#cbd5e1', mid: '#64748b', soft: '#334155', go: '#60a5fa', ok: '#4ade80' }
	: { tile: '#ffffff', edge: '#d6dae1', ink: '#334155', mid: '#94a3b8', soft: '#e2e8f0', go: '#2563eb', ok: '#16a34a' };

const card = (I, c, x, y, w, h, r, a) => {
	if (a < 0.01) return;
	const F = flat(I);
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
	c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = F.tile; c.fill();
	c.strokeStyle = F.edge; c.lineWidth = Math.max(0.8 * I.dpr, Math.min(w, h) * 0.02); c.stroke();
	c.restore();
};

const bar = (c, x, y, w, h, col, a) => {
	if (a < 0.01 || w < 0.5) return;
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.fillStyle = col;
	c.beginPath(); c.roundRect(x, y - h / 2, Math.max(h, w), h, h / 2); c.fill();
	c.restore();
};

const lines = (I, c, x, y, s, L, col, a, lw = 0.11) => {
	const h = s / 2;
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.strokeStyle = col; c.lineWidth = Math.max(0.9 * I.dpr, s * lw); c.lineCap = 'round'; c.lineJoin = 'round';
	c.beginPath();
	for (const P of L) P.forEach(([u, v], i) => (i ? c.lineTo(x + u * h, y + v * h) : c.moveTo(x + u * h, y + v * h)));
	c.stroke();
	c.restore();
};

const frame = (I, c, x, y, s, w, h, r, col, a, lw = 0.1) => {
	const k = s / 2;
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.strokeStyle = col; c.lineWidth = Math.max(0.9 * I.dpr, s * lw);
	c.beginPath(); c.roundRect(x - k * w, y - k * h, k * w * 2, k * h * 2, k * r); c.stroke();
	c.restore();
};

const toolSign = (I, c, i, x, y, s, col, a) => {
	if (a < 0.01) return;
	if (i === 0) lines(I, c, x, y, s, [[[-0.35, -0.5], [-0.9, 0], [-0.35, 0.5]], [[0.35, -0.5], [0.9, 0], [0.35, 0.5]], [[0.18, -0.68], [-0.18, 0.68]]], col, a);
	else if (i === 1) {
		lines(I, c, x, y, s, [[[0.27, 0.27], [0.8, 0.8]]], col, a);
		c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = Math.max(0.9 * I.dpr, s * 0.11);
		c.beginPath(); c.arc(x - s * 0.06, y - s * 0.06, s * 0.26, 0, TAU); c.stroke(); c.restore();
	} else if (i === 2) {
		frame(I, c, x, y, s, 0.85, 0.7, 0.18, col, a);
		lines(I, c, x, y, s, [[[-0.85, -0.22], [0.85, -0.22]], [[-0.85, 0.24], [0.85, 0.24]], [[-0.2, -0.7], [-0.2, 0.7]]], col, a, 0.08);
	} else {
		frame(I, c, x, y, s, 0.9, 0.72, 0.2, col, a);
		lines(I, c, x, y, s, [[[-0.5, -0.28], [-0.15, 0], [-0.5, 0.28]], [[0.05, 0.32], [0.5, 0.32]]], col, a);
	}
};

const check = (I, c, x, y, r, col, a) => lines(I, c, x, y, r * 2, [[[-0.55, 0.02], [-0.15, 0.4], [0.55, -0.38]]], col, a, 0.16);

const spinner = (I, c, x, y, r, rot, col, a) => {
	if (a < 0.01) return;
	c.save(); c.globalCompositeOperation = 'source-over'; c.strokeStyle = col; c.lineWidth = Math.max(0.9 * I.dpr, r * 0.3); c.lineCap = 'round';
	c.globalAlpha = a * 0.25; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
	c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, rot, rot + 1.9); c.stroke();
	c.restore();
};

const badge = (I, c, x, y, r, a) => {
	if (a < 0.01 || r < 0.5) return;
	const F = flat(I);
	c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.fillStyle = F.ok; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
	check(I, c, x, y, r * 0.62, F.tile, a);
};

const link = (I, c, x0, y0, x1, y1, R, run, go, a) => {
	if (a < 0.01 || x1 - x0 < 2) return;
	const F = flat(I);
	c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a * (0.55 + 0.45 * go); c.strokeStyle = go > 0.5 ? F.go : F.mid;
	c.lineWidth = Math.max(0.9 * I.dpr, R * 0.025); c.lineCap = 'round';
	c.setLineDash([R * 0.02, R * 0.09]); c.lineDashOffset = -run * R * 0.5;
	c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
	c.restore();
};

const CARD_T = 2.4;
const cardsAt = (u) => { const uu = Math.max(0, u), n = Math.floor(uu / CARD_T); return { i: n % 3, p: uu - n * CARD_T }; };
const cardsSet = (I, c, x, y, R, u, k) => {
	const dk = !!I.spec.onDark;
	const minW = Math.max(1.1 * I.dpr, R * 0.022);
	const cw = c.canvas?.width || 0;
	const ch = c.canvas?.height || 0;
	const hasNorth = !!(I.stage && I.stage.northBias > 0.35 && y > R * 1.65);

	c.save();
	c.globalCompositeOperation = dk ? 'lighter' : 'source-over';
	c.lineCap = 'round';

	const rings = [
		{ tilt: -0.34, rx: R * 1.24, ry: R * 0.44, speed: 2.35, phase: 0, hue: 195 },
		{ tilt: 0.42, rx: R * 1.18, ry: R * 0.38, speed: -1.85, phase: 2.1, hue: 295 },
	];
	for (const rg of rings) {
		c.save();
		c.translate(x, y);
		c.rotate(rg.tilt + Math.sin(u * 0.7 + rg.phase) * 0.08);
		const a0 = u * rg.speed + rg.phase;
		c.strokeStyle = fxCol(I, rg.hue, dk ? 68 : 42, k * (dk ? 0.46 : 0.38));
		c.lineWidth = Math.max(minW, R * 0.028);
		c.beginPath();
		c.ellipse(0, 0, rg.rx, rg.ry, 0, a0, a0 + Math.PI * 1.28);
		c.stroke();

		c.strokeStyle = fxCol(I, (rg.hue + 48) % 360, dk ? 82 : 48, k * (dk ? 0.78 : 0.64));
		c.lineWidth = Math.max(minW * 1.15, R * 0.036);
		c.beginPath();
		c.ellipse(0, 0, rg.rx, rg.ry, 0, a0 + Math.PI * 0.85, a0 + Math.PI * 1.28);
		c.stroke();

		const nx = Math.cos(a0 + Math.PI * 1.28) * rg.rx;
		const ny = Math.sin(a0 + Math.PI * 1.28) * rg.ry;
		c.fillStyle = dk ? `rgba(255,255,255,${(k * 0.95).toFixed(3)})` : fxCol(I, rg.hue, 36, k * 0.92);
		c.beginPath();
		c.arc(nx, ny, Math.max(1.8 * I.dpr, R * 0.072), 0, TAU);
		c.fill();
		c.restore();
	}

	const sparkCount = hasNorth ? 5 : 3;
	const riseMax = hasNorth ? Math.min(R * 1.55, y - R * 0.42) : R * 0.55;
	for (let i = 0; i < sparkCount; i++) {
		const ph = I.rm ? (i + 0.35) / sparkCount : (((u * 0.68 + i / sparkCount) % 1) + 1) % 1;
		const fade = Math.sin(ph * Math.PI);
		if (fade < 0.05) continue;
		const spread = (hash(i, 19) - 0.5) * R * (hasNorth ? 0.85 : 1.1);
		const sx = x + spread * (0.45 + 0.55 * ph) + Math.sin(ph * TAU + i * 1.7) * R * 0.1;
		const sy = y - R * 0.92 - riseMax * ph;
		const mx = R * 0.14 + 4;
		const px = cw ? clamp(sx, mx, cw - mx) : sx;
		const py = ch ? clamp(sy, mx, ch - mx) : sy;
		const sz = R * (0.065 + 0.075 * fade);
		star(I, c, px, py, sz, (190 + i * 52 + u * 40) % 360, k * fade * 0.9);
	}
	c.restore();
};

const LIST_T = 4.2, LIST_I = [1, 0, 2], LIST_W = [0.46, 0.32, 0.4];

const listAt = (u) => { const p = Math.max(0, u) % LIST_T, r = clamp(p - 0.2, 0, 2), n = Math.floor(r); return { p, n: Math.min(2, n), s: Math.max(0, n - 1 + smooth(0, 0.2, r - n)) }; };
const listSet = (I, c, x, y, R, u, k) => {
	const F = flat(I), { p, n } = listAt(u), w = R * 1.38, rh = R * 0.4, pad = R * 0.07, h = rh * 3 + pad * 2;
	const cw = c.canvas?.width || 0;
	const L = Math.min(x + R * 1.24, cw ? cw - w - R * 0.14 : Infinity), T = y - R * 0.08 - h / 2;
	const clr = 1 - smooth(3.85, 4.2, p);
	card(I, c, L, T, w, h, R * 0.14, k);
	link(I, c, x + R * 1.08, y - R * 0.04, L - R * 0.08, T + pad + rh * (n + 0.5), R, u, p < 3.05 ? 1 : 0, k * clr);
	for (let j = 0; j < 3; j++) {
		const t0 = 0.2 + j, e = smooth(t0, t0 + 0.22, p) * clr, a = k * e, yy = T + pad + rh * (j + 0.5), ox = (1 - e) * R * 0.12;
		if (a < 0.01) continue;
		if (j) { c.save(); c.globalAlpha = a; c.strokeStyle = F.edge; c.lineWidth = Math.max(0.8 * I.dpr, R * 0.012); c.beginPath(); c.moveTo(L + pad, yy - rh / 2); c.lineTo(L + w - pad, yy - rh / 2); c.stroke(); c.restore(); }
		toolSign(I, c, LIST_I[j], L + pad + rh * 0.4 + ox, yy, rh * 0.42, F.ink, a);
		bar(c, L + pad + rh * 0.85 + ox, yy, w * LIST_W[j], Math.max(1.2 * I.dpr, rh * 0.16), F.mid, a);
		const sx = L + w - pad - rh * 0.38, sr = rh * 0.2;
		if (p >= t0 + 0.85) badge(I, c, sx, yy, sr * 1.25 * Math.max(0, backOut(clamp((p - t0 - 0.85) / 0.22, 0, 1))), a);
		else spinner(I, c, sx, yy, sr, p * 7, F.go, a);
	}
};

const WIN_T = 4, WIN_L = [[[0, 0.2, 'go'], [0.25, 0.42, 'ink']], [[0.1, 0.32, 'ink'], [0.47, 0.22, 'mid']], [[0.1, 0.16, 'go'], [0.31, 0.46, 'ink']], [[0, 0.12, 'ink']]];

const winAt = (u) => {
	const p = Math.max(0, u) % WIN_T, j = clamp(Math.floor((p - 0.3) / 0.7), 0, 3), q = clamp((p - 0.3 - j * 0.7) / 0.6, 0, 1), ln = WIN_L[j], end = ln[ln.length - 1];
	return { p, j, cx: ln[0][0] + q * (end[0] + end[1] - ln[0][0]) };
};
const windowSet = (I, c, x, y, R, u, k) => {
	const F = flat(I), { p, j, cx } = winAt(u), w = R * 1.38, h = R * 1.2;
	const canvasW = c.canvas?.width || 0;
	const L = Math.min(x + R * 1.24, canvasW ? canvasW - w - R * 0.14 : Infinity), T = y - R * 0.08 - h / 2, tb = R * 0.24, pad = R * 0.14, lh = R * 0.22;
	const clr = 1 - smooth(3.65, 4, p), cw = w - pad * 2, lineY = (i) => T + tb + pad + lh * (i + 0.3);
	link(I, c, x + R * 1.08, y - R * 0.04, L - R * 0.08, lineY(j), R, u, p < 3.1 ? 1 : 0, k);
	card(I, c, L, T, w, h, R * 0.12, k);
	c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = k; c.strokeStyle = F.edge; c.lineWidth = Math.max(0.8 * I.dpr, R * 0.012);
	c.beginPath(); c.moveTo(L, T + tb); c.lineTo(L + w, T + tb); c.stroke();
	['#f87171', '#fbbf24', '#4ade80'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(L + R * 0.14 + i * R * 0.13, T + tb / 2, R * 0.04, 0, TAU); c.fill(); });
	c.restore();
	for (let i = 0; i <= j; i++) {
		const upto = i < j ? 2 : cx;
		for (const [s0, len, ink] of WIN_L[i]) if (upto > s0) bar(c, L + pad + s0 * cw, lineY(i), Math.min(len, upto - s0) * cw, Math.max(1.2 * I.dpr, lh * 0.36), F[ink], k * clr);
	}

	const on = p > 3.1 ? (Math.floor(p * 3) % 2 ? 0 : 1) : 1;
	c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = k * clr * on; c.fillStyle = F.ink;
	c.fillRect(L + pad + cx * cw + R * 0.03, lineY(j) - lh * 0.32, Math.max(I.dpr, R * 0.025), lh * 0.64);
	c.restore();
};

const TRAY_T = 1.2, TRAY_O = [0, 1, 3, 2];

const trayAt = (u) => {
	const p = Math.max(0, u) % (TRAY_T * 4), n = Math.min(3, Math.floor(p / TRAY_T)), q = (p - n * TRAY_T) / TRAY_T;
	const cr = (i) => [i % 2, Math.floor(i / 2)], a = cr(TRAY_O[n]), b = cr(TRAY_O[Math.max(0, n - 1)]), m = n ? smooth(0, 0.15, q) : 1;
	return { p, n, q, s: [b[0] + (a[0] - b[0]) * m, b[1] + (a[1] - b[1]) * m] };
};
const traySet = (I, c, x, y, R, u, k) => {
	const F = flat(I), { p, n, q } = trayAt(u), ts = R * 0.62, gap = R * 0.12;
	const cw = c.canvas?.width || 0;
	const L = Math.min(x + R * 1.24, cw ? cw - (ts * 2 + gap) - R * 0.16 : Infinity), T = y - R * 0.08 - (ts * 2 + gap) / 2;
	const clr = 1 - smooth(4.5, 4.8, p), at = (i) => [L + (i % 2) * (ts + gap), T + Math.floor(i / 2) * (ts + gap)], act = TRAY_O[n];
	link(I, c, x + R * 1.08, y - R * 0.04, L - R * 0.08, at(act)[1] + ts / 2, R, u, q < 0.75 ? 1 : 0, k * clr);
	for (let i = 0; i < 4; i++) {
		const [tx, ty] = at(i), o = TRAY_O.indexOf(i), done = (o < n || (o === n && q >= 0.75)) && clr > 0.01, on = o === n && clr > 0.01;
		card(I, c, tx, ty, ts, ts, ts * 0.18, k);
		if (on) {
			c.save(); c.globalAlpha = k * clr; c.globalCompositeOperation = 'source-over'; c.strokeStyle = done ? F.ok : F.go; c.lineWidth = Math.max(1.2 * I.dpr, ts * 0.045);
			c.beginPath(); c.roundRect(tx, ty, ts, ts, ts * 0.18); c.stroke(); c.restore();
		}
		toolSign(I, c, i, tx + ts / 2, ty + ts * 0.44, ts * 0.42, on || done ? F.ink : F.mid, k);
		const bw = ts * 0.56, bh = Math.max(1.2 * I.dpr, ts * 0.07), bx = tx + (ts - bw) / 2, by = ty + ts * 0.8;
		bar(c, bx, by, bw, bh, F.soft, k);
		bar(c, bx, by, bw * (done ? 1 : on ? clamp(q / 0.75, 0, 1) : 0), bh, done ? F.ok : F.go, k * clr);
		if (done) badge(I, c, tx + ts - ts * 0.04, ty + ts * 0.04, ts * 0.17 * (o === n ? Math.max(0, backOut(clamp((q - 0.75) / 0.2, 0, 1))) : 1), k * clr);
	}
};

const workLook = (f, u) => {
	if (f === 'tray') {
		const { q, s } = trayAt(u);
		return [0.36 + s[0] * 0.24, -0.5 + s[1] * 0.36, q >= 0.75 ? 0.22 * Math.exp(-(q - 0.75) * TRAY_T * 9) : 0];
	}
	if (f === 'cards') {
		const { p } = cardsAt(u);
		return [0.5, -0.32, p >= 1.6 ? 0.25 * Math.exp(-(p - 1.6) * 8) : 0];
	}
	if (f === 'list') {
		const { p, s } = listAt(u), dn = p - 1.05 - Math.floor(p - 1.05);
		return [0.42, -0.54 + s * 0.24, p >= 1.05 && p < 3.4 && dn < 0.3 ? 0.2 * Math.exp(-dn * 10) : 0];
	}
	const { j, cx } = winAt(u);
	return [0.22 + 0.36 * cx, -0.42 + j * 0.1, 0];
};

const MOVE = 0.16;
const path = (stops, s) => {
	let p = [0, 0];
	for (const [gx, gy, at] of stops) {
		if (s < at - MOVE) return p;
		if (s < at) { const u = eio((s - (at - MOVE)) / MOVE); return [mix(p[0], gx, u), mix(p[1], gy, u)]; }
		p = [gx, gy];
	}
	return p;
};

const C_LOOK = [[0.58, -0.42, 0.14], [-0.6, -0.32, 0.62], [0.62, 0.08, 1.08], [-0.5, 0.48, 1.5]], C_LOOK_S = [0.5, 0.42, 0.36, 0.46];
const C_POP = [[0.5, -0.5, 0.2], [-0.52, -0.42, 1.02]];
const trailAt = (s) => { const a = -clamp((s - 0.1) / 1.75, 0, 1) * TAU * 0.9; return [0.6 * Math.cos(a) * smooth(0, 0.15, s), 0.52 * Math.sin(a) * smooth(0, 0.15, s)]; };
const C_TRAIL = [0.26, 0.5, 0.74, 0.98, 1.22, 1.46, 1.7];
const CONF = { look: (s) => path(C_LOOK, s), trail: trailAt, pop: (s) => path(C_POP, s) };

const CONF_STILL = { look: 0.95, trail: 1.05, pop: 0.85 };

const SUR = {
	jump: (s) => [0.32, -0.34, smooth(0, 0.06, s)],
	pop: (s) => [0, 0, smooth(0, 0.06, s)],
	double: (s) => (s < 0.3 ? [0.62, 0.1, smooth(0, 0.16, s)] : [0, -0.04, 1]),
};
const SUR_STILL = { jump: 0.4, pop: 0.34, double: 0.72 };

const SUR_JUMP = [[-0.62, 0.66, 0.03], [-1.08, 0.48, 0.09], [-0.18, 0.48, 0.13]];
const SUR_POP = [[-Math.PI / 2, 0.54], [-Math.PI / 2 - 0.62, 0.46], [-Math.PI / 2 + 0.62, 0.46], [-Math.PI / 2 - 1.3, 0.38], [-Math.PI / 2 + 1.3, 0.38], [Math.PI / 2 - 0.9, 0.32], [Math.PI / 2 + 0.9, 0.32]];
const SUR_DBL = [[0.86, -0.92, 0.64, 0.36], [1.22, -0.6, 0.5, 0.42], [1.32, -0.18, 0.38, 0.48]];

const bang = (I, c, x, y, s, a, rot) => {
	if (a < 0.01 || s < 1) return;
	const dk = I.spec.onDark, minW = 0.6 * I.dpr, col = dk ? `rgba(251,113,133,${a.toFixed(3)})` : `rgba(225,29,72,${a.toFixed(3)})`;
	c.save(); c.translate(x, y); c.rotate(rot); c.globalCompositeOperation = 'source-over';
	const w = Math.max(minW * 1.6, s * 0.15);
	c.beginPath(); c.moveTo(-w / 2, -s * 0.46); c.lineTo(w / 2, -s * 0.46); c.lineTo(w * 0.2, s * 0.14); c.lineTo(-w * 0.2, s * 0.14); c.closePath();
	if (dk) { c.shadowColor = `rgba(251,113,133,${(a * 0.6).toFixed(3)})`; c.shadowBlur = s * 0.25; }
	c.fillStyle = col; c.fill();
	c.beginPath(); c.arc(0, s * 0.33, Math.max(minW, w * 0.55), 0, TAU); c.fill();
	c.restore();
};

const whoosh = (I, c, x, y, R, a, al) => {
	if (al < 0.01) return;
	const dk = I.spec.onDark, minW = 0.6 * I.dpr;
	c.save(); c.globalCompositeOperation = 'source-over'; c.lineCap = 'round';
	c.strokeStyle = dk ? `rgba(251,113,133,${al.toFixed(3)})` : `rgba(225,29,72,${al.toFixed(3)})`; c.lineWidth = Math.max(minW * 1.4, R * 0.045);
	for (const d of [-0.42, 0, 0.42]) {
		const b = a + d, r0 = R * (1.2 + (d ? 0.04 : 0)), r1 = R * (1.48 - (d ? 0.06 : 0));
		c.beginPath(); c.moveTo(x + Math.cos(b) * r0, y + Math.sin(b) * r0); c.lineTo(x + Math.cos(b) * r1, y + Math.sin(b) * r1); c.stroke();
	}
	c.restore();
};

const TICK = [[-0.5, 0.02], [-0.14, 0.36], [0.55, -0.42]];
const TL = [Math.hypot(TICK[1][0] - TICK[0][0], TICK[1][1] - TICK[0][1]), Math.hypot(TICK[2][0] - TICK[1][0], TICK[2][1] - TICK[1][1])];
const tickPt = (p) => {
	const d = clamp(p, 0, 1) * (TL[0] + TL[1]);
	if (d <= TL[0]) { const u = d / TL[0]; return [mix(TICK[0][0], TICK[1][0], u), mix(TICK[0][1], TICK[1][1], u)]; }
	const u = (d - TL[0]) / TL[1]; return [mix(TICK[1][0], TICK[2][0], u), mix(TICK[1][1], TICK[2][1], u)];
};

const tickPath = (c, X, Y, S, p) => {
	c.beginPath(); c.moveTo(X + TICK[0][0] * S, Y + TICK[0][1] * S);
	if (p * (TL[0] + TL[1]) > TL[0]) c.lineTo(X + TICK[1][0] * S, Y + TICK[1][1] * S);
	const [ex, ey] = tickPt(p); c.lineTo(X + ex * S, Y + ey * S);
};

const SWOOP = { size: 1.0, off: [-0.12, 0.1], small: 0.42, go: 0.3, draw: [0.3, 0.9], over: 0.42, flick: 0.3, back: [2.2, 2.7], fade: [2.05, 2.6] };
const MORPH = { open: [0.2, 1.05], snap: 1.05, close: [2.4, 2.95], size: 0.7, nods: [1.4, 1.75], blink: 2.05 };

const nodAt = (cu) => MORPH.nods.reduce((v, at) => v + hump01((cu - at) / 0.32), 0);
const blinkAt = (cu) => { const p = (cu - MORPH.blink) / 0.22; return p > 0 && p < 1 ? Math.sin(Math.PI * p) ** 2 : 0; };
const GATHER = { n: 13, start: 0.12, gap: 0.03, fly: 0.45, join: [0.78, 0.98], back: [2.35, 2.9], size: 1.4 };
const DONE_STILL = { swoop: 1.7, morph: 1.6, gather: 1.6 };

const swoopAt = (cu) => {
	const [d0, d1] = SWOOP.draw, [b0, b1] = SWOOP.back, S = SWOOP.size, [fx, fy] = SWOOP.off, P0 = tickPt(0), P1 = tickPt(1);
	if (cu < d0) { const u = eio(clamp(cu / SWOOP.go, 0, 1)); return [(P0[0] * S + fx) * u, (P0[1] * S + fy) * u, 0]; }
	if (cu < d1) { const p = eio((cu - d0) / (d1 - d0)), [px, py] = tickPt(p); return [px * S + fx, py * S + fy, p]; }

	const o = SWOOP.over * (1 - (1 - clamp((cu - d1) / SWOOP.flick, 0, 1)) ** 3), ex = P1[0] * S + fx + ((TICK[2][0] - TICK[1][0]) / TL[1]) * o, ey = P1[1] * S + fy + ((TICK[2][1] - TICK[1][1]) / TL[1]) * o;
	const u = eio(clamp((cu - b0) / (b1 - b0), 0, 1)); return [ex * (1 - u), ey * (1 - u), 1];
};

const morphAt = (I, cu) => {
	if (I.rm) return 1;
	const [o0, o1] = MORPH.open, [c0, c1] = MORPH.close;
	return cu < c0 ? eio(clamp((cu - o0) / (o1 - o0), 0, 1)) : 1 - eio(clamp((cu - c0) / (c1 - c0), 0, 1));
};

const gatherAt = (I, i, cu, x, y, R) => {
	const G = GATHER, a = (i / G.n) * TAU - Math.PI / 2 + 0.25, [tx, ty] = tickPt(i / (G.n - 1)), t0 = G.start + i * G.gap;
	const f = I.rm ? 1 : cu < G.back[0] ? eio(clamp((cu - t0) / G.fly, 0, 1)) : 1 - eio(clamp((cu - G.back[0] - 0.1 - i * 0.012) / 0.3, 0, 1));
	const sx = x + Math.cos(a) * R, sy = y + Math.sin(a) * R, cx = x + Math.cos(a) * R * 1.18, cy = y + Math.sin(a) * R * 1.18;
	const ex = x + tx * R * G.size, ey = y + R * 0.03 + ty * R * G.size, m = 1 - f;
	return [m * m * sx + 2 * m * f * cx + f * f * ex, m * m * sy + 2 * m * f * cy + f * f * ey, f, a];
};

const S_LOOK = [[-0.5, -0.42, 0.18], [0.52, -0.4, 0.75], [0, -0.55, 1.3]];
const DANCE = 0.5, SQ_POP = 0.62, SQ_BITS = 36;
const D_NOTES = [[0.22, 1, 1, 0.8], [0.4, 1, 0.8, 1.5], [0.72, -1, 1, 0.8], [0.9, -1, 0.8, 1.5], [1.22, 1, 1, 0.8], [1.4, 1, 0.8, 1.5]];

const edgeIn = (c, px, py, r) => {
	const m = c.getTransform(), X = m.a * px + m.c * py + m.e, Y = m.b * px + m.d * py + m.f;
	return Math.min(X, Y, c.canvas.width - X, c.canvas.height - Y) / (Math.hypot(m.a, m.b) || 1) - r;
};
const HAP_STILL = { sunny: 0.95, dance: 0.8, squeeze: 0.95 };
const CONFETTI = { dark: ['244,114,182', '250,204,21', '34,211,238', '163,230,53', '167,139,250', '251,146,60'], light: ['219,39,119', '202,138,4', '8,145,178', '101,163,13', '124,58,237', '234,88,12'] };

const pink = (I, a) => (I.spec.onDark ? `rgba(244,114,182,${a.toFixed(3)})` : `rgba(219,39,119,${a.toFixed(3)})`);

const note = (I, c, x, y, s, a, rot) => {
	if (a < 0.01 || s < 1) return;
	c.save(); c.translate(x, y); c.rotate(rot); c.globalCompositeOperation = 'source-over';
	if (I.spec.onDark) { c.shadowColor = pink(I, a * 0.6); c.shadowBlur = s * 0.25; }
	c.fillStyle = c.strokeStyle = pink(I, a); c.lineCap = 'round';
	c.beginPath(); c.ellipse(-s * 0.12, s * 0.3, s * 0.18, s * 0.13, -0.45, 0, TAU); c.fill();
	c.lineWidth = Math.max(I.dpr, s * 0.08);
	c.beginPath(); c.moveTo(s * 0.04, s * 0.28); c.lineTo(s * 0.04, -s * 0.42); c.quadraticCurveTo(s * 0.1, -s * 0.12, s * 0.34, -s * 0.06); c.stroke();
	c.restore();
};

const glassFx = (I, c, x, y, R, t, front) => {
	const w = I.fw, dk = I.spec.onDark, minW = 0.6 * I.dpr;
	c.save();
	c.lineCap = 'round';

	const qx = I.q[0], qy = I.q[1] - 0.3, ql = Math.hypot(qx, qy) || 1;
	let dx = qx / ql, dy = qy / ql;
	if (I.stage && I.stage.northBias > 0.35) {
		dx = clamp(dx * 0.32, -0.26, 0.26);
		dy = -Math.sqrt(Math.max(0.1, 1 - dx * dx));
	}
	const side = dx >= 0 ? 1 : -1;
	if (w.thinking > 0.01 && front) {
		const f = fxOf(I, 'thinking'), u = mt(I, t, 'thinking'), k = w.thinking;

		const mu = u % 7.4, bub = f === 'bubbles' || (f === 'mix' && mu < 4.2), dots = f === 'dots' || (f === 'mix' && mu >= 4.2);
		if (bub) {

			const cu = (f === 'mix' ? mu : u) % 4.2, D = [1.14, 1.40, 1.84], S = [0.07, 0.105, 0.34], BEND = [0, 0.04, 0.09];
			const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
			let big = null;
			for (let i = 0; i < 3; i++) {
				const pin = clamp((cu - 0.2 - i * 0.32) / 0.32, 0, 1), out = clamp((cu - 3.7 - (2 - i) * 0.06) / 0.25, 0, 1);
				const sc = (pin < 1 ? Math.max(0, backOut(pin)) : 1) * (1 - out), bob = Math.sin(u * 2 + i * 1.3) * R * 0.025;
				let bx = x + dx * R * D[i] - dy * side * BEND[i] * R, by = y + dy * R * D[i] + dx * side * BEND[i] * R + bob;
				if (i === 2 && cw && ch) {
					const mX = R * S[2] * 1.38 + 4, mY = R * S[2] * 1.15 + 4;
					bx = clamp(bx, mX, cw - mX);
					by = clamp(by, mY, ch - mY);
				}
				if (i < 2) bubble(I, c, bx, by, R * S[i] * sc, k);
				else { cloud(I, c, bx, by, R * S[i] * sc, u, k); big = [bx, by, sc]; }
			}

			for (let j = 0; j < 3; j++) {
				const tw = Math.max(0, Math.sin(u * 2.6 - j * 2.1)) ** 2, ox = (j - 1) * R * 0.17, oy = (j === 1 ? -1 : 1) * R * 0.05;
				idea(I, c, big[0] + ox, big[1] + oy, R * 0.1 * (0.4 + 0.6 * tw) * big[2], k * (0.3 + 0.7 * tw) * big[2]);
			}
		} else if (f === 'motes') {

			const cx = x + dx * R * 1.55, cy = y + dy * R * 1.55, P = [];
			for (let j = 0; j < 8; j++) {
				const a = j * 2.4 + u * (0.3 + 0.12 * (j % 3)) * (j % 2 ? 1 : -1), rr = R * (0.1 + 0.3 * hash(j, 1)) * (1 + 0.15 * Math.sin(u * 0.8 + j));
				P.push([cx + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr * 0.8, 0.5 + 0.5 * Math.sin(u * 1.7 + j * 2.1)]);
			}
			c.lineWidth = Math.max(minW * 0.7, R * 0.01);
			for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
				const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]), lk = 1 - d / (R * 0.45);
				if (lk <= 0) continue;
				c.globalCompositeOperation = 'source-over'; c.globalAlpha = clamp(k * 0.9 * lk * Math.min(P[i][2], P[j][2]), 0, 1);
				c.strokeStyle = THINK(I).line;
				c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[j][0], P[j][1]); c.stroke();
			}
			c.globalAlpha = 1;
			P.forEach(([px, py, tw]) => idea(I, c, px, py, R * 0.075 * (0.5 + 0.7 * tw), k * (0.35 + 0.65 * tw)));
			for (let i = 0; i < 3; i++) dot(I, c, x + dx * R * (1.1 + i * 0.1), y + dy * R * (1.1 + i * 0.1), Math.max(0.8 * I.dpr, R * (0.018 + 0.008 * i)), k * (0.55 + 0.25 * Math.sin(u * 3 - i)));
		}
		if (dots) {

			const du = f === 'mix' ? mu - 4.2 : u, inn = f === 'mix' ? smooth(0, 0.3, du) * (1 - smooth(2.9, 3.2, du)) : 1, a0 = Math.atan2(dy, dx);
			for (let i = 0; i < 3; i++) {
				const a = a0 + (i - 1) * 0.42 * side, ph = (((du * 1.4 - i * 0.2) % 1) + 1) % 1, lift = ph < 0.5 ? Math.sin(ph * TAU) : 0, rr = R * (1.32 + 0.12 * lift);
				dot(I, c, x + Math.cos(a) * rr, y + Math.sin(a) * rr, R * (0.085 + 0.02 * lift) * (0.5 + 0.5 * inn), k * inn * (0.5 + 0.5 * lift));
			}
		}
	}
	if (w.working > 0.01 && front) {

		const f = fxOf(I, 'working'), u = mt(I, t, 'working'), k = w.working;
		if (f === 'cards') cardsSet(I, c, x, y, R, u, k);
		else if (f === 'list') listSet(I, c, x, y, R, u, k);
		else if (f === 'window') windowSet(I, c, x, y, R, u, k);
		else if (f === 'tray') traySet(I, c, x, y, R, u, k);
	}
	if (w.done > 0.01 && !front && fxOf(I, 'done') === 'swoop' && I.gb) {

		const u = mt(I, t, 'done'), cu = I.rm ? DONE_STILL.swoop : u % BEAT.done, k = w.done, [, , p] = swoopAt(cu), [gx, gy, R0] = I.gb, S = SWOOP.size * R0;
		const bx = gx + SWOOP.off[0] * R0, by = gy + SWOOP.off[1] * R0;
		const a = k * (I.rm ? 1 : 1 - smooth(SWOOP.fade[0], SWOOP.fade[1], cu));
		if (p > 0 && a > 0.01) {
			c.save(); c.globalCompositeOperation = dk ? 'lighter' : 'source-over'; c.lineJoin = 'round';
			tickPath(c, bx, by, S, p);
			glowLine(c, rainbow(c, bx, by, I.v, dk ? 60 : 44), rainbow(c, bx, by, I.v, dk ? 86 : 56), R0 * 0.08, a, minW);
			c.restore();
			for (let j = 0; j < 6; j++) {
				const pj = j / 5, age = cu - mix(SWOOP.draw[0], SWOOP.draw[1], pj);
				if (pj > p + 1e-3 || age < 0) continue;
				const [qx, qy] = tickPt(pj), ox = (hash(j, 7) - 0.5) * 0.16, oy = (hash(j, 8) - 0.5) * 0.16;
				glint(I, c, bx + (qx + ox) * S, by + (qy + oy) * S, R0 * 0.035, hueAt(qx, qy), a * (I.rm ? 0.8 : Math.exp(-age * 1.6)));
			}
		}
	}
	if (w.searching > 0.01 && front) {
		const f = fxOf(I, 'searching'), u = mt(I, t, 'searching'), k = w.searching;

		const lx = I.q[0], ly = I.q[1] - 0.12, ga = Math.atan2(ly, lx);
		c.globalCompositeOperation = dk ? 'lighter' : 'source-over';
		if (f === 'beam') {

			const ba = -Math.PI / 2 + clamp(I.q[0] / 0.55, -1, 1) * 1.2, half = 0.34, r0 = R * 0.28, L = R * 1.35;
			const ox = x + Math.cos(ba) * r0, oy = y + Math.sin(ba) * r0, col = dk ? '255,222,130' : '251,168,28', rgba = (a) => `rgba(${col},${Math.max(0, a).toFixed(3)})`;
			c.save(); c.globalCompositeOperation = dk ? 'lighter' : 'source-over';

			for (let i = 0; i < 6; i++) {
				const hw = half * (0.3 + (0.7 * i) / 5), al = (dk ? 0.17 : 0.2) * k, gr = c.createRadialGradient(ox, oy, 0, ox, oy, L);
				gr.addColorStop(0, rgba(al * 1.5)); gr.addColorStop(0.5, rgba(al)); gr.addColorStop(0.88, rgba(0));
				c.beginPath(); c.moveTo(ox, oy); c.arc(ox, oy, L, ba - hw, ba + hw); c.closePath(); c.fillStyle = gr; c.fill();
			}

			const px = ox + Math.cos(ba) * L * 0.58, py = oy + Math.sin(ba) * L * 0.58, pool = c.createRadialGradient(px, py, 0, px, py, R * 0.28);
			pool.addColorStop(0, rgba((dk ? 0.3 : 0.34) * k)); pool.addColorStop(1, rgba(0));
			c.fillStyle = pool; c.beginPath(); c.arc(px, py, R * 0.28, 0, TAU); c.fill();
			const spot = c.createRadialGradient(ox, oy, 0, ox, oy, R * 0.2);
			spot.addColorStop(0, `rgba(255,250,230,${(0.75 * k).toFixed(3)})`); spot.addColorStop(1, rgba(0));
			c.globalCompositeOperation = 'lighter'; c.fillStyle = spot; c.beginPath(); c.arc(ox, oy, R * 0.2, 0, TAU); c.fill();

			c.globalCompositeOperation = dk ? 'lighter' : 'source-over';
			for (let j = 0; j < 10; j++) {
				const d = (hash(j, 3) + u * 0.07 * (0.6 + hash(j, 4))) % 1, off = (hash(j, 5) - 0.5) * 1.6 * half, rr = R * 0.12 + d * L * 0.7;
				const mx = ox + Math.cos(ba + off) * rr, my = oy + Math.sin(ba + off) * rr, tw = 0.6 + 0.4 * Math.sin(u * 3 + j * 2.1);
				c.fillStyle = dk ? `rgba(255,246,214,${(0.8 * k * hump01(d) * tw).toFixed(3)})` : rgba(0.75 * k * hump01(d) * tw);
				c.beginPath(); c.arc(mx, my, Math.max(minW * 0.6, R * (0.012 + 0.01 * hash(j, 6))), 0, TAU); c.fill();
			}
			c.restore();
			for (let j = 0; j < 5; j++) {
				const a = -Math.PI * 0.95 + j * 0.45 + 0.2 * Math.sin(j * 2.3), d = Math.atan2(Math.sin(a - ba), Math.cos(a - ba)), lit = Math.exp(-((d / 0.32) ** 2));
				glint(I, c, x + Math.cos(a) * R * 1.42, y + Math.sin(a) * R * 1.42, R * (0.018 + 0.04 * lit), hueAt(Math.cos(a), Math.sin(a)), k * (0.12 + 0.88 * lit));
			}
		} else if (f === 'lens') {

			const lr = R * 0.42, L = [x + I.q[0] * R * 0.9, y + I.q[1] * R * 0.9], ha = 0.85 + (I.rm ? 0 : 0.05 * Math.sin(u * 1.7)), hx = Math.cos(ha), hy = Math.sin(ha);
			const h0 = lr * 1.1, h1 = lr * 2.5, hw = R * 0.055;
			solid(I, c, () => {
				c.beginPath();
				c.moveTo(L[0] + hx * h0 + hy * hw, L[1] + hy * h0 - hx * hw); c.lineTo(L[0] + hx * h1 + hy * hw, L[1] + hy * h1 - hx * hw);
				c.arc(L[0] + hx * h1, L[1] + hy * h1, hw, ha - Math.PI / 2, ha + Math.PI / 2);
				c.lineTo(L[0] + hx * h0 - hy * hw, L[1] + hy * h0 + hx * hw); c.closePath();
			}, L[0] + hx * (h0 + h1) / 2, L[1] + hy * (h0 + h1) / 2, (h1 - h0) / 2, 'grip', k, 'nonzero');

			c.globalCompositeOperation = 'source-over';
			c.beginPath(); c.arc(L[0], L[1], lr, 0, TAU);
			c.fillStyle = `rgba(170,210,255,${(0.16 * k).toFixed(3)})`; c.fill();
			solid(I, c, () => { c.beginPath(); c.arc(L[0], L[1], lr * 1.15, 0, TAU); c.moveTo(L[0] + lr, L[1]); c.arc(L[0], L[1], lr, 0, TAU); }, L[0], L[1], lr * 1.15, 'steel', k);
			c.globalCompositeOperation = 'source-over';
			c.beginPath(); c.arc(L[0], L[1], lr * 0.72, Math.PI * 1.08, Math.PI * 1.42);
			c.strokeStyle = `rgba(255,255,255,${(0.75 * k).toFixed(3)})`; c.lineWidth = Math.max(minW, R * 0.025); c.stroke();
		} else {

			for (let j = 0; j < 3; j++) {
				const p = (u / 1.3 + j / 3) % 1, rr = R * (1.08 + 0.42 * p);
				c.beginPath(); c.arc(x, y, rr, ga - 0.55, ga + 0.55);
				c.strokeStyle = rainbow(c, x, y, I.v, dk ? 62 : 48, k * 0.75 * (1 - p)); c.lineWidth = Math.max(minW, R * 0.035 * (1 - 0.5 * p)); c.stroke();
			}
			const n = Math.floor(u / 2.4), fu = u - n * 2.4, fa = ga + (hash(n, 3) - 0.5) * 0.7, tw = I.rm ? 0.8 : hump01(clamp((fu - 0.9) / 0.8, 0, 1));
			star(I, c, x + Math.cos(fa) * R * 1.4, y + Math.sin(fa) * R * 1.4, R * 0.12 * tw, hueAt(Math.cos(fa), Math.sin(fa)), k * tw);
		}
		c.lineCap = 'round';
	}
	if (front) {

		const hp = oneShot(I, 'happy', I.hapT), cf = oneShot(I, 'confused', I.conT);
		if (hp >= 0) {

			const f = fxOf(I, 'happy'), s = I.rm ? HAP_STILL[f] : hp, e = I.rm ? 1 : 1 - smooth(1.5, 1.9, hp);
			if (f === 'sunny') {

				const [gx, gy] = path(S_LOOK, s), la = Math.atan2(gy, gx), grow = Math.max(0, backOut(clamp(s / 0.35, 0, 1)));
				const pulse = S_LOOK.reduce((v, [, , at]) => v + hump01((s - at + 0.02) / 0.35), 0), col = dk ? '253,200,70' : '234,138,8';
				c.save(); c.globalCompositeOperation = 'source-over';
				const halo = c.createRadialGradient(x, y, R * 0.98, x, y, R * 1.5);
				halo.addColorStop(0, `rgba(${col},0)`); halo.addColorStop(0.12, `rgba(${col},${(0.3 * e * grow).toFixed(3)})`); halo.addColorStop(1, `rgba(${col},0)`);
				c.fillStyle = halo; c.beginPath(); c.arc(x, y, R * 1.45, 0, TAU); c.fill();
				if (dk) { c.shadowColor = `rgba(${col},${(0.6 * e).toFixed(3)})`; c.shadowBlur = R * 0.1; }
				for (let j = 0; j < 14; j++) {
					const a = (j / 14) * TAU + s * 0.5, face = Math.max(0, Math.cos(a - la)) ** 1.5, r0 = R * 1.1;
					const r1 = r0 + R * grow * (0.1 + 0.18 * face + 0.05 * pulse * face), hw = R * 0.05, ca = Math.cos(a), sa = Math.sin(a);
					c.beginPath(); c.moveTo(x + ca * r0 - sa * hw, y + sa * r0 + ca * hw); c.lineTo(x + ca * r1, y + sa * r1); c.lineTo(x + ca * r0 + sa * hw, y + sa * r0 - ca * hw); c.closePath();
					c.fillStyle = `rgba(${col},${(e * (0.55 + 0.45 * face)).toFixed(3)})`; c.fill();
				}
				c.restore();
			} else if (f === 'dance') D_NOTES.forEach(([at, sd, sz, up]) => {

				const age = s - at;
				if (age < 0 || age > 1) return;

				const pin = Math.max(0, backOut(clamp(age / 0.22, 0, 1))), go = 1 - Math.exp(-2.4 * age), r = R * 0.62 * sz * pin * (1 - 0.15 * go);
				const nx = x + sd * R * (0.85 + (0.42 - 0.12 * (up - 0.8)) * go), ny = y - R * (0.35 + 0.6 * up * go);
				const al = e * (I.rm ? 1 : 1 - smooth(0.7, 1, age)) * smooth(0, R * 0.12, edgeIn(c, nx, ny, r * 0.6));
				if (al > 0.01) note(I, c, nx, ny, r, al, (0.18 + 0.12 * go) * sd);
			});
			else {

				const tau = s - SQ_POP, pal = CONFETTI[dk ? 'dark' : 'light'];
				if (tau > 0) for (let i = 0; i < SQ_BITS; i++) {
					const a = -Math.PI / 2 + (hash(i, 1) - 0.5) * 4.4, v = R * (2.4 + 1.8 * hash(i, 2)), d = R * 0.95 + (v * (1 - Math.exp(-4 * tau))) / 4;
					const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + R * 0.7 * tau * tau;
					const al = e * (I.rm ? 1 : 1 - smooth(0.85, 1.25, tau)) * smooth(0, R * 0.12, edgeIn(c, px, py, R * 0.13));
					if (al < 0.01) continue;
					c.save(); c.translate(px, py); c.rotate(hash(i, 3) * TAU + tau * 7 * (hash(i, 4) - 0.5)); c.scale(1, Math.cos(tau * 11 + i * 1.3));
					c.fillStyle = `rgba(${pal[i % pal.length]},${al.toFixed(3)})`; c.fillRect(-R * 0.1, -R * 0.045, R * 0.2, R * 0.09);
					c.restore();
				}
			}
		}
		if (cf >= 0) {

			const f = fxOf(I, 'confused'), s = I.rm ? CONF_STILL[f] : cf, e = I.rm ? 1 : 1 - smooth(1.8, 2.2, cf);
			const tip = (i) => (I.rm ? 0.15 * (i % 2 ? -1 : 1) : 0.22 * Math.sin(cf * 2.6 + i * 1.7));

			const dir = (gx, gy) => { const l = Math.hypot(gx, gy) || 1; return [gx / l, gy / l]; };
			const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
			const placeQ = (px, py, sz) => {
				const m = Math.max(6, sz * 0.65);
				return [cw ? clamp(px, m, cw - m) : px, ch ? clamp(py, m, ch - m) : py];
			};
			if (f === 'look') C_LOOK.forEach(([gx, gy, at], i) => {
				const pin = Math.max(0, backOut(clamp((s - at + 0.04) / 0.3, 0, 1)));
				let [ux, uy] = dir(gx, gy);
				if (I.stage && I.stage.northBias > 0.35) {
					ux = clamp(ux * 0.45, -0.42, 0.42);
					uy = -Math.sqrt(Math.max(0.15, 1 - ux * ux));
				}
				const sz = R * C_LOOK_S[i] * pin;
				const [qx, qy] = placeQ(x + ux * R * 1.42, y + uy * R * 1.42 - R * 0.12, sz);
				qmark(I, c, qx, qy, sz, e, tip(i));
			});
			else if (f === 'trail') C_TRAIL.forEach((at, i) => {
				const age = s - at;
				if (age < 0 || age > 0.9) return;
				const [gx, gy] = trailAt(at), [ux, uy] = dir(gx, gy), pin = Math.max(0, backOut(clamp(age / 0.22, 0, 1)));
				qmark(I, c, x + ux * R * 1.36, y + uy * R * 1.36, R * 0.36 * pin, e * (I.rm ? 1 : 1 - smooth(0.6, 0.9, age)), tip(i));
			});
			else C_POP.forEach(([gx, gy, at], i) => {

				const p = clamp((s - at + 0.02) / 0.5, 0, 1);
				if (p <= 0) return;
				const [ux, uy] = dir(gx, gy), d = R * mix(0.55, 1.5, eio(p)), sz = R * (0.12 + 0.46 * Math.max(0, backOut(p)));
				qmark(I, c, x + ux * d, y + uy * d - R * 0.08 * p, sz, e * smooth(0, 0.12, p), tip(i) * p);
			});
		}
		const su = oneShot(I, 'surprise', I.surT);
		if (su >= 0) {

			const f = fxOf(I, 'surprise'), s = I.rm ? SUR_STILL[f] : su, e = I.rm ? 1 : 1 - smooth(0.85, 1.2, su);
			const wob = (at) => (I.rm ? 0 : 0.12 * Math.sin(s * 14) * Math.exp(-Math.max(0, s - at) * 3));
			if (f === 'jump') SUR_JUMP.forEach(([a, sz, at]) => {

				const pin = Math.max(0, backOut(clamp((s - at) / 0.22, 0, 1)));
				bang(I, c, x + Math.cos(a) * R * 1.2, y + Math.sin(a) * R * 1.2, R * sz * pin, e, 0.45 * (a + Math.PI / 2) + wob(at));
			});
			else if (f === 'pop') SUR_POP.forEach(([a, sz], i) => {

				const p = clamp((s - 0.13 - i * 0.012) / 0.45, 0, 1);
				if (p <= 0) return;
				const d = R * mix(1.0, 1.38, eio(p));
				bang(I, c, x + Math.cos(a) * d, y + Math.sin(a) * d, R * sz * Math.max(0, backOut(Math.min(1, p * 2))), e, a + Math.PI / 2);
			});
			else {

				const p = s - 0.32;
				whoosh(I, c, x, y, R, Math.atan2(0.1, 0.62), I.rm ? 0.9 : e * (p > 0 ? 1 - smooth(0.05, 0.4, p) : 0));
				SUR_DBL.forEach(([bx, by, sz, at]) => {
					const pin = Math.max(0, backOut(clamp((s - at) / 0.22, 0, 1)));
					bang(I, c, x + R * bx, y + R * by, R * sz * pin, e, 0.15 + 0.2 * by * -1 + wob(at));
				});
			}
		}
		if (I.rm && su >= 0 && fxOf(I, 'surprise') === 'pop') {
			c.globalCompositeOperation = dk ? 'lighter' : 'source-over';
			c.beginPath(); c.arc(x, y, R * 1.2, 0, TAU);
			c.strokeStyle = rainbow(c, x, y, I.v, dk ? 64 : 50, 0.55); c.lineWidth = Math.max(minW, R * 0.035); c.stroke();
			for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, sx = Math.sin(a), sy = -Math.cos(a); glint(I, c, x + sx * R * 1.38, y + sy * R * 1.38, R * 0.035, hueAt(sx, sy), 0.85); }
		}
	}
	if (w.done > 0.01 && front) {

		const f = fxOf(I, 'done'), u = mt(I, t, 'done'), cu = I.rm ? DONE_STILL[f] : u % BEAT.done, k = w.done;
		const col = rainbow(c, x, y, I.v, 60), core = rainbow(c, x, y, I.v, 84);
		if (f === 'morph') {

			const m = morphAt(I, cu), a = k * smooth(0, 0.15, m);
			if (a > 0.01 && I.pup) {

				const nd = I.rm ? 0 : nodAt(cu), bl = I.rm ? 0 : blinkAt(cu);
				const [pcx, pcy, rp] = I.pup, S = R * MORPH.size * (1 + 0.1 * hump01((cu - MORPH.snap + 0.05) / 0.3) + 0.06 * nd), X = x + R * 0.03, Y = y + R * (0.02 + 0.1 * nd), N = 72;
				c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.beginPath();
				for (let i = 0; i < N; i++) {
					const p = i / (N - 1), an = 2.6 - p * TAU, [tx, ty] = tickPt(p);
					const px = mix(pcx + Math.cos(an) * rp, X + tx * S, m), py = mix(pcy + Math.sin(an) * rp, Y + ty * S * (1 - 0.85 * bl), m);
					if (i) c.lineTo(px, py); else c.moveTo(px, py);
				}
				glowLine(c, col, core, R * mix(0.03, 0.08, m), a, minW);

				const h = (cu - MORPH.snap - 0.1) / 0.7;
				if (!I.rm && h > 0 && h < 1) {
					c.beginPath();
					for (let i = 0; i <= 8; i++) { const [tx, ty] = tickPt(clamp(h - 0.12 + (i / 8) * 0.24, 0, 1)); if (i) c.lineTo(X + tx * S, Y + ty * S); else c.moveTo(X + tx * S, Y + ty * S); }
					c.strokeStyle = '#ffffff'; c.globalAlpha = 0.8 * a * hump01(h); c.lineWidth = R * 0.05; c.stroke(); c.globalAlpha = 1;
				}
				c.restore();
			}
		} else if (f === 'gather') {

			const G = GATHER, j = I.rm ? 1 : clamp((cu - G.join[0]) / (G.join[1] - G.join[0]), 0, 1), out = I.rm ? 0 : smooth(G.back[0] - 0.05, G.back[0] + 0.12, cu);
			if (j > 0 && out < 1) {
				c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';

				tickPath(c, x, y + R * 0.03, R * G.size, j);
				c.globalCompositeOperation = 'source-over'; c.strokeStyle = `rgba(3,2,25,${(0.78 * k * (1 - out)).toFixed(3)})`; c.lineWidth = R * 0.19; c.lineCap = 'round'; c.stroke();
				c.globalCompositeOperation = 'lighter';
				glowLine(c, col, rainbow(c, x, y, I.v, 92), R * 0.075 * (1 + 0.3 * hump01((cu - G.join[1]) / 0.3)), k * (1 - out), minW);
				c.restore();
			}
			for (let i = 0; i < G.n; i++) {
				const [px, py, f2, a] = gatherAt(I, i, cu, x, y, R);

				const tw = I.rm ? 1 : 0.8 + 0.2 * Math.sin(u * 5 + i * 1.9);
				glint(I, c, px, py, R * (0.035 + 0.025 * hump01(f2) + 0.03 * smooth(0.9, 1, f2)) * tw, hueAt(Math.cos(a), Math.sin(a)), k * smooth(0, 0.06, f2));
			}
		}
	}
	if (I.rm && front && (w.nudge > 0.01 || (w.waiting > 0.01 && fxOf(I, 'waiting') === 'shoot'))) {

		const k = Math.max(w.nudge, w.waiting);
		c.globalCompositeOperation = dk ? 'lighter' : 'source-over';
		c.beginPath(); c.arc(x, y, R * 1.16, 0, TAU);
		c.strokeStyle = rainbow(c, x, y, I.v, dk ? 64 : 50, k * 0.5); c.lineWidth = Math.max(minW, R * 0.03); c.stroke();
		if (w.nudge > 0.01) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, ex = Math.sin(a), ey = -Math.cos(a); glint(I, c, x + ex * R * 1.34, y + ey * R * 1.34, R * 0.03, hueAt(ex, ey), k * 0.8); }
	}
	if (w.waiting > 0.01 && front) {
		const f = fxOf(I, 'waiting'), u = mt(I, t, 'waiting'), k = w.waiting;
		if (f === 'beckon') {

			for (let j = 0; j < 2; j++) {
				const p = (u / 1.8 + j / 2) % 1;
				c.globalCompositeOperation = dk ? 'lighter' : 'source-over';
				c.beginPath(); c.arc(x, y, R * (1.5 - 0.46 * p), 0, TAU);
				c.strokeStyle = rainbow(c, x, y, I.v, dk ? 62 : 50, k * 0.55 * Math.sin(Math.PI * p)); c.lineWidth = Math.max(minW, R * 0.035 * (0.5 + p)); c.stroke();
			}
		} else if (f === 'glance') {

			const dn = smooth(0.25, 0.45, I.q[1]);
			for (let i = 0; i < 3; i++) glint(I, c, x, y + R * (1.18 + i * 0.16), R * (0.03 - i * 0.006), hueAt(0, 1), k * dn * (0.5 + 0.5 * Math.sin(u * 8 - i * 1.2)));
		}
	}
	if (front) {

		for (const p of I.gs) {
			const uu = (t - p.t0) / p.life;
			if (uu < 0 || uu >= 1) continue;
			const d = 1.03 + p.sp * p.life * 0.7 * (1 - Math.exp(-3 * uu)), ex = Math.sin(p.a), ey = -Math.cos(p.a);
			glint(I, c, x + ex * d * R, y + ey * d * R, R * p.sz, hueAt(ex, ey), (1 - uu) ** 1.3);
		}
	}
	c.restore();
};

const noMods = () => ({ dx: 0, dy: 0, sx: 1, sy: 1, sc: 1, rot: 0, fl: 0, open: 1, smile: 0, sq: 0, gx: 0, gy: 0, so: 1, sr: 0, sb: 1, st: 0, lit: -1, torch: null, rho: 1, tau: 0, del: null, fill: 0, H: null, cards: [], happy: 0, surprise: 0, confused: 0 });
const NOM = noMods();

const ad = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
const wrap = (d) => ((d % 360) + 360) % 360;
const styleMods = (I, t) => {
	const M = noMods(), w = I.fw, kind = I.spec.kind, face = kind !== 'glass' && kind !== 'halo' && kind !== 'ticks', halo = kind === 'halo', ticks = kind === 'ticks', rm = I.rm;

	const newLook = face && I.spec.look !== 'before';
	const fx = (a) => [fxOf(I, a), mt(I, t, a), w[a]];
	if (ticks && rm) {

		if (I.act === 'reading' || I.act === 'listening') M.H = 30;
		if (w.thinking > 0.5 && fxOf(I, 'thinking') === 'wave') M.H = 290;
		if (w.working > 0.5 && fxOf(I, 'working') === 'wave') M.cards.push((C, deg) => { C.len = Math.max(C.len, tickWave(wrap(deg - I.H - 180) / (360 / 32))[0]); });
	}
	if (w.idle > 0.01) {
		const [f, u, k] = fx('idle'), b = 0.5 - 0.5 * Math.cos((u * TAU) / 5);
		if (face && f === 'breathe') { M.sc *= 1 + k * 0.03 * b; M.so *= 1 + k * 0.1 * b; M.fl += k * 0.25 * b; }
		if (face && f === 'blink') {

			const p = clamp(((u % 6.5) - 5.3) / 1, 0, 1), cl = p > 0 && p < 1 ? Math.sin(Math.PI * p) ** 2 : 0;
			M.open *= 1 - k * 0.92 * cl; M.sb *= 1 - k * 0.35 * cl;
		}
		if (halo && f === 'breathe') { M.rho *= 1 + k * 0.045 * b; M.fill += k * 0.4 * b; }
		if (halo && f === 'turn') { M.tau += k * 0.45; M.del = rm ? 0.8 : u * 0.5; }

		if (ticks && f === 'tide') M.cards.push((C, deg) => { C.len = mix(C.len, 0.32 + 0.28 * Math.sin((deg * Math.PI) / 90 - u * 0.9), k); C.vis = mix(C.vis, 1, k); });

		if (ticks && f === 'turn') M.cards.push((C, deg) => { C.phi += k * (deg / 360) * TAU * 2; });
	}
	if (w.thinking > 0.01) {
		const [f, u, k] = fx('thinking');

		if (face && f === 'swirl') { M.sr += k * u * 1.4; M.sb *= 1 + k * 0.15 * Math.sin(u * 3); }

		if (face && f === 'roll') { const a = u * 1.6; M.gx += k * 0.62 * Math.cos(a); M.gy += k * (0.42 * Math.sin(a) - 0.12); M.open *= 1 - k * 0.25; }

		if (halo && f === 'focus') M.rho *= 1 - k * 0.05 * (0.5 + 0.5 * Math.sin(u * 1.8));
		if (ticks && f === 'dots') {

			M.cards.push((C, deg, n) => {

				C.phi = mix(C.phi, 0, k);
				const i = [30, 0, 2].indexOf(n);
				if (i < 0) { C.len = mix(C.len, 0.1, k); C.vis = mix(C.vis, 0.45, k); return; }
				const ph = (((u * 1.4 - i * 0.2) % 1) + 1) % 1, lift = rm ? [0.4, 1, 0.2][i] : ph < 0.5 ? Math.sin(ph * TAU) : 0;
				C.len = mix(C.len, 0.3 + 0.7 * lift, k); C.vis = mix(C.vis, 1, k); C.out += k * lift * 0.08;
			});
		}

		if (ticks && f === 'back' && k > 0.5) M.H = wrap(200 + 120 * Math.sin(u * 1.5));
	}
	if (w.searching > 0.01) {
		const [f, u, k] = fx('searching');
		if (face && f === 'scan') M.so *= 1 - k * 0.08;

		if (face && f === 'peer') { M.open *= 1 - k * 0.55; M.so *= 1 - k * 0.15; M.sc *= 1 + k * 0.04; M.sb *= 1 + k * 0.15; }

		if (face && f === 'torch') { const s = Math.sin(u * 1.4); M.torch = [0.75 * s, 0.05]; M.gx += k * 0.55 * s; }

		if (halo && f === 'look') M.del = rm ? 0.6 : u * 1.3;
		if (ticks && f === 'radar') {

			const hd = (rm ? 40 : u * 130) % 360;
			M.cards.push((C, deg) => { C.len = mix(C.len, 0.1 + 0.9 * Math.exp(-wrap(hd - deg) / 45), k); C.vis = mix(C.vis, 1, k); C.phi = mix(C.phi, 0, k); });
		}
		if (ticks && f === 'two') {

			const aim = wrap(80 * Math.tanh(3 * Math.sin(u * 1.2)));
			M.cards.push((C, deg) => { C.len = mix(C.len, 0.12 + 0.88 * Math.exp(-((ad(deg, aim) / 28) ** 2)), k); C.vis = mix(C.vis, 1, k); C.phi = mix(C.phi, 0, k); });
		}
		if (ticks && f === 'ping') {

			const n = Math.floor(u / 1.5), p = (u % 1.5) / 1.5, o = hash(n, 5) * 360;
			M.cards.push((C, deg) => { C.len = mix(C.len, 0.12 + 0.88 * (1 - 0.7 * p) * Math.exp(-(((ad(deg, o) - p * 180) / 20) ** 2)), k); C.vis = mix(C.vis, 1, k); C.phi = mix(C.phi, 0, k); });
		}
	}
	if (w.working > 0.01) {
		const [f, u, k] = fx('working');

		if (face && f === 'spin') { M.sr += k * u * 4.5; M.sb *= 1 + k * 0.1; }

		if (face && f === 'steps' && k > 0.5) {
			M.lit = Math.floor(u / 0.55) % SHELLS.length; M.sc *= 1 + 0.03 * Math.exp(-(u % 0.55) * 10);

			const sd = SHELLS[M.lit]?.[1];
			if (sd !== undefined && newLook) { M.gx += k * (0.5 * Math.cos(sd) - I.q[0] * 0.8); M.gy += k * (0.42 * Math.sin(sd) - I.q[1] * 0.8); }
		}
		if (ticks && f === 'spinner') {

			const hk = Math.floor(u * 24) % 32;
			M.cards.push((C, deg, n) => { const b = (hk - n + 32) % 32, on = b < 10; C.len = mix(C.len, on ? 0.75 - b * 0.045 : 0.28, k); C.vis = mix(C.vis, on ? 1 - b / 12 : 0.18, k); C.phi = mix(C.phi, 0, k); });
		}
		if (ticks && f === 'flip') {

			const fr = (u * 240) % 360;
			M.cards.push((C, deg) => { const b = wrap(fr - deg); C.len = mix(C.len, 0.5 + 0.4 * hump01(b / 70), k); C.phi = mix(C.phi, Math.PI * smooth(0, 70, b), k); });
		}
	}
	if (w.done > 0.01) {
		const [f, u, k] = fx('done'), cu = u % BEAT.done;
		if (face && f === 'smile') {

			M.dy -= k * 0.14 * hump01(u / 0.42); M.smile = Math.max(M.smile, k * smooth(0.25, 0.55, u));
			const s = Math.sin(u * 4.4) * smooth(0.5, 1, u); M.dx += k * 0.03 * s; M.rot += k * 0.07 * s;
			if (newLook) { M.gx += k * (0.4 * s - 0.5 * I.q[0] * 0.8); M.gy += k * smooth(0.25, 0.55, u) * (-0.25 - 0.5 * I.q[1] * 0.8); }
		}

		if (face && f === 'flare') { const e = Math.exp(-cu * 2.5); M.so *= 1 + k * 0.3 * e; M.sb *= 1 + k * 0.9 * e; M.fl += k * 0.4 * Math.exp(-cu * 4); }

		if (face && f === 'twirl') {
			const p = eio(clamp((cu - 0.1) / 1.1, 0, 1)), e = k * 0.5 * Math.sin(Math.PI * p);
			M.sr += k * TAU * p; M.dy -= k * 0.12 * hump01(cu / 0.45); M.rot += k * 0.1 * Math.sin(clamp(cu / 1.2, 0, 1) * TAU);
			if (newLook) { M.gx += e * Math.sin(TAU * p); M.gy -= e * Math.cos(TAU * p); }
		}

		if (halo && f === 'burst') { M.rho *= 1 + k * 0.08 * hump01(cu / 0.3); M.fill += k * 0.6 * Math.exp(-cu * 3); }

		if (halo && f === 'flip') { const p = clamp((cu - 0.1) / 0.7, 0, 1); M.del = Math.PI / 2; M.tau += k * TAU * eio(p); M.dy -= k * 0.18 * hump01(p); }
		if (ticks && f === 'fill') {

			const p = clamp(cu / 1.2, 0, 1), gone = smooth(2.9, 3.2, cu);
			M.cards.push((C, deg) => { const on = smooth(deg / 360 - 0.03, deg / 360 + 0.01, p) * (1 - gone); C.len = mix(C.len, 0.12 + 0.95 * on, k); });
		}
		if (ticks && f === 'burst') {

			const e = hump01(cu / 0.5);
			M.cards.push((C) => { C.out += k * 0.2 * e; C.phi += k * Math.PI * eio(clamp(cu / 0.6, 0, 1)); });
		}
	}
	if (w.waiting > 0.01) {
		const [f, u, k] = fx('waiting'), cu = u % BEAT.waiting, p = clamp(cu, 0, 1), d = p < 1 ? Math.sin(p * TAU) ** 2 : 0;
		if (face && f === 'open') M.open *= 1 + k * 0.12;

		if (face && f === 'glance') { const dn = smooth(0.25, 0.45, I.q[1]); M.dy += k * 0.05 * dn; M.sb *= 1 + k * 0.35 * dn; M.so *= 1 + k * 0.05 * dn; }

		if (f === 'nod') {
			M.dy += k * 0.05 * d; M.gy += k * 0.35 * d;
			if (halo) { M.del = Math.PI / 2; M.tau += k * 0.55 * d; }
			if (ticks) M.sy *= 1 - k * 0.06 * d;
		}

		if (ticks && f === 'point') M.cards.push((C, deg) => { C.len = mix(C.len, 0.22 + 0.78 * Math.exp(-((ad(deg, 180) / 32) ** 2)) * (0.88 + 0.12 * I.br), k); C.phi = mix(C.phi, 0, k); });
	}
	if (w.nudge > 0.01) {
		const [f, u, k] = fx('nudge'), cu = u % BEAT.nudge;
		const b2 = Math.exp(-(((cu - 0.07) / 0.06) ** 2)) + Math.exp(-(((cu - 0.32) / 0.06) ** 2)), land = Math.exp(-(((cu - 0.42) / 0.05) ** 2));
		const p = cu / 0.85, s = p < 1 ? Math.sin(p * TAU * 3) * (1 - p) : 0;

		if (f === 'hop') {
			M.open *= 1 + k * 0.45 * Math.exp(-cu * 3); M.sy *= 1 - k * 0.12 * land; M.sx *= 1 + k * 0.09 * land;
			if (ticks) M.cards.push((C) => { C.len *= 1 - 0.35 * k * land; });
		}

		if (f === 'flare') { M.so *= 1 + k * 0.25 * b2; M.sb *= 1 + k * 0.9 * b2; M.fl += k * 0.4 * b2; M.open *= 1 + k * 0.3 * b2; }

		if (f === 'wiggle') {
			M.dx += k * 0.09 * s; M.gx -= k * 0.3 * s; M.open *= 1 + k * 0.25 * Math.exp(-cu * 3);
			if (halo) { M.del = 0; M.tau += k * 0.5 * s; } else M.rot += k * 0.12 * s;
		}

		if (halo && f === 'flash') { M.fill += k * 0.8 * b2; M.rho *= 1 + k * 0.05 * b2; }

		if (ticks && f === 'jump') M.cards.push((C) => { C.out += k * 0.13 * b2; C.len = mix(C.len, 1, Math.min(1, b2) * k); });

		if (ticks && f === 'whip') M.H = wrap(I.H - 360 * eio(clamp(cu / 0.55, 0, 1)));
	}

	const hp = oneShot(I, 'happy', I.hapT);
	if (hp >= 0) {
		const e = rm ? 1 : smooth(0, 0.2, hp) * (1 - smooth(1.5, 1.9, hp));
		M.dy -= 0.13 * hump01(hp / 0.36) + 0.07 * hump01((hp - 0.36) / 0.28);
		M.smile = Math.max(M.smile, e); M.gy -= 0.1 * e; M.happy = e;

		if (face) { M.sb *= 1 + 0.6 * e; M.so *= 1 + 0.12 * e; }
		if (halo) M.fill += 0.35 * e;

		if (ticks) M.cards.push((C, deg) => {
			const f = Math.max(Math.exp(-((ad(deg, 180) / 48) ** 2)), Math.exp(-((ad(deg, 326) / 9) ** 2)), Math.exp(-((ad(deg, 34) / 9) ** 2)));
			C.len = mix(C.len, 0.1 + 0.9 * f, e); C.vis = mix(C.vis, 1, e); C.phi = mix(C.phi, 0, e) + e * (rm ? 0 : Math.sin(hp * 9) * 0.6);
		});
	}

	const su = oneShot(I, 'surprise', I.surT);
	if (su >= 0) {
		const e = rm ? 1 : smooth(0, 0.04, su) * Math.exp(-su * 2.2);
		M.open *= 1 + 0.5 * e; M.dy -= rm ? 0 : 0.05 * hump01(su / 0.3); M.surprise = e;
		if (face) { M.so *= 1 + 0.3 * e; M.sb *= 1 + 0.6 * e; }
		if (halo) { M.rho *= 1 + 0.18 * e; M.fill += 0.7 * e; }
		if (ticks) M.cards.push((C) => { C.len = mix(C.len, 1, e); C.vis = mix(C.vis, 1, e); C.out += 0.16 * e; });
	}

	const cf = oneShot(I, 'confused', I.conT);
	if (cf >= 0) {
		const e = rm ? 1 : smooth(0, 0.25, cf) * (1 - smooth(1.8, 2.2, cf)), sw = rm ? -1 : Math.tanh(4 * Math.sin(cf * 3.4));
		M.gx += 0.45 * e * sw; M.gy -= 0.1 * e; M.sq = 0.75 * e; M.confused = e;
		if (!halo) M.rot += 0.13 * e * (rm ? 1 : Math.sin(cf * 2.6));
		if (face) M.st += 0.3 * e * Math.sin(cf * 5);
		if (halo) { M.del = 0; M.tau += 0.5 * e * (rm ? 1 : Math.tanh(3 * Math.sin(cf * 3.2))); }
		if (ticks) {
			M.H = wrap(I.H + e * 110 * Math.sin(cf * 3));
			M.cards.push((C, deg, n) => { C.phi += e * (hash(n, 3) - 0.5) * 2.6; C.len = mix(C.len, 0.15 + 0.7 * hash(n, 7), e * 0.7); });
		}
	}
	applyLayeredMods(I, M, t, false);
	return M;
};

const applyLayeredMods = (I, M, t, isGlass) => {
	const mw = I.moodW;
	if (mw) {
		if (mw.happy > 0.01) {
			const e = mw.happy;
			M.smile = Math.max(M.smile, e);
			M.fl += 0.14 * e;
			if (!isGlass) {
				M.gy -= 0.08 * e;
				if (I.spec.kind === 'face') { M.sb *= 1 + 0.35 * e; M.so *= 1 + 0.08 * e; }
				if (I.spec.kind === 'halo') M.fill += 0.28 * e;
				if (I.spec.kind === 'ticks') {
					M.cards.push((C, deg) => {
						const f = Math.max(Math.exp(-((ad(deg, 180) / 48) ** 2)), Math.exp(-((ad(deg, 326) / 9) ** 2)), Math.exp(-((ad(deg, 34) / 9) ** 2)));
						C.len = mix(C.len, 0.15 + 0.85 * f, e * 0.85);
						C.vis = mix(C.vis, 1, e * 0.85);
					});
				}
			}
		}
		if (mw.surprised > 0.01) {
			const e = mw.surprised;
			M.open *= 1 + 0.48 * e;
			M.sc *= 1 + 0.06 * e;
			M.fl += 0.2 * e;
			if (!isGlass) {
				if (I.spec.kind === 'face') { M.so *= 1 + 0.2 * e; M.sb *= 1 + 0.45 * e; }
				if (I.spec.kind === 'halo') { M.rho *= 1 + 0.12 * e; M.fill += 0.45 * e; }
				if (I.spec.kind === 'ticks') M.cards.push((C) => { C.len = mix(C.len, 0.95, e * 0.85); C.out += 0.1 * e; });
			}
		}
		if (mw.confused > 0.01) {
			const e = mw.confused;
			if (isGlass) {
				M.open *= 1 - 0.24 * e;
				M.dx += 0.035 * e * (I.rm ? 1 : Math.sin(t * 1.9));
			} else {
				M.sq = Math.max(M.sq, 0.72 * e);
				if (I.spec.kind !== 'halo') M.rot += 0.13 * e * (I.rm ? 1 : 0.7 + 0.3 * Math.sin(t * 2.1));
				if (I.spec.kind === 'face') M.st += 0.22 * e;
				if (I.spec.kind === 'halo') { M.del = 0; M.tau += 0.42 * e; }
				if (I.spec.kind === 'ticks') M.cards.push((C, deg, n) => { C.phi += e * (hash(n, 3) - 0.5) * 1.8; });
			}
		}
	}
	const mp = mannerParams(I);
	if (!mp) return;
	M.dy += mp.postureY;
	M.open *= mp.eyeOpenMul;
	M.dx += I.q[0] * mp.leanToGaze * (isGlass ? 0.65 : 1);
	if (!isGlass) M.rot += I.q[0] * mp.leanToGaze * 1.15;
	const energy = 1.18 - mp.w * 0.78;
	const fw = I.fw;
	if (fw.thinking > 0.01) {
		const side = I.q[0] >= 0 ? 1 : -1;
		M.dy -= fw.thinking * 0.045 * energy;
		if (!isGlass) M.rot += fw.thinking * side * (0.05 + 0.1 * energy);
	}
	if (fw.working > 0.01) {
		M.sc *= 1 + fw.working * 0.045 * energy;
		M.dy += fw.working * 0.025 * (mp.w - 0.35);
	}
	if (fw.searching > 0.01) {
		M.dx += fw.searching * I.q[0] * 0.09 * energy;
		if (!isGlass) M.rot += fw.searching * I.q[0] * 0.09 * energy;
	}
	if (I.rm) return;
	const habit = mp.idle;
	if (habit === 'bouncy') {
		const u = (t * 1.15 * mp.tempo) % 1;
		const hop = 4 * u * (1 - u);
		const land = Math.exp(-(((u < 0.5 ? u : 1 - u) / 0.1) ** 2));
		M.dy -= 0.115 * hop;
		M.sy *= 1 - 0.095 * land + 0.075 * hop;
		M.sx *= 1 + 0.08 * land - 0.05 * hop;
		if (!isGlass) M.rot += 0.045 * Math.sin(t * 2.3 * mp.tempo);
	} else if (habit === 'sway') {
		const sw = Math.sin(t * 1.25 * mp.tempo);
		M.dx += 0.065 * sw;
		if (!isGlass) M.rot += 0.135 * sw;
		if (I.spec.kind === 'halo') { M.del = 0; M.tau += 0.28 * sw; }
	} else if (habit === 'fidget') {
		M.dx += valueNoise(t * 1.3, 3) * 0.055;
		M.dy += valueNoise(t * 1.05, 7) * 0.036;
		if (!isGlass) M.rot += valueNoise(t * 0.95, 11) * 0.11;
	}
	const hu = (t - I.hopT) / mp.hopDur;
	if (hu >= 0 && hu < 1) {
		const hop = Math.sin(Math.PI * hu);
		const land = Math.exp(-(((hu - 0.92) / 0.12) ** 2));
		M.dy -= hop * 0.32 * mp.hopHeight;
		M.sy *= 1 + 0.14 * hop * mp.hopHeight - 0.14 * land * mp.hopHeight;
		M.sx *= 1 - 0.09 * hop * mp.hopHeight + 0.11 * land * mp.hopHeight;
	}
};

const stillRing = (I, c, x, y, R) => {
	const w = I.fw, k = Math.max(w.nudge, oneShot(I, 'surprise', I.surT) >= 0 ? 1 : 0, fxOf(I, 'done') === 'burst' ? w.done : 0);
	if (k < 0.01) return;
	const dk = I.spec.onDark, rc = RIP[I.spec.kind], col = I.spec.kind === 'ticks' ? (dk ? '#c9ccd3' : '#4a5060') : hsla(toRed(rc[0], I.v.red), rc[1], dk ? rc[2] : 45);
	c.save(); c.globalCompositeOperation = 'source-over'; c.strokeStyle = c.fillStyle = col;
	c.globalAlpha = 0.55 * k; c.lineWidth = Math.max(I.dpr, R * 0.03); c.beginPath(); c.arc(x, y, R * 1.16, 0, TAU); c.stroke();
	c.globalAlpha = 0.85 * k;
	for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.arc(x + Math.sin(a) * R * 1.32, y - Math.cos(a) * R * 1.32, R * 0.03, 0, TAU); c.fill(); }
	c.restore();
};

const faceFx = (I, c, x, y, R, t, M) => {
	const w = I.fw, dk = I.spec.onDark, v = I.v;
	c.save();
	if (M.torch && w.searching > 0.01) {

		const tx = M.torch[0], a = tx >= 0 ? 0.1 : Math.PI - 0.1, k = w.searching * smooth(0.2, 0.7, Math.abs(tx)) * (1 - v.dim * 0.6);
		if (k > 0.01) {
			const r = R * 0.71;
			c.beginPath(); c.arc(x, y, r * 0.96, a - 0.22, a + 0.22); c.arc(x, y, R * 1.45, a + 0.34, a - 0.34, true); c.closePath();
			const g = c.createRadialGradient(x, y, r * 0.9, x, y, R * 1.45);
			g.addColorStop(0, hsla(toRed(165, v.red), 85, dk ? 70 : 38, 0.5 * k)); g.addColorStop(1, hsla(toRed(165, v.red), 85, dk ? 70 : 38, 0));
			c.globalCompositeOperation = dk ? 'lighter' : 'source-over'; c.fillStyle = g; c.fill();
		}
	}
	c.restore();
};

export const FACE_LOOKS = [['loops', 'Loops only'], ['light', 'Eyes of light'], ['globe', 'Clear globe'], ['before', 'Before']];

const SHELLS = [[12, -0.95, 0.16, 0.16, 0.92, 1.4], [290, 3.55, -0.12, 0.1, 0.88, 0.9], [216, 2.2, 0.1, 0.14, 0.92, 1.3], [196, 0.9, -0.15, 0.1, 0.9, 1], [334, 0.1, 0.21, 0.06, 0.86, 0.4]];

const LOOP_W = [13, 9, 11, 8, 15];
const spring = (s, to, W, z, dt) => {
	const steps = Math.max(1, Math.ceil(dt * 90));
	const h = dt / steps;
	for (let k = 0; k < steps; k++) {
		s[1] += ((to - s[0]) * W * W - 2 * z * W * s[1]) * h;
		s[0] += s[1] * h;
	}
};
const loopSprings = (I, x, y, R, q, joy, eo, t) => {
	const M = I.M || NOM, g = 1 + 0.8 * I.v.iris, sleep = I.act === 'sleeping';
	const mn = I.spec.manner;
	const mw = mn ? clamp(mn.weight ?? 0.5, 0, 1) : 0.5;
	const ws = mn ? 1 + (0.5 - mw) * 0.85 : 1;
	const zs = mn ? 1 + (mw - 0.5) * 1.25 : 1;
	const tx = x / R + q[0] * 0.26 * g, ty = y / R + q[1] * 0.26 * g - joy * 0.1 + (1 - Math.min(1, eo)) * 0.12 + I.br * (sleep ? 0.07 : 0.015);
	const ta = (q[0] * 1.1 - q[1] * 0.35) * g;
	const dt = I.lsT === undefined ? 0 : clamp(t - I.lsT, 0, 0.2), dq = I.lsQ ? [q[0] - I.lsQ[0], q[1] - I.lsQ[1] - (joy - (I.lsJ ?? joy)) * 2.5] : [0, 0];
	I.lsJ = joy;
	let pop = 0;
	for (const [t0, k] of I.rips) if (t0 > (I.lsP ?? t) && t0 <= t) pop += k;
	I.lsT = I.lsP = t; I.lsQ = [q[0], q[1]];

	if (!I.ls || !dt || I.rm) { I.ls = LOOP_W.map(() => ({ p: [tx, ty], w: [0, 0] })); I.la = [ta, 0]; I.lo = [eo, 0]; I.lr = [M.rot, 0]; }
	else { spring(I.la, ta, 7 * ws, clamp(0.36 * zs, 0.14, 0.95), dt); spring(I.lo, eo, 14 * ws, clamp(0.3 * zs, 0.14, 0.95), dt); spring(I.lr, M.rot, 9 * ws, clamp(0.3 * zs, 0.14, 0.95), dt); }
	const lag = I.lr[0] - M.rot, shv = I.act === 'error' && !I.rm ? 0.012 + 0.05 * I.shk : 0;
	const at = I.ls.map((s, n) => {
		const W = LOOP_W[n] * ws, sd = SHELLS[n][1];
		if (dt) {
			const steps = Math.max(1, Math.ceil(dt * 90));
			const h = dt / steps;
			const damp = mn ? clamp(1.0 * zs, 0.38, 2.2) : 1;
			for (let k = 0; k < steps; k++) {
				for (const i of [0, 1]) {
					const imp = k === 0 ? dq[i] * (1.6 + 0.25 * n) * g + pop * 0.9 * (i ? Math.sin(sd) : Math.cos(sd)) : 0;
					s.w[i] += ((i ? ty : tx) - s.p[i]) * W * W * h - s.w[i] * W * damp * h + imp;
					s.p[i] += s.w[i] * h;
				}
			}
		}
		let ox = s.p[0] - x / R + shv * Math.sin(t * 37 + n * 2.1), oy = s.p[1] - y / R + shv * Math.sin(t * 31 + n * 1.3);
		const d = Math.hypot(ox, oy);
		if (d > 0.3) { ox *= 0.3 / d; oy *= 0.3 / d; }
		return [ox * R, oy * R, Math.hypot(s.w[0], s.w[1]) + Math.abs(I.la[1]) * 0.15, I.la[0] * (n % 2 ? -0.7 : 1) + lag];
	});
	return { at, eo: I.lo[0] };
};
const isDarkFaceFill = (fill) => fill === 'globe' || fill === 'obsidian' || fill === 'nebula' || fill === 'mesh';

const traceHexPath = (c, x, y, r, rot = -Math.PI / 6) => {
	const pts = [];
	for (let i = 0; i < 6; i++) {
		const a = rot + (i * TAU) / 6;
		pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
	}
	const cr = r * 0.22;
	c.beginPath();
	for (let i = 0; i < 6; i++) {
		const p0 = pts[(i + 5) % 6], p1 = pts[i], p2 = pts[(i + 1) % 6];
		const d1x = p0[0] - p1[0], d1y = p0[1] - p1[1], l1 = Math.hypot(d1x, d1y) || 1;
		const d2x = p2[0] - p1[0], d2y = p2[1] - p1[1], l2 = Math.hypot(d2x, d2y) || 1;
		const ax = p1[0] + (d1x / l1) * cr, ay = p1[1] + (d1y / l1) * cr;
		const bx = p1[0] + (d2x / l2) * cr, by = p1[1] + (d2y / l2) * cr;
		if (i === 0) c.moveTo(ax, ay); else c.lineTo(ax, ay);
		c.quadraticCurveTo(p1[0], p1[1], bx, by);
	}
	c.closePath();
};

const traceSquirclePath = (c, x, y, r) => {
	const N = 48;
	c.beginPath();
	for (let i = 0; i <= N; i++) {
		const a = (i / N) * TAU, ca = Math.cos(a), sa = Math.sin(a);
		const px = x + Math.sign(ca) * Math.pow(Math.abs(ca), 0.56) * r;
		const py = y + Math.sign(sa) * Math.pow(Math.abs(sa), 0.56) * r;
		if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
	}
	c.closePath();
};

const drawFaceTexture = (I, c, x, y, r, t, qc, lit, fl, fill, clipFn) => {
	if (!fill || fill === 'open') return;
	const v = I.v, dk = !!I.spec.onDark;
	const trace = clipFn || ((ctx) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); });
	c.save();
	trace(c);
	c.clip();

	if (fill === 'globe') {
		const lx = x + qc[0] * r * 0.45, ly = y + r * 0.15 + qc[1] * r * 0.4;
		const g = c.createRadialGradient(lx, ly, 0, x, y, r);
		const sat = 1 - v.dim * 0.6, L = lit * (1 + fl * 0.3) * (1 + 0.35 * v.even * (1 - v.dim));
		g.addColorStop(0, hsla(toRed(132, v.red), 72 * sat, 30 * L));
		g.addColorStop(0.35, hsla(toRed(158, v.red), 62 * sat, 24 * L));
		g.addColorStop(0.75, hsla(toRed(178, v.red), 60 * sat, 21 * L));
		g.addColorStop(0.93, hsla(toRed(184, v.red), 55 * sat, 13 * L));
		g.addColorStop(1, hsla(toRed(188, v.red), 50 * sat, 8 * L));
		c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);

		for (let i = 0; i < 3; i++) {
			const a = 0.4 + i * 2.1 + I.ph * (0.08 + i * 0.04), d = r * (0.38 + 0.16 * Math.sin(I.ph * 0.2 + i));
			const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d, cr = r * (0.36 + 0.08 * i);
			const cg = c.createRadialGradient(cx, cy, 0, cx, cy, cr);
			cg.addColorStop(0, 'rgba(0,16,20,0.4)'); cg.addColorStop(1, 'rgba(0,16,20,0)');
			c.fillStyle = cg; c.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
		}
		const p = pattern(I, c, 'film');
		p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, I.rm ? 0 : (t * 7) % 96, 0]));
		c.fillStyle = p; c.globalAlpha = 0.45; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;

		const sg = c.createRadialGradient(x, y, r * 0.8, x, y, r);
		sg.addColorStop(0, 'rgba(0,10,12,0)'); sg.addColorStop(0.8, 'rgba(0,10,12,0.5)'); sg.addColorStop(1, 'rgba(0,10,12,0.25)');
		c.fillStyle = sg; c.fillRect(x - r, y - r, r * 2, r * 2);
	} else if (fill === 'obsidian') {
		const lx = x - r * 0.24 + qc[0] * r * 0.25, ly = y - r * 0.34 + qc[1] * r * 0.2;
		const g = c.createRadialGradient(lx, ly, r * 0.05, x, y, r * 1.05);
		g.addColorStop(0, hsla(toRed(225, v.red), 18, 22 * lit));
		g.addColorStop(0.45, hsla(toRed(228, v.red), 16, 11 * lit));
		g.addColorStop(1, hsla(toRed(232, v.red), 18, 5));
		c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);

		const sh = c.createLinearGradient(x - r * 0.6, y - r, x + r * 0.4, y + r * 0.1);
		sh.addColorStop(0, 'rgba(255,255,255,0.22)');
		sh.addColorStop(0.42, 'rgba(255,255,255,0.03)');
		sh.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = sh;
		c.beginPath(); c.ellipse(x + qc[0] * r * 0.14, y - r * 0.44 + qc[1] * r * 0.1, r * 0.72, r * 0.42, -0.18, 0, TAU); c.fill();

		trace(c);
		c.strokeStyle = 'rgba(255,255,255,0.14)';
		c.lineWidth = Math.max(1, r * 0.035);
		c.stroke();
	} else if (fill === 'nebula') {
		const g = c.createRadialGradient(x, y, 0, x, y, r);
		g.addColorStop(0, hsla(toRed(262, v.red), 62, 16 * lit));
		g.addColorStop(0.65, hsla(toRed(248, v.red), 58, 10 * lit));
		g.addColorStop(1, hsla(toRed(240, v.red), 55, 5));
		c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);

		const puffs = [[305, 0.32, 0.12, 0.56], [198, -0.34, 0.22, 0.52], [268, 0.08, -0.3, 0.48]];
		c.globalCompositeOperation = 'lighter';
		puffs.forEach(([hu, ox, oy, rad], i) => {
			const a = I.ph * (0.14 + i * 0.05) + i * 2.1;
			const px = x + (ox + Math.cos(a) * 0.18 + qc[0] * 0.14) * r;
			const py = y + (oy + Math.sin(a) * 0.16 + qc[1] * 0.14) * r;
			const pg = c.createRadialGradient(px, py, 0, px, py, r * rad);
			pg.addColorStop(0, hsla(toRed(hu, v.red), 90, 56, 0.34 * lit));
			pg.addColorStop(1, hsla(toRed(hu, v.red), 90, 50, 0));
			c.fillStyle = pg; c.fillRect(x - r, y - r, r * 2, r * 2);
		});
		c.globalCompositeOperation = 'source-over';
		c.fillStyle = '#ffffff';
		for (let i = 0; i < 18; i++) {
			const ang = hash(i, 11) * TAU + I.ph * 0.03, rad = r * (0.15 + 0.78 * Math.sqrt(hash(i, 17)));
			const sx = x + Math.cos(ang) * rad, sy = y + Math.sin(ang) * rad;
			const tw = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin((I.rm ? 1 : t) * (1.8 + hash(i, 23) * 2.2) + i));
			c.globalAlpha = tw * 0.75 * lit;
			c.beginPath(); c.arc(sx, sy, Math.max(0.7 * I.dpr, r * (0.012 + 0.01 * hash(i, 29))), 0, TAU); c.fill();
		}
		c.globalAlpha = 1;
	} else if (fill === 'mesh') {
		const g = c.createRadialGradient(x + qc[0] * r * 0.35, y + qc[1] * r * 0.35, 0, x, y, r);
		g.addColorStop(0, hsla(toRed(205, v.red), 68, 22 * lit));
		g.addColorStop(0.55, hsla(toRed(218, v.red), 38, 12 * lit));
		g.addColorStop(1, hsla(toRed(224, v.red), 30, 6));
		c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);

		const p = pattern(I, c, 'mesh');
		const sc = Math.max(0.55, r / 88);
		p.setTransform(new DOMMatrix([sc, 0, 0, sc, x % 12, y % 12]));
		c.fillStyle = p;
		c.fillRect(x - r, y - r, r * 2, r * 2);

		const sg = c.createRadialGradient(x, y, r * 0.58, x, y, r);
		sg.addColorStop(0, 'rgba(6,10,18,0)');
		sg.addColorStop(1, 'rgba(6,10,18,0.62)');
		c.fillStyle = sg; c.fillRect(x - r, y - r, r * 2, r * 2);
	} else if (fill === 'frost') {
		const lx = x - r * 0.28 + qc[0] * r * 0.2, ly = y - r * 0.32 + qc[1] * r * 0.2;
		const g = c.createRadialGradient(lx, ly, 0, x, y, r * 1.08);
		if (dk) {
			g.addColorStop(0, hsla(toRed(215, v.red), 28, 34, 0.72));
			g.addColorStop(0.55, hsla(toRed(222, v.red), 22, 22, 0.64));
			g.addColorStop(1, hsla(toRed(226, v.red), 20, 14, 0.78));
		} else {
			g.addColorStop(0, 'rgba(255,255,255,0.92)');
			g.addColorStop(0.6, 'rgba(232,238,248,0.82)');
			g.addColorStop(1, 'rgba(202,212,228,0.86)');
		}
		c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);

		const p = pattern(I, c, 'film');
		p.setTransform(new DOMMatrix([0.45, 0, 0, 0.45, 0, 0]));
		c.fillStyle = p; c.globalAlpha = dk ? 0.22 : 0.14; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;

		trace(c);
		c.strokeStyle = dk ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)';
		c.lineWidth = Math.max(1, r * 0.045);
		c.stroke();
	}
	c.restore();
};

const drawEyeGlyph = (c, cx, cy, w, h, rRef, style, sm, fx, onDark, dpr) => {
	const st = style || 'pill';
	const pillAlpha = 1 - smooth(0.32, 0.7, sm);
	const arcAlpha = smooth(0.28, 0.72, sm);

	if (st === 'arc') {
		const lift = mix(0.055, 0.095, sm);
		const rad = Math.max(w * 0.65, rRef * (0.095 + 0.025 * sm) * fx);
		const openK = clamp(h / Math.max(1, w * 1.4), 0.25, 1.2);
		c.save();
		c.lineWidth = Math.max(1.5 * dpr, w * 0.72);
		c.lineCap = 'round';
		c.beginPath();
		c.ellipse(cx, cy + rRef * lift, rad, rad * (0.72 + 0.38 * openK), 0, Math.PI * 1.12, Math.PI * 1.88);
		c.stroke();
		c.restore();
		return;
	}

	if (pillAlpha > 0.01) {
		c.save();
		c.globalAlpha *= pillAlpha;
		const cy0 = cy - sm * rRef * 0.03;
		if (st === 'round') {
			const rx = Math.max(1.5 * dpr, w * 0.72);
			const ry = Math.max(rx * 0.22, Math.min(rx * 1.15, h * 0.56));
			c.beginPath(); c.ellipse(cx, cy0, rx, ry, 0, 0, TAU); c.fill();
		} else if (st === 'glint') {
			const rx = Math.max(1.8 * dpr, w * 0.88);
			const ry = Math.max(rx * 0.22, Math.min(rx * 1.16, h * 0.62));
			c.beginPath(); c.ellipse(cx, cy0, rx, ry, 0, 0, TAU); c.fill();
			if (ry > rx * 0.42) {
				c.save();
				c.shadowBlur = 0;
				if (onDark) {
					c.fillStyle = 'rgba(10,14,26,0.62)';
					c.beginPath(); c.ellipse(cx, cy0 + ry * 0.06, rx * 0.66, ry * 0.66, 0, 0, TAU); c.fill();
				}
				c.fillStyle = '#ffffff';
				c.beginPath(); c.arc(cx - rx * 0.24, cy0 - ry * 0.24, Math.max(1, rx * 0.28), 0, TAU); c.fill();
				c.beginPath(); c.arc(cx + rx * 0.26, cy0 + ry * 0.22, Math.max(0.7, rx * 0.14), 0, TAU); c.fill();
				c.restore();
			}
		} else if (st === 'slit') {
			const sw = Math.max(w * 1.45, rRef * 0.2 * fx);
			const sh = Math.max(1.4 * dpr, Math.min(w * 0.68, h * 0.34));
			c.beginPath(); c.roundRect(cx - sw / 2, cy0 - sh / 2, sw, sh, sh / 2); c.fill();
		} else if (st === 'diamond') {
			const dx = Math.max(1.8 * dpr, w * 0.78);
			const dy = Math.max(dx * 0.26, h * 0.62);
			c.beginPath();
			c.moveTo(cx, cy0 - dy);
			c.quadraticCurveTo(cx + dx * 0.16, cy0 - dy * 0.16, cx + dx, cy0);
			c.quadraticCurveTo(cx + dx * 0.16, cy0 + dy * 0.16, cx, cy0 + dy);
			c.quadraticCurveTo(cx - dx * 0.16, cy0 + dy * 0.16, cx - dx, cy0);
			c.quadraticCurveTo(cx - dx * 0.16, cy0 - dy * 0.16, cx, cy0 - dy);
			c.closePath();
			c.fill();
		} else if (st === 'rings') {
			const rx = Math.max(2 * dpr, w * 0.78);
			const ry = Math.max(rx * 0.24, Math.min(rx * 1.12, h * 0.54));
			c.lineWidth = Math.max(1.4 * dpr, w * 0.36);
			c.beginPath(); c.ellipse(cx, cy0, rx, ry, 0, 0, TAU); c.stroke();
			if (ry > rx * 0.45) {
				c.beginPath(); c.arc(cx, cy0, Math.max(0.9 * dpr, rx * 0.26), 0, TAU); c.fill();
			}
		} else {
			c.beginPath(); c.roundRect(cx - w / 2, cy0 - h / 2, w, h, w / 2); c.fill();
		}
		c.restore();
	}

	if (arcAlpha > 0.01) {
		c.save();
		c.globalAlpha *= arcAlpha;
		c.lineWidth = w * 0.85; c.lineCap = 'round';
		c.beginPath(); c.arc(cx, cy + rRef * (0.09 - 0.03 * arcAlpha), rRef * (0.07 + 0.03 * arcAlpha) * fx, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
		c.restore();
	}
};

const drawFace = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const w = I.fw;
	const dk = !!I.spec.onDark;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const doneK = w.done;
	const rawHappy = Math.max(I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 || doneK > 0.25 ? 0 : rawHappy;
	const readK = I.act === 'reading' ? 1 : 0;
	const thinkK = w.thinking;
	const searchK = w.searching;
	const workK = w.working;
	const waitK = w.waiting;
	const nudgeK = w.nudge;
	const errK = v.red;

	const lit = (1 - v.dim * 0.52 - waitK * 0.36) * v.glow * (1 + fl * 0.38 + surpK * 0.26);
	const nu = mt(I, t, 'nudge');
	const su2 = mt(I, t, 'searching');
	const tu = mt(I, t, 'thinking');
	const wu = mt(I, t, 'working');

	const q = [I.q[0] * 0.8 + M.gx, I.q[1] * 0.8 + M.gy], qc = M.torch || q;
	const look = FACE_LOOKS.some(([k]) => k === I.spec.look) ? I.spec.look : FACE_LOOKS[0][0];
	const fill = I.spec.faceFill || (look === 'globe' ? 'globe' : 'open');
	const hasDarkFill = isDarkFaceFill(fill);
	const coloredEyes = I.spec.eyeTint ? I.spec.eyeTint === 'color' : look === 'light';

	const happyLift = happyK * (I.rm ? -0.05 : -Math.abs(Math.sin(t * 3.6)) * 0.09) * R;
	const errShake = errK * (I.rm ? 0.02 : Math.sin(t * 48)) * R * 0.028;
	const cx = x + errShake;
	const cy = y + happyLift + waitK * R * 0.02;

	const nudgeAng = -Math.PI * 0.5 + (I.rm ? 0.35 : nu * 3.8);
	const sAng = I.rm ? -0.22 : Math.sin(su2 * 1.4) * 1.35;
	const baseR = R * 0.78 * (1 - waitK * 0.14) * (1 + 0.022 * I.br * (1 - waitK * 0.6) + surpK * 0.24 + happyK * 0.05);

	const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
	const clampPt = (px, py, pad) => [cw ? clamp(px, pad, cw - pad) : px, ch ? clamp(py, pad, ch - pad) : py];

	if (fill !== 'open') drawFaceTexture(I, c, cx, cy, baseR * 0.90, t, qc, lit, fl, fill);

	const bandHue = (h, idx) => {
		if (errK > 0.08) return (mix(h, idx % 2 ? 354 : 14, errK) + 360) % 360;
		if (doneK > 0.12) return mix(h, [158, 168, 178, 162, 152][idx % 5], doneK);
		if (waitK > 0.25) return mix(h, [238, 252, 224, 246, 266][idx % 5], waitK * 0.7);
		if (thinkK > 0.2) return mix(h, [272, 294, 202, 244, 316][idx % 5], thinkK * 0.65);
		if (happyK > 0.2) return (h + (I.rm ? 12 : t * 28) + idx * 14) % 360;
		return h;
	};

	const strokeRibbon = (pts, closed, gradFn, width, alpha, brightCore = true) => {
		if (pts.length < 2 || alpha < 0.01) return;
		const trace = () => {
			c.beginPath();
			for (let i = 0; i < pts.length; i++) {
				if (i) c.lineTo(pts[i][0], pts[i][1]);
				else c.moveTo(pts[i][0], pts[i][1]);
			}
			if (closed) c.closePath();
		};
		const passes = dk
			? (brightCore
				? [[width * 2.55, alpha * 0.14, 52], [width * 1.46, alpha * 0.34, 56], [width * 0.82, alpha * 0.62, 62], [width * 0.30, alpha * 0.48, 84]]
				: [[width * 2.2, alpha * 0.12, 50], [width * 1.15, alpha * 0.42, 58], [width * 0.50, alpha * 0.66, 78]])
			: [[width * 1.8, alpha * 0.18, 46], [width * 1.0, alpha * 0.72, 48], [width * 0.44, alpha * 0.92, 62]];
		c.lineCap = 'round';
		c.lineJoin = 'round';
		for (const [lw, al, lt] of passes) {
			if (al < 0.01) continue;
			trace();
			c.strokeStyle = gradFn(lt, clamp(al, 0, 1));
			c.lineWidth = Math.max(minW * 0.6, lw);
			c.stroke();
		}
	};

	const makeRingGrad = (lt, al, rotOff, strandIdx) => {
		const g = c.createConicGradient(rotOff, cx, cy);
		const stops = [
			[0.0, bandHue(14, strandIdx)],
			[0.24, bandHue(328, (strandIdx + 1) % 5)],
			[0.50, bandHue(288, (strandIdx + 2) % 5)],
			[0.74, bandHue(204, (strandIdx + 3) % 5)],
			[0.90, bandHue(188, (strandIdx + 4) % 5)],
			[1.0, bandHue(14, strandIdx)],
		];
		const sat = clamp(96 * (1 - waitK * 0.48 - v.dim * 0.45), 32, 100);
		for (const [pos, hu] of stops) g.addColorStop(pos, hsla(hu, sat, lt, al));
		return g;
	};

	c.save();
	c.globalCompositeOperation = dk ? 'lighter' : 'source-over';

	const NS = 88;
	const strandCount = waitK > 0.35 ? 2 : doneK > 0.35 ? 3 : 5;
	const strandSpecs = [
		{ hu: 14, sp: 0.42, ph: 0.0, rOff: 0.0, wMul: 1.04 },
		{ hu: 306, sp: -0.34, ph: 1.3, rOff: 0.032, wMul: 0.92 },
		{ hu: 202, sp: 0.38, ph: 2.5, rOff: -0.028, wMul: 0.96 },
		{ hu: 232, sp: -0.46, ph: 3.8, rOff: 0.022, wMul: 0.82 },
		{ hu: 338, sp: 0.52, ph: 5.1, rOff: -0.018, wMul: 0.78 },
	];

	if (errK > 0.22) {
		const breaks = [
			[0.10, 1.15], [1.52, 2.60], [2.98, 4.02], [4.42, 5.66],
		];
		for (let bi = 0; bi < breaks.length; bi++) {
			const [a0, a1] = breaks[bi];
			const flick = I.rm ? 1 : (0.62 + 0.38 * Math.sin(t * 20 + bi * 2.4));
			for (let s = 0; s < 2; s++) {
				const pts = [];
				for (let k = 0; k <= 18; k++) {
					const u = k / 18;
					const a = mix(a0, a1, u);
					const fray = (u < 0.18 || u > 0.82 ? (s ? 0.08 : -0.08) : 0) * Math.sin(t * 26 + bi * 3.1);
					const jag = 0.048 * Math.sin(a * 9 + t * 18 + s * 2.2) * Math.cos(a * 4 - t * 11);
					const rr = baseR * (1 + (s ? 0.04 : -0.03) + jag + fray);
					pts.push(clampPt(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, baseR * 0.08));
				}
				const hu = s ? 10 : 354;
				strokeRibbon(pts, false, (lt, al) => hsla(hu, 100, lt, al), baseR * (s ? 0.072 : 0.095), 0.92 * flick * lit);
			}
		}
	} else if (thinkK > 0.22) {
		for (let si = 0; si < 4; si++) {
			const sp = strandSpecs[si];
			const pts = [];
			const phase = tu * (0.65 + si * 0.14) + sp.ph;
			const twistRot = (si - 1.5) * 0.14 + Math.sin(tu * 0.55) * 0.18;
			const cr = Math.cos(twistRot), sr = Math.sin(twistRot);
			for (let i = 0; i <= NS; i++) {
				const u = (i / NS) * TAU;
				const denom = 1 + Math.sin(u) * Math.sin(u) * 0.62;
				const lx = (Math.cos(u) / denom) * baseR * (1.28 + si * 0.035);
				const ly = ((Math.sin(u) * Math.cos(u)) / denom) * baseR * (1.16 + si * 0.04) + Math.sin(u * 3 + phase) * baseR * 0.055;
				const px = cx + lx * cr - ly * sr;
				const py = cy + lx * sr + ly * cr;
				pts.push(clampPt(px, py, baseR * 0.10));
			}
			const wBase = baseR * (0.078 - si * 0.008) * sp.wMul;
			strokeRibbon(pts, true, (lt, al) => makeRingGrad(lt, al, -phase * 0.4 + si * 0.6, si), wBase, (0.86 - si * 0.08) * lit);
		}
	} else if (confK > 0.15) {
		const wob1 = I.rm ? 0.42 : 0.42 + 0.22 * Math.sin(t * 2.3);
		const wob2 = I.rm ? -0.48 : -0.48 - 0.20 * Math.cos(t * 1.9);
		const loops = [
			{ ox: -0.14, oy: -0.04, sx: 1.08, sy: 0.76, rot: wob1, hu: 196, w: 0.095 },
			{ ox: 0.14, oy: 0.06, sx: 0.78, sy: 1.06, rot: wob2, hu: 36, w: 0.092 },
			{ ox: 0.0, oy: -0.06, sx: 0.96, sy: 0.88, rot: -wob1 * 0.7, hu: 304, w: 0.068 },
		];
		for (let li = 0; li < loops.length; li++) {
			const lp = loops[li];
			const pts = [];
			const cr = Math.cos(lp.rot), sr = Math.sin(lp.rot);
			for (let i = 0; i <= NS; i++) {
				const a = (i / NS) * TAU;
				const kink = 0.075 * Math.sin(a * 3 + t * 2.6 + li * 2.1) * confK;
				const lx = Math.cos(a) * baseR * lp.sx * (1 + kink);
				const ly = Math.sin(a) * baseR * lp.sy * (1 - kink * 0.6);
				const px = cx + lp.ox * baseR * confK + lx * cr - ly * sr;
				const py = cy + lp.oy * baseR * confK + lx * sr + ly * cr;
				pts.push(clampPt(px, py, baseR * 0.10));
			}
			strokeRibbon(pts, true, (lt, al) => hsla(lp.hu, 98, lt, al), baseR * lp.w, (0.90 - li * 0.12) * lit);
		}
	} else {
		for (let si = 0; si < strandCount; si++) {
			const sp = strandSpecs[si];
			const pts = [];
			const ph = I.ph * sp.sp * (1 + workK * 1.8 + happyK * 0.9) * (1 - waitK * 0.82) + sp.ph;
			const workTilt = workK > 0.1 ? (si - 2) * 0.24 * workK : 0;
			const workRot = workK > 0.1 ? wu * (si % 2 ? 1.15 : -0.95) + si * 0.62 : 0;
			const cwr = Math.cos(workRot), swr = Math.sin(workRot);
			const surpSpread = surpK * (si - 2) * 0.085;
			const readStretchX = 1 + readK * 0.14;
			const readStretchY = 1 - readK * 0.10;
			for (let i = 0; i <= NS; i++) {
				const a = (i / NS) * TAU;
				const idleOrganic = (1 - doneK * 0.95 - waitK * 0.72) * (0.048 * Math.sin(a * 2 + ph) + 0.026 * Math.cos(a * 3 - ph * 1.3));
				const happyScallop = happyK * 0.115 * Math.sin(a * 5 + (I.rm ? si * 1.1 : t * 4.2 + si * 1.2));
				const nudgeDiff = Math.atan2(Math.sin(a - nudgeAng), Math.cos(a - nudgeAng));
				const nudgeBump = nudgeK * (0.28 * Math.exp(-((nudgeDiff / 0.48) ** 2)) + 0.08 * Math.sin(a * 5 - nu * 10 + si * 0.8));
				const searchDiff = Math.atan2(Math.sin(a - sAng), Math.cos(a - sAng));
				const searchNose = searchK * 0.46 * Math.exp(-((searchDiff / 0.54) ** 2));
				const searchPinch = -searchK * 0.09 * Math.exp(-(((Math.abs(searchDiff) - 1.15) / 0.55) ** 2));
				const radFactor = 1 + sp.rOff * (1 - doneK * 0.85 - waitK * 0.7) + surpSpread + idleOrganic + happyScallop + nudgeBump + searchNose + searchPinch;
				let lx = Math.cos(a) * baseR * radFactor * readStretchX;
				let ly = Math.sin(a) * baseR * radFactor * readStretchY;
				if (workK > 0.1) {
					const ex = lx * (1 + Math.abs(workTilt) * 0.32);
					const ey = ly * (1 - Math.abs(workTilt) * 0.56);
					lx = ex * cwr - ey * swr;
					ly = ex * swr + ey * cwr;
				}
				pts.push(clampPt(cx + lx, cy + ly, baseR * 0.10));
			}
			const wScale = waitK > 0.35 ? 0.46 : doneK > 0.35 ? 0.92 : surpK > 0.15 ? 0.72 : 1;
			const wBase = baseR * 0.084 * sp.wMul * wScale;
			const gradRot = -Math.PI * 0.45 + ph * 0.35 + (searchK > 0.15 ? sAng : 0);
			const alpha = (si === 0 ? 0.86 : 0.62 - si * 0.06) * lit;
			strokeRibbon(pts, true, (lt, al) => makeRingGrad(lt, al, gradRot, si), wBase, alpha);
		}
	}

	if (nudgeK > 0.06) {
		const echoPts = [];
		for (let k = -12; k <= 12; k++) {
			const da = (k / 12) * 0.72;
			const a = nudgeAng + da;
			const env = Math.cos((k / 12) * Math.PI * 0.5);
			const rr = baseR * (1.14 + 0.30 * env * env * nudgeK);
			echoPts.push(clampPt(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, baseR * 0.08));
		}
		strokeRibbon(echoPts, false, (lt, al) => makeRingGrad(lt, al, nudgeAng - Math.PI * 0.5, 0), baseR * 0.048, 0.82 * nudgeK * lit);
	}

	if (readK > 0.05) {
		for (let li = 0; li < 2; li++) {
			const scanY = I.rm ? (li ? 0.22 : -0.18) : (((t * 0.65 + li * 0.5) % 1) * 1.24 - 0.62);
			const span = Math.sqrt(Math.max(0.08, 1 - scanY * scanY)) * baseR * 1.06;
			const sy = cy + scanY * baseR * 0.86;
			const edgeFade = smooth(0, 0.2, 0.72 - Math.abs(scanY));
			const pts = [];
			for (let k = 0; k <= 20; k++) {
				const fx = (k / 20) * 2 - 1;
				pts.push([cx + fx * span, sy + Math.sin(fx * Math.PI * 0.5) * baseR * 0.03 * scanY]);
			}
			strokeRibbon(pts, false, (lt, al) => {
				const lg = c.createLinearGradient(cx - span, sy, cx + span, sy);
				lg.addColorStop(0, hsla(202, 100, lt, 0));
				lg.addColorStop(0.22, hsla(194, 100, lt, al));
				lg.addColorStop(0.5, hsla(318, 100, Math.min(96, lt + 12), al));
				lg.addColorStop(0.78, hsla(16, 100, lt, al));
				lg.addColorStop(1, hsla(16, 100, lt, 0));
				return lg;
			}, baseR * 0.036, 0.88 * edgeFade * readK * lit);
		}
	}

	if (searchK > 0.08) {
		const [nx, ny] = clampPt(cx + Math.cos(sAng) * baseR * 1.42, cy + Math.sin(sAng) * baseR * 1.42, baseR * 0.12);
		const ng = c.createRadialGradient(nx, ny, 0, nx, ny, baseR * 0.34);
		ng.addColorStop(0, hsla(190, 100, 96, 0.94 * searchK * lit));
		ng.addColorStop(0.42, hsla(202, 100, 68, 0.45 * searchK * lit));
		ng.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = ng;
		c.beginPath(); c.arc(nx, ny, baseR * 0.34, 0, TAU); c.fill();
	}

	if (workK > 0.1) {
		for (let i = 0; i < 6; i++) {
			const a = wu * (2.6 + (i % 3) * 0.7) * (i % 2 ? 1 : -1) + i * 1.05;
			const rr = baseR * (0.94 + (i % 3 - 1) * 0.08);
			const [px, py] = clampPt(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, baseR * 0.10);
			const pg = c.createRadialGradient(px, py, 0, px, py, baseR * 0.14);
			pg.addColorStop(0, hsla([14, 192, 306, 46, 212, 336][i], 100, 95, 0.92 * workK * lit));
			pg.addColorStop(0.5, hsla([14, 192, 306, 46, 212, 336][i], 100, 66, 0.36 * workK * lit));
			pg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = pg;
			c.beginPath(); c.arc(px, py, baseR * 0.14, 0, TAU); c.fill();
		}
	}

	if (doneK > 0.18) {
		const dg = c.createRadialGradient(cx, cy, baseR * 0.62, cx, cy, baseR * 1.24);
		dg.addColorStop(0, 'rgba(0,0,0,0)');
		dg.addColorStop(0.55, hsla(162, 100, 68, 0.28 * doneK * lit));
		dg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = dg;
		c.beginPath(); c.arc(cx, cy, baseR * 1.24, 0, TAU); c.fill();
	}

	c.restore();

	if (I.spec.eyes) {
		const r = baseR * 0.88;
		const yaw = q[0] * 0.75, pitch = q[1] * 0.6, cy2 = Math.cos(yaw), sy2 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
		const ea = 1 - v.dim * 0.4, big = fill === 'open' ? 1.25 : 1;
		const onDarkEye = dk || hasDarkFill;
		const eyeStyle = I.spec.eyeStyle || 'pill';
		c.save();
		if (!onDarkEye && !coloredEyes) c.fillStyle = c.strokeStyle = hsla(232, 32, 16, ea);
		else { c.fillStyle = c.strokeStyle = hsla(0, 0, 100, ea); c.shadowColor = '#ffffff'; c.shadowBlur = r * 0.12; }
		for (const sd of [-1, 1]) {
			const lx0 = sd * 0.29, ly0 = -0.12, lz0 = Math.sqrt(1 - lx0 * lx0 - ly0 * ly0);
			const x1 = lx0 * cy2 + lz0 * sy2, z1 = -lx0 * sy2 + lz0 * cy2, y2 = ly0 * cp + z1 * sp, z2 = -ly0 * sp + z1 * cp;
			if (z2 < 0.15) continue;
			const ex = cx + x1 * r, ey = cy + y2 * r, fx = Math.sqrt(Math.max(0.05, 1 - x1 * x1)), fy = Math.sqrt(Math.max(0.05, 1 - y2 * y2));
			const ew = Math.max(1.4 * I.dpr, r * 0.135 * fx * big);
			if (coloredEyes) {
				const Le = onDarkEye ? 70 : 50, h1 = toRed(sd < 0 ? 290 : 12, v.red), h2 = toRed(sd < 0 ? 216 : 196, v.red);
				const eg = c.createLinearGradient(ex, ey - r * 0.18, ex, ey + r * 0.18);
				eg.addColorStop(0, hsla(h1, 95, Le, ea)); eg.addColorStop(0.5, hsla(h2, 85, onDarkEye ? 88 : 60, ea)); eg.addColorStop(1, hsla(h2, 95, Le, ea));
				c.fillStyle = c.strokeStyle = eg; c.shadowColor = hsla(h1, 95, Le, 0.9); c.shadowBlur = r * (onDarkEye ? 0.3 : 0.12);
			}
			const sm = clamp(Math.max(v.happy, M.smile), 0, 1);
			const h0 = Math.max(ew * 0.6, r * 0.32 * big * fy * v.open * M.open * I.blink * (1 - Math.max(0, sd * M.sq)));
			const eh = mix(h0, ew * 0.65, smooth(0, 0.65, sm));
			drawEyeGlyph(c, ex, ey, ew, eh, r, eyeStyle, sm, fx, onDarkEye, I.dpr);
		}
		c.restore();
	}
};

const drawHalo = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const w = I.fw;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const doneK = w.done;
	const rawHappy = Math.max(I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 || doneK > 0.25 ? 0 : rawHappy;
	const readK = I.act === 'reading' ? 1 : 0;
	const thinkK = w.thinking;
	const searchK = w.searching;
	const workK = w.working;
	const waitK = w.waiting;
	const nudgeK = w.nudge;
	const errK = v.red;

	const lit = (1 - v.dim * 0.54 - waitK * 0.34) * v.glow * (1 + fl * 0.4 + surpK * 0.32);
	const nu = mt(I, t, 'nudge');
	const su2 = mt(I, t, 'searching');
	const tu = mt(I, t, 'thinking');
	const wu = mt(I, t, 'working');
	const wtu = mt(I, t, 'waiting');

	const happyLift = happyK * (I.rm ? -0.05 : -Math.abs(Math.sin(t * 3.4)) * 0.09) * R;
	const errShake = errK * (I.rm ? 0.02 : Math.sin(t * 48)) * R * 0.028;
	const nudgePhase = nudgeK > 0.05 ? (I.rm ? 0.42 : (nu * 0.92) % 1) : 0;
	const nudgePulse = nudgeK > 0.05 ? Math.sin(Math.PI * nudgePhase) * nudgeK : 0;
	const cx = x + errShake;
	const cy = y + happyLift + waitK * R * 0.03;
	const r0 = R * 0.88 * (1 - waitK * 0.12) * (1 + 0.022 * I.br * (1 - waitK * 0.6) + nudgePulse * 0.08 + surpK * 0.14 + happyK * 0.04);

	const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
	const clampPt = (px, py, pad) => [cw ? clamp(px, pad, cw - pad) : px, ch ? clamp(py, pad, ch - pad) : py];

	const H = (h) => {
		if (errK > 0.05) return (mix(h, 355, errK) + 360) % 360;
		if (doneK > 0.1) return mix(h, 166, doneK);
		if (thinkK > 0.15) return mix(h, 242, thinkK * 0.52);
		return h;
	};

	const sAng = I.rm ? -0.35 : -0.35 + Math.sin(su2 * 1.35) * 1.35;
	const sDirX = Math.cos(sAng), sDirY = Math.sin(sAng);

	const yaw = I.ph * (0.34 + workK * 1.35 + thinkK * 0.45 + happyK * 0.45) * (1 - waitK * 0.82);
	const pitch = 0.28 + Math.sin(I.ph * 0.24) * 0.16 * (1 - waitK * 0.7) + confK * 0.22 * (I.rm ? 1 : Math.sin(t * 2.1));
	const roll = confK * 0.28 * (I.rm ? -1 : Math.cos(t * 1.7));

	const projOrb = (p3, rad = r0) => {
		const zScale = 3.4 / (3.4 - p3[2] * 0.92);
		return [cx + p3[0] * rad * zScale, cy + p3[1] * rad * zScale, p3[2], zScale];
	};

	const strokeRibbon3D = (pts, hu, width, alpha, backOnly) => {
		let open = false;
		const segs = [];
		let cur = [];
		for (let i = 0; i < pts.length; i++) {
			const pt = pts[i];
			const match = backOnly ? pt[2] < 0.02 : pt[2] >= -0.02;
			if (match) {
				cur.push(pt);
				open = true;
			} else if (open) {
				if (cur.length >= 2) segs.push(cur);
				cur = [];
				open = false;
			}
		}
		if (cur.length >= 2) segs.push(cur);
		if (!segs.length) return;
		const passes = backOnly
			? [[width * 2.4, alpha * 0.16, 46], [width * 1.0, alpha * 0.34, 62]]
			: [[width * 3.1, alpha * 0.20, 56], [width * 1.45, alpha * 0.56, 70], [width * 0.46, alpha * 0.94, 93]];
		c.lineCap = 'round';
		c.lineJoin = 'round';
		for (const [lw, al, lt] of passes) {
			if (al < 0.01) continue;
			c.strokeStyle = hsla(hu, 96, lt, clamp(al, 0, 1));
			c.lineWidth = Math.max(minW * 0.55, lw);
			for (const seg of segs) {
				c.beginPath();
				for (let k = 0; k < seg.length; k++) {
					if (k) c.lineTo(seg[k][0], seg[k][1]);
					else c.moveTo(seg[k][0], seg[k][1]);
				}
				c.stroke();
			}
		}
	};

	const buildMeridian = (tiltX, tiltY, phase, radMul, waveAmp, jagAmp, samples = 56) => {
		const pts = [];
		for (let i = 0; i <= samples; i++) {
			const a = (i / samples) * TAU;
			const wv = waveAmp * Math.sin(a * 3 + phase * 1.7);
			const jg = jagAmp > 0 ? jagAmp * Math.sin(a * 11 + t * 20 + phase) * Math.cos(a * 5 - t * 14) : 0;
			const rr = radMul + wv + jg;
			const p0 = [Math.cos(a) * rr, Math.sin(a) * rr * Math.cos(tiltX), Math.sin(a) * rr * Math.sin(tiltX)];
			const p1 = rot3(p0, yaw + phase, pitch + tiltY, roll);
			pts.push(projOrb(p1, r0));
		}
		return pts;
	};

	const buildTrefoil = (offset, samples = 76) => {
		const pts = [];
		for (let i = 0; i <= samples; i++) {
			const u = (i / samples) * TAU + tu * 0.55 + offset;
			const p0 = [
				(Math.sin(u) + 2 * Math.sin(2 * u)) * 0.25,
				(Math.cos(u) - 2 * Math.cos(2 * u)) * 0.25,
				-Math.sin(3 * u) * 0.28,
			];
			const p1 = rot3(p0, yaw * 0.8 + offset, pitch + 0.3, roll);
			pts.push(projOrb(p1, r0));
		}
		return pts;
	};

	ground(c, cx, cy, R * 1.06, '1,2,9');

	c.save();
	c.globalCompositeOperation = 'lighter';
	const outerR = r0 * (1.42 + surpK * 0.24 + nudgePulse * 0.16 + happyK * 0.08 - waitK * 0.14);
	const aura = c.createRadialGradient(cx, cy, r0 * 0.65, cx, cy, outerR);
	aura.addColorStop(0, hsla(H(214), 100, 56, (0.34 + surpK * 0.28 + nudgePulse * 0.22 + happyK * 0.16 - waitK * 0.20) * lit));
	aura.addColorStop(0.42, hsla(H(226), 96, 46, (0.18 + surpK * 0.16 + nudgePulse * 0.12 - waitK * 0.10) * lit));
	aura.addColorStop(0.76, hsla(H(238), 90, 34, (0.06 + surpK * 0.08) * lit));
	aura.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = aura;
	c.beginPath(); c.arc(cx, cy, outerR, 0, TAU); c.fill();

	if (searchK > 0.08) {
		c.save();
		c.translate(cx + sDirX * r0 * 0.92, cy + sDirY * r0 * 0.92);
		c.rotate(sAng);
		c.scale(1.65, 0.72);
		const beamG = c.createRadialGradient(0, 0, 0, r0 * 0.24, 0, r0 * 0.62);
		beamG.addColorStop(0, hsla(192, 100, 88, 0.68 * searchK * lit));
		beamG.addColorStop(0.32, hsla(198, 100, 68, 0.34 * searchK * lit));
		beamG.addColorStop(0.68, hsla(212, 100, 52, 0.11 * searchK * lit));
		beamG.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = beamG;
		c.beginPath(); c.arc(r0 * 0.24, 0, r0 * 0.62, 0, TAU); c.fill();
		c.restore();
	}

	if (surpK > 0.12) {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * TAU + t * 0.25;
			const [px, py] = clampPt(cx + Math.cos(a) * r0 * 1.14, cy + Math.sin(a) * r0 * 1.14, r0 * 0.24);
			const pl = c.createRadialGradient(px, py, 0, px, py, r0 * 0.44);
			pl.addColorStop(0, hsla(194 + (i % 2) * 24, 100, 80, 0.42 * surpK * lit));
			pl.addColorStop(0.5, hsla(214, 100, 56, 0.16 * surpK * lit));
			pl.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = pl;
			c.beginPath(); c.arc(px, py, r0 * 0.44, 0, TAU); c.fill();
		}
	}
	c.restore();

	const ribbons = [];
	if (thinkK > 0.18) {
		ribbons.push({ pts: buildTrefoil(0), hu: H(250), w: r0 * 0.036, a: 0.78 * thinkK * lit });
		ribbons.push({ pts: buildTrefoil(2.1), hu: H(202), w: r0 * 0.028, a: 0.68 * thinkK * lit });
	} else if (doneK > 0.2) {
		ribbons.push({ pts: buildMeridian(1.36, 0.08, t * 0.24, 0.88, 0, 0), hu: 164, w: r0 * 0.028, a: 0.88 * doneK * lit });
	} else if (errK > 0.2) {
		ribbons.push({ pts: buildMeridian(0.75, 0.35, t * 1.4, 0.86, 0.05, 0.095 * errK), hu: 356, w: r0 * 0.032, a: 0.96 * lit });
		ribbons.push({ pts: buildMeridian(-0.92, -0.25, -t * 1.7 + 1.4, 0.80, 0.06, 0.105 * errK), hu: 10, w: r0 * 0.024, a: 0.88 * lit });
	} else if (workK > 0.12) {
		for (let i = 0; i < 3; i++) {
			ribbons.push({
				pts: buildMeridian(0.52 + i * 0.68, (i - 1) * 0.42, wu * (1.2 + i * 0.4) + i * 1.8, 0.86, 0.055, 0),
				hu: i % 2 ? 190 : 214,
				w: r0 * (0.028 - i * 0.003),
				a: (0.86 - i * 0.10) * lit,
			});
		}
	}

	c.save();
	c.beginPath();
	c.arc(cx, cy, r0, 0, TAU);
	const bodyG = c.createRadialGradient(cx - r0 * 0.28, cy - r0 * 0.34, r0 * 0.06, cx, cy, r0 * 1.04);
	bodyG.addColorStop(0, hsla(H(214), 90, errK > 0.25 ? 18 : waitK > 0.3 ? 8 : happyK > 0.2 ? 28 : doneK > 0.25 ? 24 : 22));
	bodyG.addColorStop(0.38, hsla(H(224), 88, errK > 0.25 ? 12 : waitK > 0.3 ? 4 : 13));
	bodyG.addColorStop(0.76, hsla(H(232), 86, errK > 0.25 ? 6 : 5));
	bodyG.addColorStop(1, hsla(H(238), 92, errK > 0.25 ? 10 : 10));
	c.fillStyle = bodyG;
	c.fill();
	c.clip();

	c.globalCompositeOperation = 'lighter';

	const cloudSpecs = happyK > 0.18
		? [
			[-0.30, -0.26, 0.38, 0.78, 182, 0.72],
			[0.34, -0.20, 0.26, 0.74, 46, 0.56],
			[-0.14, 0.32, 0.22, 0.76, 294, 0.60],
			[0.26, 0.24, -0.18, 0.72, 206, 0.56],
			[0.02, -0.04, 0.44, 0.66, 174, 0.62],
		]
		: confK > 0.15
			? [
				[-0.44, -0.12, 0.32, 0.66, 194, 0.78],
				[0.44, 0.14, 0.28, 0.66, 40, 0.76],
			]
			: errK > 0.2
				? [
					[-0.26, -0.20, 0.32, 0.74, 354, 0.66],
					[0.30, 0.22, 0.22, 0.70, 10, 0.54],
					[-0.12, 0.28, -0.20, 0.66, 344, 0.48],
				]
				: [
					[-0.28, -0.24, 0.38, 0.84, H(200), 0.68],
					[0.32, 0.18, 0.24, 0.80, H(222), 0.58],
					[-0.20, 0.34, -0.16, 0.76, H(246), 0.48],
					[0.24, -0.30, -0.22, 0.72, H(192), 0.46],
					[0.04, 0.06, 0.42, 0.64, H(212), 0.44],
				];

	const rotClouds = cloudSpecs.map(([ox, oy, oz, cr, hu, ca], idx) => {
		const p3 = rot3([ox, oy, oz], yaw * 0.75 + idx * 0.45, pitch, roll);
		const [px, py, pz] = projOrb(p3, r0);
		return { px, py, pz, cr, hu, ca };
	}).sort((a, b) => a.pz - b.pz);

	const drawCloud = (cl) => {
		const depthK = clamp(0.45 + (cl.pz + 1) * 0.36, 0.25, 1.12);
		const rad = r0 * cl.cr * (1 - surpK * 0.42) * (1 - readK * 0.22);
		const a = cl.ca * depthK * (waitK > 0.3 ? 0.24 : readK > 0.2 ? 0.46 : 1) * lit;
		const cg = c.createRadialGradient(cl.px, cl.py, 0, cl.px, cl.py, rad);
		cg.addColorStop(0, hsla(cl.hu, 100, 68, a));
		cg.addColorStop(0.42, hsla(cl.hu + 10, 96, 52, a * 0.50));
		cg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = cg;
		c.beginPath(); c.arc(cl.px, cl.py, rad, 0, TAU); c.fill();
	};

	for (const cl of rotClouds) if (cl.pz < 0) drawCloud(cl);
	for (const rb of ribbons) strokeRibbon3D(rb.pts, rb.hu, rb.w, rb.a, true);

	if (readK > 0.05) {
		const scanLat = I.rm ? -0.10 : Math.sin(t * 2.05) * 0.72;
		const latR = Math.sqrt(Math.max(0.08, 1 - scanLat * scanLat)) * 0.95;
		const scanPts = [];
		for (let i = 0; i <= 56; i++) {
			const a = (i / 56) * TAU;
			const p3 = rot3([Math.cos(a) * latR, scanLat, Math.sin(a) * latR], 0, 0.28, 0);
			scanPts.push(projOrb(p3, r0));
		}
		const sy = cy + scanLat * r0 * 0.96;
		const bandG = c.createLinearGradient(cx, sy - r0 * 0.32, cx, sy + r0 * 0.32);
		bandG.addColorStop(0, 'rgba(0,0,0,0)');
		bandG.addColorStop(0.32, hsla(200, 100, 60, 0.26 * readK * lit));
		bandG.addColorStop(0.5, hsla(188, 100, 82, 0.58 * readK * lit));
		bandG.addColorStop(0.68, hsla(200, 100, 60, 0.26 * readK * lit));
		bandG.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = bandG;
		c.fillRect(cx - r0, sy - r0 * 0.32, r0 * 2, r0 * 0.64);
		strokeRibbon3D(scanPts, 192, r0 * 0.024, 0.88 * readK * lit, true);
		strokeRibbon3D(scanPts, 188, r0 * 0.036, 0.98 * readK * lit, false);
	}

	const coreShiftX = searchK * sDirX * r0 * 0.62;
	const coreShiftY = searchK * sDirY * r0 * 0.62;
	const coreGlowR = r0 * (surpK > 0.15 ? 0.34 : doneK > 0.2 ? 0.84 : thinkK > 0.2 ? 0.68 : waitK > 0.3 ? 0.32 : readK > 0.2 ? 0.42 : 0.62);
	const coreG = c.createRadialGradient(cx + coreShiftX, cy + coreShiftY, 0, cx + coreShiftX, cy + coreShiftY, coreGlowR);
	const coreAlpha = (surpK > 0.15 ? 1.0 : doneK > 0.2 ? 0.94 : workK > 0.15 ? 0.88 : searchK > 0.15 ? 0.96 : waitK > 0.3 ? 0.22 : readK > 0.2 ? 0.36 : confK > 0.15 ? 0.18 : 0.66) * lit;
	coreG.addColorStop(0, hsla(H(surpK > 0.15 ? 192 : 200), 100, surpK > 0.15 || doneK > 0.2 || searchK > 0.15 ? 97 : 86, clamp(coreAlpha, 0, 1)));
	coreG.addColorStop(0.28, hsla(H(208), 100, 66, clamp(coreAlpha * 0.66, 0, 1)));
	coreG.addColorStop(0.68, hsla(H(224), 96, 46, clamp(coreAlpha * 0.24, 0, 1)));
	coreG.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = coreG;
	c.beginPath(); c.arc(cx + coreShiftX, cy + coreShiftY, coreGlowR, 0, TAU); c.fill();

	if (confK > 0.15) {
		const cA = I.rm ? 0.32 : t * 2.1;
		for (let i = 0; i < 2; i++) {
			const ang = cA + i * Math.PI;
			const kx = cx + Math.cos(ang) * r0 * 0.42 * confK;
			const ky = cy + Math.sin(ang) * r0 * 0.26 * confK;
			const kg = c.createRadialGradient(kx, ky, 0, kx, ky, r0 * 0.42);
			kg.addColorStop(0, hsla(i ? 40 : 192, 100, 94, 0.94 * confK * lit));
			kg.addColorStop(0.38, hsla(i ? 36 : 204, 100, 62, 0.56 * confK * lit));
			kg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = kg;
			c.beginPath(); c.arc(kx, ky, r0 * 0.42, 0, TAU); c.fill();
		}
		c.save();
		c.globalCompositeOperation = 'source-over';
		c.translate(cx, cy);
		c.rotate(cA + Math.PI * 0.5);
		const shear = c.createLinearGradient(-r0 * 0.18, 0, r0 * 0.18, 0);
		shear.addColorStop(0, 'rgba(3,6,18,0)');
		shear.addColorStop(0.5, `rgba(3,6,18,${(0.65 * confK).toFixed(3)})`);
		shear.addColorStop(1, 'rgba(3,6,18,0)');
		c.fillStyle = shear;
		c.fillRect(-r0 * 0.18, -r0, r0 * 0.36, r0 * 2);
		c.restore();
	}

	if (nudgeK > 0.05) {
		const waveLat = mix(0.84, -0.84, nudgePhase);
		const wRad = Math.sqrt(Math.max(0.06, 1 - waveLat * waveLat)) * 0.96;
		const wPts = [];
		for (let i = 0; i <= 52; i++) {
			const a = (i / 52) * TAU;
			const p3 = rot3([Math.cos(a) * wRad, waveLat, Math.sin(a) * wRad], 0.35, 0.45, -0.35);
			wPts.push(projOrb(p3, r0));
		}
		strokeRibbon3D(wPts, 190, r0 * 0.056, 0.98 * nudgePulse * lit, false);
		const wy = cy + waveLat * r0 * 0.72;
		const wg = c.createRadialGradient(cx, wy, 0, cx, wy, r0 * 0.72);
		wg.addColorStop(0, hsla(188, 100, 86, 0.55 * nudgePulse * lit));
		wg.addColorStop(0.5, hsla(200, 100, 60, 0.22 * nudgePulse * lit));
		wg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = wg;
		c.beginPath(); c.arc(cx, wy, r0 * 0.72, 0, TAU); c.fill();
	}

	for (const cl of rotClouds) if (cl.pz >= 0) drawCloud(cl);
	for (const rb of ribbons) strokeRibbon3D(rb.pts, rb.hu, rb.w, rb.a, false);

	if (happyK > 0.15) {
		for (let i = 0; i < 12; i++) {
			const px = cx + Math.sin(i * 2.4 + t * 0.9) * r0 * 0.64;
			const py = cy + (((0.9 - ((t * 0.42 + i * 0.17) % 1.8)) * r0 * 0.72));
			const br = r0 * (0.055 + 0.045 * (i % 3));
			const bg = c.createRadialGradient(px, py, 0, px, py, br);
			bg.addColorStop(0, hsla([184, 46, 294, 202][i % 4], 100, 92, 0.68 * happyK * lit));
			bg.addColorStop(0.5, hsla([184, 46, 294, 202][i % 4], 100, 68, 0.25 * happyK * lit));
			bg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = bg;
			c.beginPath(); c.arc(px, py, br, 0, TAU); c.fill();
		}
	}

	const fresnel = c.createRadialGradient(cx, cy, r0 * 0.54, cx, cy, r0);
	fresnel.addColorStop(0, 'rgba(0,0,0,0)');
	fresnel.addColorStop(0.55, hsla(H(220), 100, 42, (0.24 - waitK * 0.14) * lit));
	fresnel.addColorStop(0.84, hsla(H(206), 100, 62, (0.60 + surpK * 0.34 + doneK * 0.22 - waitK * 0.36) * lit));
	fresnel.addColorStop(0.95, hsla(H(198), 100, 84, (0.80 + surpK * 0.22 - waitK * 0.46) * lit));
	fresnel.addColorStop(1, hsla(H(200), 100, 92, (0.48 - waitK * 0.28) * lit));
	c.fillStyle = fresnel;
	c.fillRect(cx - r0, cy - r0, r0 * 2, r0 * 2);

	c.save();
	c.translate(cx - r0 * 0.28, cy - r0 * 0.38);
	c.rotate(-0.55);
	c.scale(1.38, 0.70);
	const dome = c.createRadialGradient(0, 0, 0, 0, 0, r0 * 0.46);
	dome.addColorStop(0, `rgba(235,248,255,${((waitK > 0.3 ? 0.14 : 0.42) * lit).toFixed(3)})`);
	dome.addColorStop(0.48, hsla(H(204), 100, 78, (waitK > 0.3 ? 0.06 : 0.18) * lit));
	dome.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = dome;
	c.beginPath(); c.arc(0, 0, r0 * 0.46, 0, TAU); c.fill();
	c.restore();

	const botBounce = c.createRadialGradient(cx + r0 * 0.22, cy + r0 * 0.56, 0, cx + r0 * 0.22, cy + r0 * 0.56, r0 * 0.52);
	botBounce.addColorStop(0, hsla(H(252), 96, 62, (0.30 + happyK * 0.20 - waitK * 0.16) * lit));
	botBounce.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = botBounce;
	c.beginPath(); c.arc(cx + r0 * 0.22, cy + r0 * 0.56, r0 * 0.52, 0, TAU); c.fill();
	c.restore();

	c.save();
	c.globalCompositeOperation = 'lighter';
	c.lineCap = 'round';

	if (workK > 0.08) {
		for (let i = 0; i < 4; i++) {
			const a = (i / 4) * TAU + wu * 1.05 + (i % 2 ? 0.25 : -0.2);
			const lift = 1.12 + 0.14 * (0.5 + 0.5 * Math.sin(wu * 4.8 + i * 2.1));
			const [fx, fy] = clampPt(cx + Math.cos(a) * r0 * lift, cy + Math.sin(a) * r0 * lift, r0 * 0.18);
			c.save();
			c.translate(fx, fy);
			c.rotate(a + Math.PI * 0.5);
			c.scale(1.6, 0.52);
			const flG = c.createRadialGradient(0, 0, 0, 0, 0, r0 * 0.28);
			flG.addColorStop(0, hsla(i % 2 ? 188 : 210, 100, 92, 0.82 * workK * lit));
			flG.addColorStop(0.45, hsla(i % 2 ? 196 : 220, 100, 62, 0.36 * workK * lit));
			flG.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = flG;
			c.beginPath(); c.arc(0, 0, r0 * 0.28, 0, TAU); c.fill();
			c.restore();
		}
	}

	if (searchK > 0.08) {
		const [mx, my] = clampPt(cx + sDirX * r0 * 0.94, cy + sDirY * r0 * 0.94, r0 * 0.14);
		const menG = c.createRadialGradient(mx, my, 0, mx, my, r0 * 0.38);
		menG.addColorStop(0, hsla(190, 100, 96, 0.96 * searchK * lit));
		menG.addColorStop(0.40, hsla(200, 100, 68, 0.52 * searchK * lit));
		menG.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = menG;
		c.beginPath(); c.arc(mx, my, r0 * 0.38, 0, TAU); c.fill();
	}

	if (errK > 0.2) {
		for (let i = 0; i < 4; i++) {
			const a0 = i * 1.57 + (I.rm ? 0.3 : Math.sin(t * 7 + i * 2.3) * 0.4);
			const arcPts = [];
			for (let k = 0; k <= 10; k++) {
				const u = k / 10;
				const a = a0 + u * 0.55;
				const rr = r0 * (1.02 + Math.sin(Math.PI * u) * (0.14 + 0.08 * Math.sin(t * 28 + k * 3.1 + i)));
				const [px, py] = clampPt(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, r0 * 0.08);
				arcPts.push([px, py, 0.5, 1]);
			}
			strokeRibbon3D(arcPts, i % 2 ? 355 : 12, r0 * 0.018, 0.92 * errK * lit, false);
		}
	}

	const rimG = c.createConicGradient(-Math.PI * 0.72, cx, cy);
	const rimAlpha = (waitK > 0.3 ? 0.38 : 0.92) * lit;
	rimG.addColorStop(0, hsla(H(198), 100, 90, rimAlpha));
	rimG.addColorStop(0.28, hsla(H(214), 100, 72, rimAlpha * 0.72));
	rimG.addColorStop(0.56, hsla(H(244), 92, 58, rimAlpha * 0.46));
	rimG.addColorStop(0.82, hsla(H(216), 100, 72, rimAlpha * 0.74));
	rimG.addColorStop(1, hsla(H(198), 100, 90, rimAlpha));
	c.strokeStyle = rimG;
	c.lineWidth = Math.max(minW * 0.9, r0 * (waitK > 0.3 ? 0.013 : 0.022 + surpK * 0.016 + doneK * 0.008));
	c.beginPath(); c.arc(cx, cy, r0, 0, TAU); c.stroke();

	for (const s of I.sp) {
		const u = (t - s.t0) / s.life;
		if (u < 0 || u > 1) continue;
		const [px, py] = clampPt(
			cx + Math.cos(s.f + s.w * (t - s.t0)) * r0 * (1 + s.dr + (s.v || 0) * (t - s.t0)),
			cy + Math.sin(s.f + s.w * (t - s.t0)) * r0 * (1 + s.dr + (s.v || 0) * (t - s.t0)),
			r0 * 0.06
		);
		const a = Math.sin(Math.PI * u) * lit * (waitK > 0.3 ? 0.25 : 0.78);
		const pg = !I.spec.onDark && Math.hypot(px - cx, py - cy) > R;
		c.globalCompositeOperation = pg ? 'source-over' : 'lighter';
		c.fillStyle = hsla(H(206), 100, pg ? 55 : 78);
		c.globalAlpha = 0.32 * a;
		c.beginPath(); c.arc(px, py, r0 * s.sz * 2.4, 0, TAU); c.fill();
		c.fillStyle = pg ? hsla(H(220), 95, 42) : '#eef7ff';
		c.globalAlpha = a;
		c.beginPath(); c.arc(px, py, Math.max(minW * 0.55, r0 * s.sz * 0.9), 0, TAU); c.fill();
	}
	c.globalAlpha = 1;
	c.restore();
	drawEyes(I, c, cx, cy, R, '#ffffff', true);
};

const STILL_SPARKS = Array.from({ length: 16 }, (_, i) => {
	const life = 0.45, u = 0.25 + 0.5 * hash(i, 2);
	return { f: -0.5 + (hash(i, 1) - 0.5) * 0.5, w: (hash(i, 3) - 0.5) * 2.4, dr: 0.03 * hash(i, 6), v: 0.3 + 0.5 * hash(i, 4), sz: 0.012 + 0.012 * hash(i, 5), t0: 1.3 - u * life, life };
});

const tickWave = (d) => {
	const ahead = 32 - d;
	if (ahead < 2.5) return [smooth(2.5, 0, ahead), 1];
	if (ahead < 6.2) return [0, 1 - smooth(2.5, 3.1, ahead) * smooth(6.2, 5.6, ahead)];
	if (d < 12) return [1, 1];
	return [0.17 + 0.83 * Math.exp(-(d - 12) / 4.2), 1];
};
const drawTicks = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, N = 32, rin = R * 0.73, Lm = R * 0.27, W0 = R * 0.118, dark = !!I.spec.onDark, Hd = M.H ?? I.H;
	const fill = I.spec.faceFill || 'open';
	if (fill !== 'open') {
		const fl = I.fl + M.fl, lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.4);
		const q = [I.q[0] * 0.8 + M.gx, I.q[1] * 0.8 + M.gy];
		drawFaceTexture(I, c, x, y, R * 0.67, t, M.torch || q, lit, fl, fill);
	}

	const blur = I.rm ? 0 : clamp((Math.abs(I.hv) - 260) / 700, 0, 1) * 0.6 + clamp((Math.abs(I.twv) - 4) / 8, 0, 1) * 0.6;
	for (let k = 0; k < N; k++) {
		const deg = k * (360 / N), a = (deg * Math.PI) / 180;
		const D = (((deg - Hd) % 360) + 360) % 360;
		let [len, vis] = tickWave(D / (360 / N));

		len = mix(len, 0.5 + 0.12 * I.br + 0.5 * v.happy, v.even); vis = mix(vis, 1, v.even);

		const C = { len, vis, out: 0, phi: I.tw + (D * Math.PI) / 180 * 0.35 };
		for (const fn of M.cards) fn(C, deg, k);
		len = Math.max(0, C.len) * (1 - v.dim * 0.55); vis = clamp(C.vis, 0, 1);
		if (vis < 0.02) continue;

		const phi = C.phi, cw = Math.abs(Math.cos(phi)), sn = Math.sin(phi), side = Math.sign(sn * Math.cos(phi)) || 1;
		const w = Math.max(0.7 * I.dpr, W0 * cw), e = Math.max(0.6 * I.dpr, W0 * 0.11 * Math.abs(sn));
		const L = Math.max(w * 1.5, len * Lm + W0 * 0.12);

		let ink = clamp((0.16 + 0.84 * len ** 0.9) * (0.86 + 0.14 * Math.sin(t * 2.1 + a)) + 0.1 * Math.sin(2 * phi), 0.04, 1) * (1 - v.dim * 0.5);
		const tone = (k2) => {
			let l = dark ? 34 + k2 * 206 : 242 - k2 * 214, r = l, gr = l, b = l + 3;
			const red = v.red * (0.4 + 0.6 * k2);
			r = mix(r, 229, red); gr = mix(gr, 72, red); b = mix(b, 77, red);
			return [r, gr, b];
		};
		const f = tone(ink), ed = tone(clamp(ink + 0.35, 0, 1)), hi = tone(clamp(ink - 0.14, 0, 1));
		const jit = v.red * I.shk * Math.sin(k * 7 + t * 40) * R * 0.012;
		c.save();
		c.translate(x, y); c.rotate(a);
		c.translate(jit, 0);
		c.globalAlpha = vis;
		const y0 = -(rin + L + C.out * R);
		if (blur > 0.02) {
			const bw = mix(w, W0, blur * 0.7);
			c.fillStyle = `rgba(${f[0] | 0},${f[1] | 0},${f[2] | 0},${(0.35 * blur).toFixed(3)})`;
			c.beginPath(); c.roundRect(-bw / 2, y0, bw, L, bw / 2); c.fill();
		}

		c.fillStyle = `rgb(${ed[0] | 0},${ed[1] | 0},${ed[2] | 0})`;
		c.beginPath(); c.roundRect(-w / 2 + side * e * 0.5 - e * 0.5, y0, w + e, L, (w + e) / 2); c.fill();

		if (w > 1.2 * I.dpr) {
			const gx = side > 0 ? -w / 2 : w / 2, lgr = c.createLinearGradient(gx - side * e * 0.5, y0, -gx, y0 + L);
			lgr.addColorStop(0, `rgb(${hi[0] | 0},${hi[1] | 0},${hi[2] | 0})`); lgr.addColorStop(1, `rgb(${f[0] | 0},${f[1] | 0},${f[2] | 0})`);
			c.fillStyle = lgr;
			c.beginPath(); c.roundRect(-w / 2 - side * e * 0.5, y0, w, L, w / 2); c.fill();
		}
		c.restore();
	}
	const onDarkEye = dark || isDarkFaceFill(fill);
	drawEyes(I, c, x, y, R, onDarkEye ? '#f0f2f5' : '#1f2430', onDarkEye);
};

const rot3 = (p, yaw, pitch, roll = 0) => {
	const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
	const x1 = p[0] * cy + p[2] * sy, z1 = -p[0] * sy + p[2] * cy;
	const y2 = p[1] * cp - z1 * sp, z2 = p[1] * sp + z1 * cp;
	return [x1 * cr - y2 * sr, x1 * sr + y2 * cr, z2];
};

const proj3 = (p, x, y, R, dist = 3.5) => {
	const k = dist / (dist - p[2]);
	return [x + p[0] * R * k, y + p[1] * R * k, p[2], k];
};

const buildGeodesic = () => {
	const phi = (1 + Math.sqrt(5)) / 2;
	const raw = [
		[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
		[0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
		[phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
	];
	const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
	const verts = raw.map(norm);
	const faces = [
		[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
		[1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
		[3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
		[4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
	];
	const midCache = new Map();
	const mid = (a, b) => {
		const k = a < b ? `${a}_${b}` : `${b}_${a}`;
		if (midCache.has(k)) return midCache.get(k);
		const va = verts[a], vb = verts[b];
		const idx = verts.length;
		verts.push(norm([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]));
		midCache.set(k, idx);
		return idx;
	};
	const subFaces = [];
	for (const [a, b, d] of faces) {
		const ab = mid(a, b), bc = mid(b, d), ca = mid(d, a);
		subFaces.push([a, ab, ca], [b, bc, ab], [d, ca, bc], [ab, bc, ca]);
	}
	const edgeSet = new Set();
	const edges = [];
	for (const [a, b, d] of subFaces) {
		for (const [u, w] of [[a, b], [b, d], [d, a]]) {
			const k = u < w ? `${u}_${w}` : `${w}_${u}`;
			if (!edgeSet.has(k)) { edgeSet.add(k); edges.push([u, w]); }
		}
	}
	return { verts, edges, faces: subFaces };
};

const GEODESIC = buildGeodesic();

const drawAurora = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.45);
	const q = [I.q[0] * 0.8 + M.gx, I.q[1] * 0.8 + M.gy];
	const r0 = R * 0.94 * (1 + 0.02 * I.br);
	const sat = 96 * (1 - v.dim * 0.68);
	const sp = 0.55 + v.spin * 0.65;

	ground(c, x, y, r0 * 1.08, '3,2,24');
	const body = c.createRadialGradient(x - r0 * 0.16, y - r0 * 0.22, r0 * 0.04, x, y, r0);
	body.addColorStop(0, 'rgb(8,10,34)');
	body.addColorStop(0.62, 'rgb(4,4,24)');
	body.addColorStop(1, 'rgb(2,2,16)');
	c.fillStyle = body;
	c.beginPath(); c.arc(x, y, r0, 0, TAU); c.fill();

	c.save();
	c.beginPath(); c.arc(x, y, r0 * 0.99, 0, TAU); c.clip();
	c.globalCompositeOperation = 'lighter';

	const ribbons = [
		{ hu: 186, amp: 0.34, freq: 1.45, yOff: -0.18, ph: 0.0, rot: -0.28, w: 0.30, dir: 1 },
		{ hu: 222, amp: 0.30, freq: 1.75, yOff: 0.04, ph: 1.4, rot: 0.22, w: 0.26, dir: -0.85 },
		{ hu: 274, amp: 0.36, freq: 1.35, yOff: 0.22, ph: 2.8, rot: -0.16, w: 0.28, dir: 0.72 },
		{ hu: 318, amp: 0.28, freq: 1.95, yOff: -0.06, ph: 4.1, rot: 0.44, w: 0.22, dir: -1.1 },
		{ hu: 168, amp: 0.24, freq: 2.1, yOff: 0.14, ph: 5.2, rot: -0.46, w: 0.18, dir: 0.95 },
		{ hu: 344, amp: 0.22, freq: 1.6, yOff: -0.26, ph: 2.1, rot: 0.12, w: 0.16, dir: -0.65 },
	];

	for (const rb of ribbons) {
		const hu = toRed(rb.hu, v.red);
		const phase = I.ph * sp * rb.dir + rb.ph;
		c.save();
		c.translate(x + q[0] * r0 * 0.18, y + q[1] * r0 * 0.18);
		c.rotate(rb.rot + q[0] * 0.26);

		const N = 40;
		const pts = [];
		for (let i = 0; i <= N; i++) {
			const u = (i / N) * 2 - 1;
			const env = Math.cos(u * Math.PI * 0.5);
			const wave = Math.sin(u * Math.PI * rb.freq + phase) * rb.amp * env + Math.cos(u * Math.PI * 2.4 - phase * 0.7) * 0.09 * env;
			pts.push([u * r0 * 1.12, (rb.yOff + wave) * r0]);
		}

		c.beginPath();
		for (let i = 0; i <= N; i++) {
			if (i === 0) c.moveTo(pts[i][0], pts[i][1]); else c.lineTo(pts[i][0], pts[i][1]);
		}
		c.lineCap = 'round';
		c.strokeStyle = hsla(hu, sat, 54, 0.22 * lit);
		c.lineWidth = r0 * rb.w * 1.5;
		c.stroke();

		c.strokeStyle = hsla(hu, sat, 66, 0.34 * lit);
		c.lineWidth = r0 * rb.w * 0.58;
		c.stroke();

		c.strokeStyle = hsla(hu, 95, 88, 0.62 * lit);
		c.lineWidth = Math.max(minW * 0.8, r0 * 0.016);
		c.stroke();
		c.restore();
	}

	const coreBloom = c.createRadialGradient(x + q[0] * r0 * 0.22, y + q[1] * r0 * 0.22, 0, x, y, r0 * 0.68);
	coreBloom.addColorStop(0, hsla(toRed(196, v.red), sat, 78, 0.34 * lit));
	coreBloom.addColorStop(0.45, hsla(toRed(268, v.red), sat, 56, 0.18 * lit));
	coreBloom.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = coreBloom;
	c.fillRect(x - r0, y - r0, r0 * 2, r0 * 2);

	const dome = c.createRadialGradient(x - r0 * 0.26, y - r0 * 0.42, 0, x - r0 * 0.18, y - r0 * 0.32, r0 * 0.64);
	dome.addColorStop(0, 'rgba(255,255,255,0.44)');
	dome.addColorStop(0.36, 'rgba(210,235,255,0.12)');
	dome.addColorStop(1, 'rgba(255,255,255,0)');
	c.fillStyle = dome;
	c.beginPath(); c.ellipse(x - r0 * 0.16, y - r0 * 0.36, r0 * 0.54, r0 * 0.28, -0.32, 0, TAU); c.fill();

	const p = pattern(I, c, 'dither');
	const k = 1 / I.dpr;
	c.globalCompositeOperation = 'source-over';
	p.setTransform(new DOMMatrix([k * I.dpr, 0, 0, k * I.dpr, I.rm ? 0 : Math.floor(Math.random() * 96), I.rm ? 0 : Math.floor(Math.random() * 96)]));
	c.fillStyle = p; c.globalAlpha = 0.26;
	c.fillRect(x - r0, y - r0, r0 * 2, r0 * 2);
	c.restore();

	c.save();
	c.globalCompositeOperation = 'lighter';
	const rim = rainbow(c, x, y, v, 62, 1, I.ph * 0.28);
	c.beginPath(); c.arc(x, y, r0, 0, TAU);
	softGlow(c, rim, r0, [[0.14, 0.12], [0.065, 0.24], [0.025, 0.45]], lit * 0.9);
	c.strokeStyle = 'rgba(255,255,255,0.72)';
	c.globalAlpha = 0.65 * lit;
	c.lineWidth = Math.max(minW, r0 * 0.012);
	c.stroke();
	c.restore();

	drawEyes(I, c, x, y, R * 0.92, '#ffffff', true);
};

const drawLiquidBead = (I, c, bx, by, br, v, lit, huShift = 0) => {
	if (br < 0.8 || lit < 0.02) return;
	const sat = 92 * (1 - v.dim * 0.65);
	c.save();
	const bg = c.createRadialGradient(bx - br * 0.3, by - br * 0.32, br * 0.05, bx, by, br);
	bg.addColorStop(0, hsla(toRed(194 + huShift, v.red), sat * 0.7, 74, 0.92 * lit));
	bg.addColorStop(0.38, hsla(toRed(222 + huShift, v.red), sat * 0.85, 34, 0.94 * lit));
	bg.addColorStop(0.82, hsla(toRed(268 + huShift, v.red), sat, 18, 0.92 * lit));
	bg.addColorStop(1, hsla(toRed(196 + huShift, v.red), sat, 62, 0.88 * lit));
	c.fillStyle = bg;
	c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();

	c.fillStyle = `rgba(255,255,255,${(0.86 * lit).toFixed(3)})`;
	c.beginPath();
	c.ellipse(bx - br * 0.28, by - br * 0.3, br * 0.34, br * 0.2, -0.55, 0, TAU);
	c.fill();

	c.strokeStyle = hsla(toRed(196 + huShift, v.red), sat, 82, 0.72 * lit);
	c.lineWidth = Math.max(0.7 * I.dpr, br * 0.08);
	c.beginPath(); c.arc(bx, by, br, 0, TAU); c.stroke();
	c.restore();
};

const drawLiquid = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.45);
	const w = I.fw;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const rawHappy = Math.max(M.smile, w.done, I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 ? 0 : rawHappy;

	const qx = clamp(I.q[0] * 0.86 + M.gx, -0.78, 0.78);
	const qy = clamp(I.q[1] * 0.86 + M.gy, -0.78, 0.78);
	const qm = Math.hypot(qx, qy);
	const gz = Math.sqrt(Math.max(0.12, 1 - qm * qm));
	const gVec = [qx, qy, gz];
	const sat = 94 * (1 - v.dim * 0.65);

	const energy = clamp(0.5 + v.spin * 0.45 + fl * 0.65 + w.working * 0.5 + w.nudge * 0.55 + surpK * 0.4, 0.35, 1.65);
	const r0 = R * 0.94 * (1 + 0.025 * I.br + surpK * 0.085 - w.thinking * 0.04);
	const shakeX = v.red * Math.sin(t * 44) * R * 0.018;
	const cx = x + shakeX;
	const cy = y;

	const traceBlob = (ctx, scale = 1) => {
		const N = 84;
		ctx.beginPath();
		for (let i = 0; i <= N; i++) {
			const a = (i / N) * TAU;
			const ca = Math.cos(a), sa = Math.sin(a);
			const w1 = Math.sin(a * 3 + I.ph * 1.15);
			const w2 = 0.6 * Math.cos(a * 5 - I.ph * 1.55 + 0.8);
			const w3 = 0.38 * Math.sin(a * 2 + I.ph * 0.7 - 0.5);
			const pull = (ca * qx + sa * qy) * (0.085 + w.searching * 0.04);
			const slosh = confK * 0.075 * Math.sin(a * 2 - 0.7 + (I.rm ? 0 : Math.sin(t * 3.1) * 0.8));
			const spike = v.red * 0.078 * Math.sin(a * 9 + I.ph * 2.6) * (0.65 + 0.35 * Math.cos(a * 3 - t * 4));
			const jello = (w.nudge * 0.055 + happyK * 0.03) * Math.sin(a * 4 + t * 7.5);
			const rr = r0 * scale * (1 + (0.042 * w1 + 0.024 * w2 + 0.02 * w3) * energy + pull + slosh + spike + jello);
			const px = cx + ca * rr, py = cy + sa * rr;
			if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
		}
		ctx.closePath();
	};

	const halo = c.createRadialGradient(cx, cy, r0 * 0.55, cx, cy, R * 1.22);
	halo.addColorStop(0, hsla(toRed(212, v.red), sat, 56, (dark ? 0.32 : 0.14) * lit));
	halo.addColorStop(0.55, hsla(toRed(278, v.red), sat, 48, (dark ? 0.14 : 0.05) * lit));
	halo.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = halo; c.beginPath(); c.arc(cx, cy, R * 1.22, 0, TAU); c.fill();

	if (w.waiting > 0.01) {
		const u = mt(I, t, 'waiting'), k = w.waiting;
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		for (let i = 0; i < 3; i++) {
			const p = ((u * 0.55 + i / 3) % 1);
			const rr = r0 * (1.42 - 0.42 * p);
			const al = k * Math.sin(p * Math.PI) * 0.52 * lit;
			c.strokeStyle = hsla(toRed(196 + i * 24, v.red), sat, dark ? 70 : 48, al);
			c.lineWidth = Math.max(minW, R * 0.02 * (1 - p * 0.4));
			c.beginPath(); c.arc(cx, cy, rr, 0, TAU); c.stroke();
		}
		c.restore();
	}

	c.save();
	traceBlob(c, 1);
	const lx = cx - r0 * 0.28 + qx * r0 * 0.22, ly = cy - r0 * 0.3 + qy * r0 * 0.22;
	const base = c.createRadialGradient(lx, ly, r0 * 0.04, cx, cy, r0 * 1.12);
	base.addColorStop(0, hsla(toRed(212, v.red), 38, 34 * lit));
	base.addColorStop(0.28, hsla(toRed(226, v.red), 36, 15 * lit));
	base.addColorStop(0.7, hsla(toRed(244, v.red), 40, 7 * lit));
	base.addColorStop(1, hsla(toRed(224, v.red), 48, 18 * lit));
	c.fillStyle = base;
	c.fill();
	c.clip();

	c.globalCompositeOperation = 'lighter';
	const band = c.createLinearGradient(cx - r0, cy - r0 * 0.58, cx + r0, cy + r0 * 0.78);
	band.addColorStop(0, hsla(toRed(186, v.red), sat, 58, 0.34 * lit));
	band.addColorStop(0.34, hsla(toRed(272, v.red), sat, 52, 0.22 * lit));
	band.addColorStop(0.66, hsla(toRed(324, v.red), sat, 58, 0.28 * lit));
	band.addColorStop(1, hsla(toRed(196, v.red), sat, 68, 0.4 * lit));
	c.fillStyle = band;
	c.fillRect(cx - r0 * 1.2, cy - r0 * 1.2, r0 * 2.4, r0 * 2.4);

	for (let k = 0; k < 3; k++) {
		const a = I.ph * (k === 1 ? -0.38 : 0.44 + k * 0.12) + k * 2.1;
		const px = cx + Math.cos(a) * r0 * 0.44 + qx * r0 * 0.18;
		const py = cy + Math.sin(a) * r0 * 0.44 + qy * r0 * 0.18;
		const hu = toRed(k === 0 ? 188 : k === 1 ? 292 : 216, v.red);
		const pool = c.createRadialGradient(px, py, 0, px, py, r0 * 0.72);
		pool.addColorStop(0, hsla(hu, sat, 66, 0.28 * lit));
		pool.addColorStop(0.52, hsla(hu, sat, 52, 0.11 * lit));
		pool.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = pool;
		c.beginPath(); c.arc(px, py, r0 * 0.72, 0, TAU); c.fill();
	}

	const blinkK = clamp(I.blink, 0.07, 1);
	const openK = clamp(v.pupil * M.open * (1 + surpK * 0.38 + happyK * 0.12 - v.red * 0.34 - confK * 0.14), 0.22, 1.35);
	const th = clamp(0.36 * openK * (0.28 + 0.72 * blinkK), 0.05, 0.62);
	const icx = cx + r0 * Math.cos(th) * qx * 0.88;
	const icy = cy + r0 * Math.cos(th) * qy * 0.88;
	const ir = r0 * Math.sin(th);
	const rotI = Math.atan2(qy, qx);
	const irisCol = rainbow(c, icx, icy, v, 62, 1, I.ph * 0.4);
	const irisCore = rainbow(c, icx, icy, v, 88, 1, I.ph * 0.4);

	c.globalCompositeOperation = 'source-over';
	const well = c.createRadialGradient(icx, icy, ir * 0.12, icx, icy, ir * 1.45);
	well.addColorStop(0, 'rgba(2,3,16,0.92)');
	well.addColorStop(0.62, 'rgba(6,8,28,0.62)');
	well.addColorStop(1, 'rgba(6,8,28,0)');
	c.fillStyle = well;
	ell(c, icx, icy, rotI, ir * 1.45 * gz, ir * 1.45 * (0.32 + 0.68 * blinkK));
	c.fill();

	c.globalCompositeOperation = 'lighter';
	const drawMeniscus = (Rr, th2) => globeRing(c, cx, cy, Rr, gVec, th2);

	c.beginPath();
	const NF = 64;
	const lenF = 0.12 + 0.18 * openK;
	for (let i = 0; i < NF; i++) {
		const f = (i / NF) * TAU + I.ph * 0.18;
		const ln = lenF * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.7 + I.ph * 0.6)));
		const p0 = onGlobe(gVec, th + 0.015, f);
		const p1 = onGlobe(gVec, Math.min(1.42, th + ln), f);
		c.moveTo(cx + p0[0] * r0 * 0.88, cy + p0[1] * r0 * 0.88);
		c.lineTo(cx + p1[0] * r0 * 0.88, cy + p1[1] * r0 * 0.88);
	}
	c.strokeStyle = irisCol;
	c.globalAlpha = 0.24 * lit * (1 - happyK * 0.75) * blinkK;
	c.lineWidth = Math.max(minW * 0.55, r0 * 0.008);
	c.stroke();

	for (let i = 0; i < 3; i++) {
		const ringTh = Math.min(1.38, th * (1 + i * 0.18) + (surpK * 0.06 * i));
		drawMeniscus(r0 * 0.88, ringTh);
		c.strokeStyle = irisCol;
		c.globalAlpha = (0.34 - i * 0.09) * lit;
		c.lineWidth = Math.max(minW, r0 * (0.045 - i * 0.012));
		c.stroke();
	}

	drawMeniscus(r0 * 0.88, th);
	softGlow(c, irisCol, r0, [[0.09, 0.22], [0.042, 0.42], [0.018, 0.65]], lit);
	c.strokeStyle = irisCore;
	c.globalAlpha = 0.92 * lit;
	c.lineWidth = Math.max(minW, r0 * 0.014);
	c.stroke();
	c.strokeStyle = '#ffffff';
	c.globalAlpha = 0.68 * lit;
	c.lineWidth = Math.max(minW * 0.65, r0 * 0.0065);
	c.stroke();

	if (happyK > 0.05) {
		const warm = c.createRadialGradient(icx, icy, 0, icx, icy, r0 * 0.56);
		warm.addColorStop(0, hsla(toRed(46, v.red), 100, 76, 0.34 * happyK * lit));
		warm.addColorStop(0.55, hsla(toRed(196, v.red), 96, 62, 0.16 * happyK * lit));
		warm.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = warm;
		c.beginPath(); c.arc(icx, icy, r0 * 0.56, 0, TAU); c.fill();
	}

	if (w.listening > 0.01 || I.act === 'reading') {
		const rk = Math.max(w.listening || 0, I.act === 'reading' ? 1 : 0);
		for (let i = 0; i < 3; i++) {
			const ry = cy + (i - 1) * r0 * 0.26 + Math.sin(t * 2.2 + i) * r0 * 0.03;
			c.strokeStyle = hsla(toRed(192, v.red), sat, 76, 0.16 * rk * lit);
			c.lineWidth = Math.max(minW * 0.6, r0 * 0.009);
			c.beginPath(); c.moveTo(cx - r0 * 0.72, ry); c.quadraticCurveTo(cx + qx * r0 * 0.3, ry - r0 * 0.05, cx + r0 * 0.72, ry); c.stroke();
		}
	}

	const rimBounce = c.createRadialGradient(cx + r0 * 0.42, cy + r0 * 0.48, 0, cx + r0 * 0.34, cy + r0 * 0.38, r0 * 0.68);
	rimBounce.addColorStop(0, hsla(toRed(192, v.red), 96, 76, 0.48 * lit));
	rimBounce.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = rimBounce;
	c.fillRect(cx - r0 * 1.2, cy - r0 * 1.2, r0 * 2.4, r0 * 2.4);

	c.globalCompositeOperation = 'source-over';
	const dome = c.createRadialGradient(lx, ly, 0, lx, ly, r0 * 0.56);
	dome.addColorStop(0, 'rgba(255,255,255,0.82)');
	dome.addColorStop(0.28, 'rgba(220,242,255,0.28)');
	dome.addColorStop(1, 'rgba(220,242,255,0)');
	c.fillStyle = dome;
	c.beginPath(); c.ellipse(lx + r0 * 0.04, ly + r0 * 0.04, r0 * 0.42, r0 * 0.23, -0.52, 0, TAU); c.fill();

	const pat = pattern(I, c, 'dither');
	const dkScale = 1 / I.dpr;
	pat.setTransform(new DOMMatrix([dkScale * I.dpr, 0, 0, dkScale * I.dpr, I.rm ? 0 : Math.floor(Math.random() * 96), I.rm ? 0 : Math.floor(Math.random() * 96)]));
	c.fillStyle = pat; c.globalAlpha = 0.24;
	c.fillRect(cx - r0 * 1.15, cy - r0 * 1.15, r0 * 2.3, r0 * 2.3);
	c.restore();

	c.save();
	traceBlob(c, 1);
	const rimCol = rainbow(c, cx, cy, v, dark ? 70 : 50, 0.92, I.ph * 0.35);
	glowLine(c, rimCol, 'rgba(255,255,255,0.84)', Math.max(1.2 * I.dpr, R * 0.022), 0.78 * lit, 0.8 * I.dpr);
	c.restore();

	const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;

	if (w.thinking > 0.01) {
		const u = mt(I, t, 'thinking'), k = w.thinking;
		const tqx = qx, tqy = qy - 0.42, tql = Math.hypot(tqx, tqy) || 1;
		const tdx = tqx / tql, tdy = tqy / tql, side = tdx >= 0 ? 1 : -1;
		const cu = u % 4.2, D = [1.14, 1.38, 1.72], S = [0.068, 0.115, 0.24], BEND = [0, 0.05, 0.11];
		for (let i = 0; i < 3; i++) {
			const pin = clamp((cu - 0.15 - i * 0.28) / 0.34, 0, 1);
			const out = clamp((cu - 3.65 - (2 - i) * 0.08) / 0.32, 0, 1);
			const sc = (pin < 1 ? Math.max(0, backOut(pin)) : 1) * (1 - out);
			const bob = Math.sin(u * 2.4 + i * 1.4) * R * 0.028;
			let bx = cx + tdx * R * D[i] - tdy * side * BEND[i] * R;
			let by = cy + tdy * R * D[i] + tdx * side * BEND[i] * R + bob;
			const br = R * S[i] * sc;
			if (cw && ch) {
				const pad = br + 6;
				bx = clamp(bx, pad, cw - pad);
				by = clamp(by, pad, ch - pad);
			}
			drawLiquidBead(I, c, bx, by, br, v, k * lit, i * 28);
		}
	}

	if (w.working > 0.01) {
		const u = mt(I, t, 'working'), k = w.working;
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		for (let i = 0; i < 5; i++) {
			const ang = u * (2.2 + (i % 2) * 0.65) + (i / 5) * TAU;
			const tilt = 0.45 + (i % 3) * 0.38;
			const orbR = r0 * (1.24 + (i % 2) * 0.14);
			const p3 = rot3([Math.cos(ang) * orbR, Math.sin(ang) * orbR, 0], tilt, 0.55 + i * 0.2, i * 0.7);
			const bx = cx + p3[0], by = cy + p3[1];
			const tailA = ang - 0.32;
			const t3 = rot3([Math.cos(tailA) * orbR, Math.sin(tailA) * orbR, 0], tilt, 0.55 + i * 0.2, i * 0.7);
			c.strokeStyle = hsla(toRed(188 + i * 26, v.red), sat, dark ? 72 : 48, 0.42 * k * lit);
			c.lineWidth = Math.max(minW, R * 0.018);
			c.lineCap = 'round';
			c.beginPath(); c.moveTo(cx + t3[0], cy + t3[1]); c.lineTo(bx, by); c.stroke();
			drawLiquidBead(I, c, bx, by, R * (0.055 + (i % 2) * 0.02) * k, v, k * lit, i * 24);
		}
		c.restore();
	}

	if (w.searching > 0.01) {
		const u = mt(I, t, 'searching'), k = w.searching;
		const ga = Math.atan2(qy - 0.08, qx);
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		c.lineCap = 'round';
		for (let j = 0; j < 3; j++) {
			const p = (u / 1.35 + j / 3) % 1;
			const rr = r0 * (1.08 + 0.44 * p);
			c.beginPath(); c.arc(cx, cy, rr, ga - 0.56, ga + 0.56);
			c.strokeStyle = rainbow(c, cx, cy, v, dark ? 68 : 48, k * 0.78 * (1 - p) * lit, I.ph * 0.3);
			c.lineWidth = Math.max(minW, R * 0.032 * (1 - 0.5 * p));
			c.stroke();
		}
		const n = Math.floor(u / 2.2), fu = u - n * 2.2, fa = ga + (hash(n, 3) - 0.5) * 0.65;
		const tw = I.rm ? 0.8 : hump01(clamp((fu - 0.75) / 0.8, 0, 1));
		star(I, c, cx + Math.cos(fa) * r0 * 1.4, cy + Math.sin(fa) * r0 * 1.4, R * 0.11 * tw, hueAt(Math.cos(fa), Math.sin(fa)), k * tw);
		c.restore();
	}

	if (happyK > 0.05) {
		const mistN = 8;
		for (let i = 0; i < mistN; i++) {
			const p = I.rm ? 0.52 : ((t * 0.85 + i / mistN) % 1);
			const a = (i / mistN) * TAU + t * 0.45;
			const dist = r0 * (1.06 + 0.4 * p);
			const al = happyK * Math.sin(p * Math.PI) * lit;
			drawLiquidBead(I, c, cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, R * 0.048 * (1 - p * 0.45) * al, v, al, i * 32);
		}
	}

	if (surpK > 0.05) {
		const popN = 6;
		for (let i = 0; i < popN; i++) {
			const a = (i / popN) * TAU + 0.4;
			const dist = r0 * (1.05 + 0.38 * surpK);
			drawLiquidBead(I, c, cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, R * 0.062 * surpK, v, surpK * lit, i * 40);
		}
	}

	if (confK > 0.05) {
		const pts = [[0.62, -0.52, 0.10], [-0.58, -0.34, 0.075]];
		for (let i = 0; i < pts.length; i++) {
			const [dx, dy, sz] = pts[i];
			const bob = Math.sin(t * 2.8 + i * 2) * R * 0.04;
			const bx = cx + dx * r0 * 1.65, by = cy + dy * r0 * 1.65 + bob;
			drawLiquidBead(I, c, bx, by, R * sz * confK, v, confK * lit, i * 65);
		}
	}
};

const drawCore = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.5);
	const w = I.fw;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const rawHappy = Math.max(M.smile, w.done, I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 ? 0 : rawHappy;
	const readK = I.act === 'reading' ? 1 : 0;

	let qx = clamp(I.q[0] * 0.85 + M.gx, -0.82, 0.82);
	let qy = clamp(I.q[1] * 0.85 + M.gy, -0.82, 0.82);
	let readLine = 0;
	let readScan = 0;
	if (readK > 0.05 && !Array.isArray(I.gazeOverride)) {
		const cyc = I.rm ? 0.42 : (t * 0.82) % 3;
		readLine = Math.floor(cyc);
		const seg = cyc - readLine;
		readScan = seg < 0.82 ? mix(-0.72, 0.72, seg / 0.82) : mix(0.72, -0.72, (seg - 0.82) / 0.18);
		qx = readScan;
		qy = 0.24 + (readLine - 1) * 0.22;
	}
	const sat = 96 * (1 - v.dim * 0.65);

	const expand = 1 + 0.024 * I.br + surpK * 0.22 + w.nudge * 0.09 * Math.sin(t * 9) + happyK * 0.05;
	const r0 = R * 0.96 * expand;
	const shakeX = v.red * Math.sin(t * 46) * R * 0.02;
	const shakeY = v.red * Math.cos(t * 39) * R * 0.015;
	const cx = x + shakeX;
	const cy = y + shakeY;

	ground(c, cx, cy, r0 * 1.02, dark ? '2,3,18' : '6,10,24', dark ? 0.92 : 0.88);
	const bg = c.createRadialGradient(cx, cy, 0, cx, cy, r0 * 0.98);
	bg.addColorStop(0, dark ? 'rgb(7,12,34)' : 'rgb(10,16,40)');
	bg.addColorStop(0.62, dark ? 'rgb(3,5,22)' : 'rgb(7,11,30)');
	bg.addColorStop(1, 'rgba(2,3,16,0.92)');
	c.fillStyle = bg;
	c.beginPath(); c.arc(cx, cy, r0 * 0.98, 0, TAU); c.fill();

	const speedMul = 1 + w.working * 1.65 + w.searching * 0.65 + v.red * 1.15 - w.waiting * 0.4;
	const ph = I.ph * speedMul;
	const alignK = Math.max(happyK * 0.55, w.waiting * 0.72);

	const defs = [
		{ rad: 0.95, hu: 192, sp: 0.34, p0: 0.0, pitch: 0.44, roll: 0.18, w: 0.016, node: 0.2 },
		{ rad: 0.91, hu: 212, sp: -0.28, p0: 0.7, pitch: -0.68, roll: 0.84, w: 0.012, node: 1.5 },
		{ rad: 0.87, hu: 256, sp: 0.40, p0: 1.5, pitch: 1.08, roll: -0.45, w: 0.013, node: 2.9 },
		{ rad: 0.83, hu: 178, sp: -0.44, p0: 2.2, pitch: 0.22, roll: 1.28, w: 0.010, node: -1 },
		{ rad: 0.79, hu: 288, sp: 0.31, p0: 3.0, pitch: -0.94, roll: -1.12, w: 0.012, node: 4.1 },
		{ rad: 0.74, hu: 204, sp: -0.52, p0: 0.4, pitch: 0.78, roll: 0.52, w: 0.011, node: -1 },
		{ rad: 0.69, hu: 172, sp: 0.48, p0: 1.9, pitch: -0.35, roll: -0.78, w: 0.009, node: 5.3 },
		{ rad: 0.64, hu: 236, sp: -0.36, p0: 2.7, pitch: 1.24, roll: 0.94, w: 0.010, node: -1 },
		{ rad: 0.58, hu: 36, sp: 0.62, p0: 1.1, pitch: -0.56, roll: -0.32, w: 0.011, node: 0.9 },
		{ rad: 0.52, hu: 196, sp: -0.58, p0: 3.8, pitch: 0.64, roll: 1.48, w: 0.009, node: -1 },
		{ rad: 0.46, hu: 272, sp: 0.70, p0: 2.4, pitch: -1.12, roll: -0.64, w: 0.0085, node: 3.6 },
		{ rad: 0.40, hu: 186, sp: -0.76, p0: 4.5, pitch: 0.92, roll: 0.38, w: 0.008, node: -1 },
	];

	const baked = defs.map((g, idx) => {
		const skew = confK * (idx % 2 ? 0.55 : -0.55) * Math.sin(t * 2.6 + idx);
		const errJit = v.red * 0.24 * Math.sin(t * 14 + idx * 1.7);
		const targetPitch = readK > 0.05 ? mix(g.pitch, 1.38 + (idx % 3 - 1) * 0.14, readK * 0.78) : g.pitch;
		const targetRoll = readK > 0.05 ? mix(g.roll, 0, readK * 0.82) : g.roll;
		const yaw = ph * g.sp + g.p0 + qx * (0.65 - idx * 0.02) + errJit;
		const pitch = mix(targetPitch, 0.26 + qy * 0.45, alignK * 0.62) + qy * 0.46 + skew;
		const roll = mix(targetRoll, 0, alignK * 0.62) + qx * 0.2 + skew * 0.5;
		const rad = g.rad * (1 + surpK * 0.06 * (idx % 2 ? 1 : -0.4));
		const pts = [];
		const N = 56;
		for (let i = 0; i <= N; i++) {
			const a = (i / N) * TAU;
			const p3 = rot3([Math.cos(a) * rad, Math.sin(a) * rad, 0], yaw, pitch, roll);
			pts.push(proj3(p3, cx, cy, r0, 3.6));
		}
		let np = null;
		let trail = null;
		if (g.node >= 0 || w.working > 0.25) {
			const na = ph * (1.25 + w.working * 1.4) + (g.node >= 0 ? g.node : idx * 0.9);
			np = proj3(rot3([Math.cos(na) * rad, Math.sin(na) * rad, 0], yaw, pitch, roll), cx, cy, r0, 3.6);
			if (w.working > 0.1) {
				const ta = na - 0.36;
				trail = proj3(rot3([Math.cos(ta) * rad, Math.sin(ta) * rad, 0], yaw, pitch, roll), cx, cy, r0, 3.6);
			}
		}
		const hu = happyK > 0.15 && idx % 3 === 0 ? mix(g.hu, 44, happyK * 0.85) : g.hu;
		return { g, idx, hu, pts, np, trail };
	});

	if (w.waiting > 0.01) {
		const u = mt(I, t, 'waiting'), k = w.waiting;
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		for (let i = 0; i < 3; i++) {
			const p = (u * 0.55 + i / 3) % 1;
			const rr = r0 * (1.36 - 0.38 * p);
			c.strokeStyle = hsla(toRed(194 + i * 22, v.red), sat, dark ? 72 : 48, k * Math.sin(p * Math.PI) * 0.45 * lit);
			c.lineWidth = Math.max(minW, R * 0.014);
			c.beginPath(); c.arc(cx, cy, rr, 0, TAU); c.stroke();
		}
		c.restore();
	}

	const drawHalf = (front) => {
		c.save();
		c.globalCompositeOperation = 'lighter';
		if (v.red > 0.25) c.setLineDash([r0 * 0.14, r0 * 0.07]);
		for (const { g, idx, hu: rawHu, pts, np, trail } of baked) {
			const hu = toRed(rawHu, v.red);
			const alpha = (front ? 0.88 : 0.24) * lit;
			const col = hsla(hu, sat, front ? 66 : 52, alpha);
			const core = hsla(hu, 90, 92, alpha);
			c.beginPath();
			let drawing = false;
			for (let i = 0; i < pts.length; i++) {
				const p = pts[i];
				const ok = front ? p[2] >= 0 : p[2] < 0;
				if (ok) {
					if (!drawing) {
						if (i > 0) {
							const pr = pts[i - 1], f0 = -pr[2] / ((p[2] - pr[2]) || 1);
							c.moveTo(mix(pr[0], p[0], f0), mix(pr[1], p[1], f0));
							c.lineTo(p[0], p[1]);
						} else c.moveTo(p[0], p[1]);
						drawing = true;
					} else c.lineTo(p[0], p[1]);
				} else if (drawing) {
					const pr = pts[i - 1], f0 = -pr[2] / ((p[2] - pr[2]) || 1);
					c.lineTo(mix(pr[0], p[0], f0), mix(pr[1], p[1], f0));
					drawing = false;
				}
			}
			if (front) {
				glowLine(c, col, core, Math.max(minW, r0 * g.w * (1 + surpK * 0.35)), alpha, minW * 0.65);
			} else {
				c.strokeStyle = col;
				c.globalAlpha = alpha;
				c.lineWidth = Math.max(minW * 0.65, r0 * g.w * 0.65);
				c.stroke();
			}

			if (np && ((front && np[2] >= 0) || (!front && np[2] < 0))) {
				if (trail && w.working > 0.1) {
					c.strokeStyle = hsla(hu, 100, 82, (front ? 0.72 : 0.22) * w.working * lit);
					c.lineWidth = Math.max(minW, r0 * 0.014);
					c.beginPath(); c.moveTo(trail[0], trail[1]); c.lineTo(np[0], np[1]); c.stroke();
				}
				const nr = r0 * (front ? 0.085 : 0.05) * (1 + surpK * 0.45 + happyK * 0.25);
				const ng = c.createRadialGradient(np[0], np[1], 0, np[0], np[1], nr);
				ng.addColorStop(0, hsla(hu, 100, 90, (front ? 0.94 : 0.32) * lit));
				ng.addColorStop(1, 'rgba(0,0,0,0)');
				c.fillStyle = ng;
				c.beginPath(); c.arc(np[0], np[1], nr, 0, TAU); c.fill();
				c.fillStyle = '#ffffff';
				c.globalAlpha = (front ? 0.96 : 0.35) * lit;
				c.beginPath(); c.arc(np[0], np[1], Math.max(minW, r0 * (front ? 0.022 : 0.012) * (1 + surpK * 0.35)), 0, TAU); c.fill();
			}

			if (front && idx === 0) {
				c.strokeStyle = hsla(hu, sat, 80, 0.34 * lit);
				c.lineWidth = Math.max(minW * 0.55, r0 * 0.006);
				c.beginPath();
				for (let k = 0; k < pts.length - 1; k += 4) {
					const p = pts[k];
					if (p[2] < 0.05) continue;
					const dx = p[0] - cx, dy = p[1] - cy, dl = Math.hypot(dx, dy) || 1;
					c.moveTo(p[0], p[1]);
					c.lineTo(p[0] - (dx / dl) * r0 * 0.065, p[1] - (dy / dl) * r0 * 0.065);
				}
				c.stroke();
			}
		}
		c.setLineDash([]);
		c.restore();
	};

	drawHalf(false);

	c.save();
	c.globalCompositeOperation = 'lighter';
	const fx = cx + qx * r0 * 0.28;
	const fy = cy + qy * r0 * 0.28;
	const qm = Math.hypot(qx, qy);
	const gz = Math.sqrt(Math.max(0.16, 1 - Math.min(0.84, qm * qm)));
	const beamAng = readK > 0.05 ? Math.atan2(0.55 + (readLine - 1) * 0.2, readScan * 0.92)
		: w.thinking > 0.35 ? Math.atan2(qy - 0.55, qx || 0.38)
		: w.searching > 0.35 ? Math.atan2(qy - 0.12, qx || Math.sin(t * 2.1))
		: Math.atan2(qy, qx);
	const errFlick = v.red > 0.25 ? (0.35 + 0.65 * Math.abs(Math.sin(t * 23) * Math.cos(t * 13))) : 1;
	const beamStrength = clamp((0.36 + readK * 0.72 + w.searching * 0.75 + w.thinking * 0.42 + w.working * 0.45 + confK * 0.42 + happyK * 0.38 + surpK * 0.45) * errFlick, 0.18, 1.15);
	const beamLen = r0 * (readK > 0.05 ? 1.32 : w.searching > 0.35 ? 1.44 : w.thinking > 0.35 ? 1.34 : 1.18);
	const beamHalf = readK > 0.05 ? 0.24 : w.searching > 0.35 ? 0.32 : w.working > 0.35 ? 0.18 : 0.28;
	const beamDirMag = readK > 0.05 || w.searching > 0.35 || w.thinking > 0.35 ? 1 : clamp(qm * 1.45, 0.25, 1);
	const beamHu = toRed(happyK > 0.25 ? 46 : readK > 0.05 ? 190 : 198, v.red);

	for (let bi = 0; bi < 4; bi++) {
		const hw = beamHalf * (0.36 + (0.64 * bi) / 3);
		const al = (0.11 + (3 - bi) * 0.045) * beamStrength * beamDirMag * lit;
		const gr = c.createRadialGradient(fx, fy, r0 * 0.06, fx, fy, beamLen);
		gr.addColorStop(0, hsla(beamHu, 100, 88, al * 1.35));
		gr.addColorStop(0.38, hsla(beamHu, sat, 66, al * 0.78));
		gr.addColorStop(0.82, hsla(toRed(beamHu + 28, v.red), sat, 52, al * 0.16));
		gr.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = gr;
		c.beginPath();
		c.moveTo(fx, fy);
		c.arc(fx, fy, beamLen, beamAng - hw, beamAng + hw);
		c.closePath();
		c.fill();
	}

	const spineX = fx + Math.cos(beamAng) * beamLen * 0.76;
	const spineY = fy + Math.sin(beamAng) * beamLen * 0.76;
	const spGrad = c.createLinearGradient(fx, fy, spineX, spineY);
	spGrad.addColorStop(0, hsla(beamHu, 100, 94, 0.55 * beamStrength * beamDirMag * lit));
	spGrad.addColorStop(0.65, hsla(beamHu, 95, 76, 0.16 * beamStrength * beamDirMag * lit));
	spGrad.addColorStop(1, 'rgba(0,0,0,0)');
	c.strokeStyle = spGrad;
	c.lineWidth = Math.max(minW, r0 * 0.018);
	c.lineCap = 'round';
	c.beginPath(); c.moveTo(fx, fy); c.lineTo(spineX, spineY); c.stroke();

	if (readK > 0.05) {
		for (let li = 0; li < 3; li++) {
			const ly = cy + r0 * (0.58 + li * 0.17);
			const halfW = r0 * (li === 2 ? 0.42 : 0.62);
			const active = li === readLine;
			c.strokeStyle = hsla(toRed(194, v.red), sat, active ? 80 : 62, (active ? 0.52 : 0.16) * lit);
			c.lineWidth = Math.max(minW, r0 * (active ? 0.018 : 0.01));
			c.beginPath();
			c.moveTo(cx - halfW, ly);
			c.lineTo(cx + halfW, ly);
			c.stroke();
			if (active) {
				const px = cx + clamp(readScan * 0.78, -1, 1) * halfW;
				const pg = c.createRadialGradient(px, ly, 0, px, ly, r0 * 0.22);
				pg.addColorStop(0, '#ffffff');
				pg.addColorStop(0.35, hsla(192, 100, 76, 0.85 * lit));
				pg.addColorStop(1, 'rgba(0,0,0,0)');
				c.fillStyle = pg;
				c.beginPath(); c.arc(px, ly, r0 * 0.22, 0, TAU); c.fill();
			}
		}
	}

	const emitterR = r0 * (0.21 + surpK * 0.05 + happyK * 0.025 - v.red * 0.03);
	const blinkK = clamp(I.blink, 0.16, 1);

	const haloCore = c.createRadialGradient(fx, fy, emitterR * 0.2, fx, fy, emitterR * 2.1);
	haloCore.addColorStop(0, hsla(beamHu, 100, 88, 0.72 * lit));
	haloCore.addColorStop(0.45, hsla(toRed(214, v.red), sat, 58, 0.32 * lit));
	haloCore.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = haloCore;
	c.beginPath(); c.arc(fx, fy, emitterR * 2.1, 0, TAU); c.fill();

	c.globalCompositeOperation = 'source-over';
	const shellG = c.createRadialGradient(fx - emitterR * 0.25, fy - emitterR * 0.28, emitterR * 0.08, fx, fy, emitterR);
	shellG.addColorStop(0, hsla(beamHu, 55, 26, 0.94));
	shellG.addColorStop(0.65, 'rgba(7,12,28,0.96)');
	shellG.addColorStop(1, 'rgba(3,5,16,0.98)');
	c.fillStyle = shellG;
	c.beginPath(); c.arc(fx, fy, emitterR, 0, TAU); c.fill();

	c.globalCompositeOperation = 'lighter';
	c.strokeStyle = hsla(beamHu, 96, 78, 0.75 * lit);
	c.lineWidth = Math.max(minW, r0 * 0.015);
	c.beginPath(); c.arc(fx, fy, emitterR, 0, TAU); c.stroke();

	const lensX = fx + qx * emitterR * 0.28;
	const lensY = fy + qy * emitterR * 0.28;
	const lensR = emitterR * (0.62 + surpK * 0.18 - v.red * 0.16);
	const lensRot = Math.atan2(qy, qx);

	if (happyK > 0.15) {
		c.strokeStyle = hsla(beamHu, 100, 88, 0.95 * lit);
		c.lineWidth = Math.max(minW * 1.4, r0 * 0.022);
		c.beginPath();
		c.arc(lensX, lensY + lensR * 0.2, lensR * 0.78, Math.PI * 1.15, Math.PI * 1.85);
		c.stroke();
	} else {
		const irisG = c.createRadialGradient(lensX, lensY, 0, lensX, lensY, lensR);
		irisG.addColorStop(0, '#ffffff');
		irisG.addColorStop(0.38, hsla(beamHu, 100, 82, 0.95 * lit));
		irisG.addColorStop(0.78, hsla(toRed(beamHu + 24, v.red), sat, 54, 0.52 * lit));
		irisG.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = irisG;
		ell(c, lensX, lensY, lensRot, lensR * gz, lensR * blinkK);
		c.fill();

		c.strokeStyle = '#ffffff';
		c.globalAlpha = 0.85 * lit;
		c.lineWidth = Math.max(minW * 0.75, r0 * 0.01);
		ell(c, lensX, lensY, lensRot, lensR * 0.82 * gz, lensR * 0.82 * blinkK);
		c.stroke();
	}

	const flareL = emitterR * (1.35 + happyK * 0.5 + surpK * 0.6) * blinkK;
	c.strokeStyle = '#ffffff';
	c.globalAlpha = 0.56 * lit;
	c.lineWidth = Math.max(minW * 0.55, r0 * 0.0075);
	c.beginPath();
	c.moveTo(lensX - flareL, lensY); c.lineTo(lensX + flareL, lensY);
	c.moveTo(lensX, lensY - flareL * 0.65); c.lineTo(lensX, lensY + flareL * 0.65);
	c.stroke();
	c.restore();

	drawHalf(true);

	c.save();
	c.globalCompositeOperation = 'lighter';
	c.beginPath(); c.arc(cx, cy, r0, 0, TAU);
	c.strokeStyle = hsla(toRed(204, v.red), sat, 72, 0.22 * lit);
	c.lineWidth = Math.max(minW, r0 * 0.011);
	c.stroke();
	c.restore();

	const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;

	if (w.thinking > 0.01) {
		const u = mt(I, t, 'thinking'), k = w.thinking;
		const tqx = qx, tqy = qy - 0.45, tql = Math.hypot(tqx, tqy) || 1;
		const tdx = tqx / tql, tdy = tqy / tql, side = tdx >= 0 ? 1 : -1;
		const cu = u % 4.2, D = [1.14, 1.38, 1.72], S = [0.065, 0.11, 0.22], BEND = [0, 0.05, 0.11];
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		for (let i = 0; i < 3; i++) {
			const pin = clamp((cu - 0.15 - i * 0.28) / 0.34, 0, 1);
			const out = clamp((cu - 3.65 - (2 - i) * 0.08) / 0.32, 0, 1);
			const sc = (pin < 1 ? Math.max(0, backOut(pin)) : 1) * (1 - out);
			const bob = Math.sin(u * 2.2 + i * 1.4) * R * 0.025;
			let bx = cx + tdx * R * D[i] - tdy * side * BEND[i] * R;
			let by = cy + tdy * R * D[i] + tdx * side * BEND[i] * R + bob;
			const br = R * S[i] * sc;
			if (br < 1.2) continue;
			if (cw && ch) {
				const pad = br + 6;
				bx = clamp(bx, pad, cw - pad);
				by = clamp(by, pad, ch - pad);
			}
			const hu = toRed(192 + i * 36, v.red);
			c.strokeStyle = hsla(hu, sat, dark ? 76 : 44, k * 0.85 * lit);
			c.lineWidth = Math.max(minW, br * 0.12);
			ell(c, bx, by, u * (1.2 + i * 0.5), br, br * 0.48);
			c.stroke();
			ell(c, bx, by, -u * (0.9 + i * 0.4) + 1.1, br * 0.88, br * 0.42);
			c.stroke();
			c.fillStyle = dark ? '#ffffff' : hsla(hu, 90, 42, 1);
			c.beginPath(); c.arc(bx, by, Math.max(minW, br * 0.16), 0, TAU); c.fill();
		}
		c.restore();
	}

	if (w.searching > 0.01) {
		const u = mt(I, t, 'searching'), k = w.searching;
		const ga = Math.atan2(qy - 0.08, qx);
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		c.lineCap = 'round';
		for (let j = 0; j < 3; j++) {
			const p = (u / 1.3 + j / 3) % 1;
			const rr = r0 * (1.06 + 0.42 * p);
			c.beginPath(); c.arc(cx, cy, rr, ga - 0.52, ga + 0.52);
			c.strokeStyle = hsla(toRed(190 + j * 28, v.red), sat, dark ? 72 : 46, k * 0.8 * (1 - p) * lit);
			c.lineWidth = Math.max(minW, R * 0.02 * (1 - 0.4 * p));
			c.stroke();
		}
		const n = Math.floor(u / 2.2), fu = u - n * 2.2, fa = ga + (hash(n, 3) - 0.5) * 0.6;
		const tw = I.rm ? 0.8 : hump01(clamp((fu - 0.7) / 0.85, 0, 1));
		star(I, c, cx + Math.cos(fa) * r0 * 1.38, cy + Math.sin(fa) * r0 * 1.38, R * 0.12 * tw, hueAt(Math.cos(fa), Math.sin(fa)), k * tw);
		c.restore();
	}

	if (happyK > 0.08) {
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		c.lineCap = 'round';
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * TAU + t * 0.45;
			const pulse = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.3);
			const rA = r0 * 1.06, rB = r0 * (1.16 + 0.16 * pulse * happyK);
			c.strokeStyle = hsla(toRed(i % 2 ? 46 : 194, v.red), sat, dark ? 78 : 48, happyK * (0.45 + 0.45 * pulse) * lit);
			c.lineWidth = Math.max(minW, R * 0.015);
			c.beginPath(); c.moveTo(cx + Math.cos(a) * rA, cy + Math.sin(a) * rA); c.lineTo(cx + Math.cos(a) * rB, cy + Math.sin(a) * rB); c.stroke();
		}
		c.restore();
	}

	if (confK > 0.08) {
		const pts = [[0.62, -0.52, 0.36], [-0.58, -0.34, 0.28]];
		for (let i = 0; i < pts.length; i++) {
			const [dx, dy, sz] = pts[i];
			const bob = Math.sin(t * 2.6 + i * 2) * R * 0.04;
			qmark(I, c, cx + dx * r0 * 1.48, cy + dy * r0 * 1.48 + bob, R * sz * confK, confK, (i % 2 ? -0.18 : 0.18));
		}
	}
};

const drawFlux = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.45);
	const q = [I.q[0] * 0.8 + M.gx, I.q[1] * 0.8 + M.gy];
	const r0 = R * 0.94 * (1 + 0.02 * I.br);
	const sat = 96 * (1 - v.dim * 0.65);

	ground(c, x, y, r0 * 1.04, '2,3,18');
	const bg = c.createRadialGradient(x, y, 0, x, y, r0);
	bg.addColorStop(0, 'rgb(5,10,28)');
	bg.addColorStop(0.7, 'rgb(3,4,20)');
	bg.addColorStop(1, 'rgb(2,2,14)');
	c.fillStyle = bg;
	c.beginPath(); c.arc(x, y, r0, 0, TAU); c.fill();

	const yaw = I.ph * 0.36 + q[0] * 0.62;
	const pitch = 0.48 + Math.sin(I.ph * 0.22) * 0.14 + q[1] * 0.56;
	const roll = 0.28 + q[0] * 0.22;

	const LOOPS = 16;
	const STEPS = 32;
	const baked = [];
	for (let i = 0; i < LOOPS; i++) {
		const phi = (i / LOOPS) * TAU;
		const cp = Math.cos(phi), sp = Math.sin(phi);
		const shell = i % 2 === 0 ? 0.94 : 0.72;
		const pts = [];
		for (let j = 0; j <= STEPS; j++) {
			const th = (j / STEPS) * Math.PI;
			const st = Math.sin(th);
			const ct = Math.cos(th);
			const bulge = shell * (0.12 + 0.88 * Math.pow(st, 1.35));
			const px = bulge * st * cp;
			const py = -shell * 0.82 * ct;
			const pz = bulge * st * sp;
			pts.push(proj3(rot3([px, py, pz], yaw, pitch, roll), x, y, r0, 3.6));
		}
		baked.push({ i, hu: toRed(186 + (i / LOOPS) * 96, v.red), pts });
	}

	const drawPass = (front) => {
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (const { i, hu, pts } of baked) {
			const col = hsla(hu, sat, front ? 68 : 50, (front ? 0.78 : 0.22) * lit);
			c.beginPath();
			let on = false;
			for (let j = 0; j < pts.length; j++) {
				const p = pts[j];
				const ok = front ? p[2] >= 0 : p[2] < 0;
				if (ok) {
					if (!on) { c.moveTo(p[0], p[1]); on = true; }
					else c.lineTo(p[0], p[1]);
				} else {
					on = false;
				}
			}
			if (front) {
				c.strokeStyle = col;
				c.lineWidth = Math.max(minW * 1.8, r0 * 0.026);
				c.globalAlpha = 0.24 * lit;
				c.stroke();
				c.strokeStyle = hsla(hu, 92, 86, 0.82 * lit);
				c.lineWidth = Math.max(minW * 0.7, r0 * 0.009);
				c.globalAlpha = 0.85 * lit;
				c.stroke();
			} else {
				c.strokeStyle = col;
				c.lineWidth = Math.max(minW * 0.6, r0 * 0.007);
				c.globalAlpha = 0.24 * lit;
				c.stroke();
			}

			if (front && i % 2 === 0) {
				const pulsePos = ((I.ph * (0.45 + v.spin * 0.35) + i * 0.19) % 1) * (STEPS - 4);
				const idx = Math.max(1, Math.min(STEPS - 2, Math.floor(pulsePos)));
				const p = pts[idx];
				if (p[2] >= 0) {
					const pg = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r0 * 0.068);
					pg.addColorStop(0, '#ffffff');
					pg.addColorStop(0.4, hsla(hu, 100, 74, 0.7 * lit));
					pg.addColorStop(1, 'rgba(0,0,0,0)');
					c.fillStyle = pg;
					c.globalAlpha = 0.9 * lit;
					c.beginPath(); c.arc(p[0], p[1], r0 * 0.068, 0, TAU); c.fill();
				}
			}
		}
		c.restore();
	};

	drawPass(false);

	const pN = proj3(rot3([0, -0.76, 0], yaw, pitch, roll), x, y, r0, 3.6);
	const pS = proj3(rot3([0, 0.76, 0], yaw, pitch, roll), x, y, r0, 3.6);
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const pp of [pN, pS]) {
		const pg = c.createRadialGradient(pp[0], pp[1], 0, pp[0], pp[1], r0 * 0.28);
		pg.addColorStop(0, hsla(toRed(194, v.red), 100, 86, 0.62 * lit));
		pg.addColorStop(0.5, hsla(toRed(238, v.red), sat, 54, 0.22 * lit));
		pg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = pg;
		c.beginPath(); c.arc(pp[0], pp[1], r0 * 0.28, 0, TAU); c.fill();
	}
	c.restore();

	drawPass(true);

	c.save();
	c.globalCompositeOperation = 'lighter';
	c.beginPath(); c.arc(x, y, r0, 0, TAU);
	c.strokeStyle = hsla(toRed(206, v.red), sat, 72, 0.22 * lit);
	c.lineWidth = Math.max(minW, r0 * 0.011);
	c.stroke();
	c.restore();

	drawEyes(I, c, x, y, R * 0.84, '#ffffff', true);
};

const drawMiniOcta = (c, cx, cy, r, ang, col, lw) => {
	const pts = [
		[0, -1, 0], [0, 1, 0],
		[Math.cos(ang), 0, Math.sin(ang)],
		[-Math.sin(ang), 0, Math.cos(ang)],
		[-Math.cos(ang), 0, -Math.sin(ang)],
		[Math.sin(ang), 0, -Math.cos(ang)],
	].map((p) => {
		const p2 = rot3(p, ang * 0.6, 0.45, 0.2);
		return [cx + p2[0] * r, cy + p2[1] * r];
	});
	const ed = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 3], [3, 4], [4, 5], [5, 2]];
	c.beginPath();
	for (const [a, b] of ed) { c.moveTo(pts[a][0], pts[a][1]); c.lineTo(pts[b][0], pts[b][1]); }
	c.strokeStyle = col;
	c.lineWidth = lw;
	c.stroke();
};

const drawMesh = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.58) * v.glow * (1 + fl * 0.45);
	const w = I.fw;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const doneK = w.done;
	const rawHappy = Math.max(I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 || doneK > 0.25 ? 0 : rawHappy;
	const readK = I.act === 'reading' ? 1 : 0;
	const thinkK = w.thinking;
	const searchK = w.searching;
	const workK = w.working;
	const waitK = w.waiting;
	const nudgeK = w.nudge;

	const qx = clamp(I.q[0] * 0.82 + M.gx, -0.82, 0.82);
	const qy = clamp(I.q[1] * 0.82 + M.gy, -0.82, 0.82);
	const sat = 96 * (1 - v.dim * 0.62);

	const baseHu = toRed(
		doneK > 0.35 ? 160 :
		happyK > 0.25 ? 36 :
		thinkK > 0.35 ? 262 :
		workK > 0.35 ? 184 :
		waitK > 0.35 ? 224 :
		198,
		v.red,
	);

	const nu = mt(I, t, 'nudge');
	const su2 = mt(I, t, 'searching');
	const tu = mt(I, t, 'thinking');
	const wu = mt(I, t, 'working');
	const wtu = mt(I, t, 'waiting');

	const happyBounce = happyK * (I.rm ? -0.06 : -Math.abs(Math.sin(t * 3.4)) * 0.10) * R;
	const shakeX = v.red * (I.rm ? 0.025 : Math.sin(t * 48)) * R * 0.028;
	const cx = x + shakeX;
	const cy = y + happyBounce + waitK * R * 0.04;
	const waitCompact = 1 - waitK * 0.14;
	const r0 = R * 0.94 * waitCompact * (1 + 0.02 * I.br * (1 - waitK * 0.5) + surpK * 0.12 + happyK * 0.04);

	const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
	const clampPt = (px, py, pad) => [cw ? clamp(px, pad, cw - pad) : px, ch ? clamp(py, pad, ch - pad) : py];

	const speedMul = (1 + workK * 1.4 + searchK * 0.7 + happyK * 0.85) * (1 - waitK * 0.82);
	const yaw = I.ph * 0.26 * speedMul + qx * 0.78;
	const pitch = 0.34 + Math.sin(I.ph * 0.2) * 0.14 * (1 - waitK * 0.75) + qy * 0.6;
	const roll = qx * 0.16 + confK * 0.24 * (I.rm ? 1 : Math.sin(t * 1.9));

	const scanY = readK > 0.05 ? (I.rm ? -0.08 : Math.sin(t * 2.0) * 0.80) : 9;
	const nudgeWaveY = nudgeK > 0.05 ? mix(1.12, -1.12, I.rm ? 0.5 : ((nu * 0.95) % 1)) : 9;
	const waitWaveY = waitK > 0.05 ? Math.sin(wtu * 1.0) * 0.55 : 9;
	const searchAng = I.rm ? 0.44 : Math.sin(su2 * 1.45) * 1.05;
	const sDirX = Math.sin(searchAng) >= 0 ? Math.max(0.55, Math.sin(searchAng)) : Math.min(-0.55, Math.sin(searchAng));
	const sDirY = I.rm ? -0.18 : Math.cos(su2 * 1.9) * 0.32;
	const sLen = Math.hypot(sDirX, sDirY, 0.5) || 1;
	const sUx = sDirX / sLen, sUy = sDirY / sLen, sUz = 0.5 / sLen;

	const thinkLobes = thinkK > 0.05 ? [
		{ ang: -0.68 + (I.rm ? 0 : 0.14 * Math.sin(tu * 0.85)), reach: 1.72, headR: 0.42, wave: I.rm ? 1 : 0.68 + 0.32 * (0.5 + 0.5 * Math.sin(tu * 1.15)), hu: 268 },
	].map((lb) => {
		const lx = Math.cos(lb.ang), ly = Math.sin(lb.ang), lz = 0.36;
		const ll = Math.hypot(lx, ly, lz) || 1;
		return { ...lb, ux: lx / ll, uy: ly / ll, uz: lz / ll };
	}) : [];

	const tv = GEODESIC.verts.map((p, i) => {
		const hemi = p[1] >= 0 ? 1 : -1;
		const confTwist = confK * hemi * (0.78 + 0.22 * Math.sin(t * 2.4));
		const confGapY = confK * hemi * 0.14;
		const confShiftX = confK * hemi * 0.12 * (I.rm ? 1 : Math.cos(t * 2.1));
		const errAmp = v.red * (0.18 * Math.sin(t * 16 + i * 2.3) + 0.12 * Math.cos(i * 4.1));
		const burst = surpK * (0.14 + 0.12 * (i % 3) * 0.5);
		const nudgeBump = nudgeK > 0.05 ? 0.20 * nudgeK * Math.exp(-(((p[1] - nudgeWaveY) / 0.26) ** 2)) : 0;
		const waitBreath = waitK * 0.03 * Math.sin(wtu * 1.2 + p[1] * 2.2);
		const sc = 0.92 * (1 + errAmp + burst + nudgeBump + waitBreath);
		const rp = rot3([p[0] * sc + confShiftX, p[1] * sc + confGapY, p[2] * sc], yaw + confTwist, pitch, roll);
		if (thinkLobes.length) {
			let swell = 0;
			const rl = Math.hypot(rp[0], rp[1], rp[2]) || 1;
			for (const lb of thinkLobes) {
				const d = Math.max(0, (rp[0] * lb.ux + rp[1] * lb.uy + rp[2] * lb.uz) / rl);
				swell += (d ** 3) * lb.wave * 0.16 * thinkK;
			}
			return [rp[0] * (1 + swell), rp[1] * (1 + swell), rp[2] * (1 + swell)];
		}
		return rp;
	});
	const pv = tv.map((p) => proj3(p, cx, cy, r0, 3.6));

	const gazeZ = Math.sqrt(Math.max(0.12, 1 - Math.min(0.88, qx * qx + qy * qy)));

	const facesSorted = GEODESIC.faces.map((f, fi) => {
		const [a, b, d] = f;
		const fx = (tv[a][0] + tv[b][0] + tv[d][0]) / 3;
		const fy = (tv[a][1] + tv[b][1] + tv[d][1]) / 3;
		const fz = (tv[a][2] + tv[b][2] + tv[d][2]) / 3;
		return { fi, a, b, d, fx, fy, fz };
	}).sort((u1, u2) => u1.fz - u2.fz);

	c.save();

	const amb = c.createRadialGradient(cx, cy, r0 * 0.12, cx, cy, r0 * 1.26);
	amb.addColorStop(0, hsla(baseHu, sat, 52, (dark ? 0.22 : 0.09) * lit));
	amb.addColorStop(0.55, hsla(toRed(baseHu + 66, v.red), sat, 46, (dark ? 0.10 : 0.03) * lit));
	amb.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = amb;
	c.beginPath(); c.arc(cx, cy, r0 * 1.26, 0, TAU); c.fill();

	for (const fc of facesSorted) {
		if (fc.fz >= 0) continue;
		const pA = pv[fc.a], pB = pv[fc.b], pD = pv[fc.d];
		c.fillStyle = v.red > 0.25 ? 'rgba(32,6,18,0.84)' : (dark ? 'rgba(7,15,38,0.82)' : 'rgba(11,20,48,0.84)');
		c.beginPath();
		c.moveTo(pA[0], pA[1]); c.lineTo(pB[0], pB[1]); c.lineTo(pD[0], pD[1]);
		c.closePath();
		c.fill();
		c.strokeStyle = hsla(toRed(baseHu + 34, v.red), sat, 52, (waitK > 0.3 ? 0.16 : 0.24) * lit);
		c.lineWidth = Math.max(minW * 0.55, r0 * 0.0065);
		c.stroke();
	}

	c.save();
	c.globalCompositeOperation = 'lighter';
	const coreR = r0 * (0.34 + thinkK * 0.12 + surpK * 0.12 + doneK * 0.06);
	drawMiniOcta(c, cx, cy, coreR, -yaw * 1.4 + t * (0.7 + thinkK * 2.4), hsla(toRed(thinkK > 0.2 ? 286 : baseHu + 30, v.red), 100, 80, (0.45 + thinkK * 0.45 + doneK * 0.3) * lit), Math.max(minW, r0 * 0.015));
	if (thinkK > 0.1) {
		drawMiniOcta(c, cx, cy, coreR * 0.58, yaw * 2.2 - t * 3.1, hsla(188, 100, 88, 0.72 * thinkK * lit), Math.max(minW * 0.8, r0 * 0.011));
	}

	if (surpK > 0.12) {
		c.beginPath();
		for (let i = 0; i < pv.length; i++) {
			if (tv[i][2] < 0) continue;
			c.moveTo(cx, cy);
			c.lineTo(pv[i][0], pv[i][1]);
		}
		c.strokeStyle = hsla(192, 100, 88, 0.38 * surpK * lit);
		c.lineWidth = Math.max(minW * 0.7, r0 * 0.0085);
		c.stroke();
	}

	const checkSeg = (px, py, ax, ay, bx, by) => {
		const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
		const k = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
		return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
	};

	const liftedFaces = [];
	for (const fc of facesSorted) {
		if (fc.fz < 0) continue;
		const { fi, a, b, d, fx, fy, fz } = fc;
		const isWorkTile = workK > 0.1 && (fi % 9 === Math.floor(wu * 2.2) % 9 || fi % 9 === (Math.floor(wu * 2.2) + 4) % 9);
		const isSurpSplit = surpK > 0.1;
		const isErrShard = v.red > 0.25 && fi % 3 !== 0;
		const isHappyPop = happyK > 0.15 && Math.sin(t * 4.4 + fi * 1.1) > 0.35;
		const isConfShard = confK > 0.15 && Math.abs(fy) < 0.26;
		const explode =
			(isSurpSplit ? surpK * 0.24 : 0)
			+ (isWorkTile ? workK * (0.20 + 0.08 * Math.sin(wu * 6 + fi)) : 0)
			+ (isErrShard ? v.red * (0.14 + 0.08 * Math.sin(t * 14 + fi * 2.7)) : 0)
			+ (isHappyPop ? happyK * 0.07 : 0)
			+ (isConfShard ? confK * 0.12 : 0);

		const shrink = isSurpSplit ? 1 - surpK * 0.14 : isErrShard ? 1 - v.red * 0.16 : isWorkTile ? 0.92 : 1;
		const offX = fx * explode * r0;
		const offY = fy * explode * r0;
		const fcx = (pv[a][0] + pv[b][0] + pv[d][0]) / 3 + offX;
		const fcy = (pv[a][1] + pv[b][1] + pv[d][1]) / 3 + offY;
		const pts = [pv[a], pv[b], pv[d]].map(([px, py]) => [
			fcx + (px + offX - fcx) * shrink,
			fcy + (py + offY - fcy) * shrink,
		]);

		const align = Math.max(0, fx * qx + fy * qy + fz * gazeZ);
		const keySpec = Math.max(0, -fx * 0.52 - fy * 0.58 + fz * 0.62);
		const scanHit = readK > 0.05 ? Math.exp(-(((fy - scanY) / 0.16) ** 2)) : 0;
		const nudgeHit = nudgeK > 0.05 ? Math.exp(-(((fy - nudgeWaveY) / 0.22) ** 2)) * nudgeK : 0;
		const waitHit = waitK > 0.05 ? Math.exp(-(((fy - waitWaveY) / 0.26) ** 2)) * waitK * 0.18 : 0;
		const searchHit = searchK > 0.05 ? Math.max(0, fx * sUx + fy * sUy + fz * sUz) ** 4 * searchK : 0;
		let thinkHit = 0;
		for (const lb of thinkLobes) {
			const th = Math.max(0, fx * lb.ux + fy * lb.uy + fz * lb.uz) ** 3 * lb.wave * thinkK;
			if (th > thinkHit) thinkHit = th;
		}
		const rainbow = happyK > 0.15 ? Math.max(0, Math.sin(t * 4.8 + fx * 3.2 - fy * 2.8 + fi * 0.5)) : 0;
		const checkHit = doneK > 0.15
			? Math.max(
				Math.exp(-((checkSeg(fx, fy, -0.44, 0.04, -0.10, 0.36) / 0.15) ** 2)),
				Math.exp(-((checkSeg(fx, fy, -0.10, 0.36, 0.48, -0.30) / 0.15) ** 2))
			) * doneK
			: 0;

		const baseAlpha = waitK > 0.3 ? (0.04 + waitHit) : (0.14 + keySpec ** 4 * 0.30 + align ** 3 * 0.18);
		const fa = (baseAlpha + scanHit * 0.46 + nudgeHit * 0.48 + searchHit * 0.48 + thinkHit * 0.44 + checkHit * 0.68 + rainbow * 0.42 + (isWorkTile ? 0.36 * workK : 0) + (isErrShard ? 0.24 * v.red : 0)) * lit;
		const fHu = toRed(
			checkHit > 0.35 ? 160 :
			scanHit > 0.3 || searchHit > 0.25 ? 186 :
			thinkHit > 0.28 ? 276 :
			isWorkTile ? (fi % 2 ? 182 : 36) :
			rainbow > 0.2 ? (28 + (fi * 43) % 310) % 360 :
			confK > 0.2 && (fi % 3 === 0 || isConfShard) ? 42 :
			baseHu - 14 + clamp((fx + 0.85) / 1.7, 0, 1) * 86,
			v.red
		);

		if (isWorkTile) {
			liftedFaces.push({ pts, fHu, fa, fcx, fcy });
			continue;
		}

		c.save();
		c.globalCompositeOperation = 'source-over';
		c.fillStyle = v.red > 0.25 ? 'rgba(42,8,24,0.68)' : (waitK > 0.3 ? 'rgba(6,12,32,0.34)' : 'rgba(10,20,50,0.58)');
		c.beginPath();
		c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.lineTo(pts[2][0], pts[2][1]);
		c.closePath();
		c.fill();
		c.restore();

		c.fillStyle = hsla(fHu, sat, checkHit > 0.35 || scanHit > 0.4 ? 78 : 66, Math.min(0.72, fa));
		c.beginPath();
		c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.lineTo(pts[2][0], pts[2][1]);
		c.closePath();
		c.fill();

		if (v.red > 0.25) c.setLineDash([r0 * 0.08, r0 * 0.05]);
		c.strokeStyle = hsla(fHu, 96, checkHit > 0.35 || scanHit > 0.4 ? 92 : 84, (waitK > 0.3 ? 0.38 : 0.78) * lit);
		c.lineWidth = Math.max(minW * 0.72, r0 * (checkHit > 0.35 ? 0.018 : 0.0105));
		c.stroke();
		c.setLineDash([]);
	}

	if (readK > 0.05) {
		const slicePts = [];
		for (const [a, b] of GEODESIC.edges) {
			const ya = tv[a][1], yb = tv[b][1];
			if ((ya - scanY) * (yb - scanY) <= 0 && Math.abs(ya - yb) > 0.001) {
				const f = (scanY - ya) / (yb - ya);
				const ix = mix(tv[a][0], tv[b][0], f);
				const iz = mix(tv[a][2], tv[b][2], f);
				if (iz >= -0.05) slicePts.push([mix(pv[a][0], pv[b][0], f), mix(pv[a][1], pv[b][1], f), ix]);
			}
		}
		slicePts.sort((p1, p2) => p1[2] - p2[2]);
		if (slicePts.length >= 2) {
			c.strokeStyle = hsla(188, 100, 88, 0.96 * readK * lit);
			c.lineWidth = Math.max(minW * 1.5, r0 * 0.024);
			c.beginPath();
			slicePts.forEach(([px, py], idx) => (idx ? c.lineTo(px, py) : c.moveTo(px, py)));
			c.stroke();
		}
	}

	if (searchK > 0.05) {
		const [tx, ty] = clampPt(cx + sUx * r0 * 1.58, cy + sUy * r0 * 1.58, r0 * 0.20);
		const probeVerts = tv
			.map((p, i) => ({ i, d: p[0] * sUx + p[1] * sUy + p[2] * sUz }))
			.filter((o) => tv[o.i][2] > 0.1)
			.sort((a, b) => b.d - a.d)
			.slice(0, 4);
		for (let i = 0; i < probeVerts.length; i++) {
			const p0 = pv[probeVerts[i].i];
			const p1 = pv[probeVerts[(i + 1) % probeVerts.length].i];
			c.fillStyle = hsla(188, 100, 74, 0.22 * searchK * lit);
			c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.lineTo(tx, ty); c.closePath(); c.fill();
			c.strokeStyle = hsla(188, 100, 88, 0.90 * searchK * lit);
			c.lineWidth = Math.max(minW * 0.9, r0 * 0.013);
			c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(tx, ty); c.stroke();
		}
		const tr = r0 * 0.13 * searchK;
		c.save();
		c.translate(tx, ty);
		c.rotate(su2 * 2.2);
		c.strokeStyle = hsla(186, 100, 92, 0.96 * searchK * lit);
		c.lineWidth = Math.max(minW * 1.1, r0 * 0.016);
		c.beginPath();
		for (let k = 0; k < 3; k++) {
			const a = (k / 3) * TAU - Math.PI * 0.5;
			if (k) c.lineTo(Math.cos(a) * tr, Math.sin(a) * tr);
			else c.moveTo(Math.cos(a) * tr, Math.sin(a) * tr);
		}
		c.closePath();
		c.stroke();
		c.restore();
	}

	if (workK > 0.08) {
		for (let i = 0; i < 16; i++) {
			const eIdx = (i * 7 + Math.floor(t * 2.5)) % GEODESIC.edges.length;
			const [a, b] = GEODESIC.edges[eIdx];
			if ((tv[a][2] + tv[b][2]) * 0.5 < 0) continue;
			const p = (t * 3.0 + i * 0.23) % 1;
			const px = mix(pv[a][0], pv[b][0], p), py = mix(pv[a][1], pv[b][1], p);
			const qx0 = mix(pv[a][0], pv[b][0], Math.max(0, p - 0.35)), qy0 = mix(pv[a][1], pv[b][1], Math.max(0, p - 0.35));
			c.strokeStyle = hsla(toRed(180 + (i % 4) * 32, v.red), 100, 86, 0.92 * workK * lit);
			c.lineWidth = Math.max(minW * 1.4, r0 * 0.022);
			c.beginPath(); c.moveTo(qx0, qy0); c.lineTo(px, py); c.stroke();
		}
		for (const lf of liftedFaces) {
			c.fillStyle = hsla(lf.fHu, 100, 74, Math.min(0.65, lf.fa));
			c.beginPath();
			c.moveTo(lf.pts[0][0], lf.pts[0][1]); c.lineTo(lf.pts[1][0], lf.pts[1][1]); c.lineTo(lf.pts[2][0], lf.pts[2][1]);
			c.closePath();
			c.fill();
			c.strokeStyle = hsla(lf.fHu, 100, 92, 0.95 * workK * lit);
			c.lineWidth = Math.max(minW, r0 * 0.015);
			c.stroke();
		}
	}

	const drawDiamond = (px, py, sz, style) => {
		c.fillStyle = style;
		c.beginPath();
		c.moveTo(px, py - sz); c.lineTo(px + sz, py); c.lineTo(px, py + sz); c.lineTo(px - sz, py);
		c.closePath();
		c.fill();
	};

	if (thinkLobes.length) {
		for (let li = 0; li < thinkLobes.length; li++) {
			const lb = thinkLobes[li];
			const ext = lb.wave * thinkK;
			if (ext < 0.08) continue;
			const baseVerts = tv
				.map((p, i) => ({ i, d: p[0] * lb.ux + p[1] * lb.uy + p[2] * lb.uz }))
				.filter((o) => tv[o.i][2] > -0.18)
				.sort((a, b) => b.d - a.d)
				.slice(0, 4);
			if (baseVerts.length < 3) continue;
			let bcx = 0, bcy = 0;
			for (const bv of baseVerts) { bcx += pv[bv.i][0]; bcy += pv[bv.i][1]; }
			bcx /= baseVerts.length; bcy /= baseVerts.length;
			baseVerts.sort((a, b) => Math.atan2(pv[a.i][1] - bcy, pv[a.i][0] - bcx) - Math.atan2(pv[b.i][1] - bcy, pv[b.i][0] - bcx));
			const basePts = baseVerts.map((bv) => pv[bv.i]);
			const dx = Math.cos(lb.ang), dy = Math.sin(lb.ang);
			const pxAxis = -dy, pyAxis = dx;
			const neckDist = r0 * (1.02 + (lb.reach - 1.02) * 0.44 * ext);
			const headDist = r0 * (1.06 + (lb.reach - 1.06) * ext);
			const [neckCx, neckCy] = clampPt(cx + dx * neckDist, cy + dy * neckDist, r0 * 0.22);
			const [headCx, headCy] = clampPt(cx + dx * headDist, cy + dy * headDist, r0 * 0.24);
			const neckSpread = r0 * lb.headR * 0.42 * ext;
			const headRad = r0 * lb.headR * ext;
			const n = basePts.length;
			const neckPts = basePts.map((_, i) => {
				const s = ((i / (n - 1)) - 0.5) * 2;
				return clampPt(neckCx + pxAxis * s * neckSpread + dx * Math.cos(s * 1.4) * neckSpread * 0.25, neckCy + pyAxis * s * neckSpread + dy * Math.cos(s * 1.4) * neckSpread * 0.25, r0 * 0.16);
			});
			const crownPts = Array.from({ length: 6 }, (_, k) => {
				const a = lb.ang + ((k - 2.5) / 2.6) * 2.15 + (I.rm ? 0 : Math.sin(tu * 1.4 + k * 1.1) * 0.09);
				const rMul = k === 2 || k === 3 ? 1.14 : (k === 1 || k === 4 ? 0.96 : 0.82);
				return clampPt(headCx + Math.cos(a) * headRad * rMul, headCy + Math.sin(a) * headRad * rMul, r0 * 0.14);
			});
			const lHu = toRed(lb.hu, v.red);
			const lHu2 = toRed(lb.hu - 24, v.red);
			for (let i = 0; i < n; i++) {
				const j = (i + 1) % n;
				const b0 = basePts[i], b1 = basePts[j], k0 = neckPts[i], k1 = neckPts[j];
				c.fillStyle = hsla(lHu, 96, 66, 0.16 * ext * lit);
				c.beginPath(); c.moveTo(b0[0], b0[1]); c.lineTo(b1[0], b1[1]); c.lineTo(k1[0], k1[1]); c.closePath(); c.fill();
				c.beginPath(); c.moveTo(b0[0], b0[1]); c.lineTo(k1[0], k1[1]); c.lineTo(k0[0], k0[1]); c.closePath(); c.fill();
				c.strokeStyle = hsla(lHu, 100, 84, 0.72 * ext * lit);
				c.lineWidth = Math.max(minW * 0.75, r0 * 0.0105);
				c.beginPath();
				c.moveTo(b0[0], b0[1]); c.lineTo(k0[0], k0[1]);
				c.moveTo(b0[0], b0[1]); c.lineTo(k1[0], k1[1]);
				c.moveTo(k0[0], k0[1]); c.lineTo(k1[0], k1[1]);
				c.stroke();
			}
			for (let k = 0; k < crownPts.length; k++) {
				const c0 = crownPts[k], c1 = crownPts[(k + 1) % crownPts.length];
				const nk = neckPts[Math.min(n - 1, Math.floor((k / crownPts.length) * n))];
				c.fillStyle = hsla(k % 2 ? lHu2 : lHu, 100, 74, 0.24 * ext * lit);
				c.beginPath(); c.moveTo(headCx, headCy); c.lineTo(c0[0], c0[1]); c.lineTo(c1[0], c1[1]); c.closePath(); c.fill();
				c.fillStyle = hsla(lHu, 96, 68, 0.15 * ext * lit);
				c.beginPath(); c.moveTo(nk[0], nk[1]); c.lineTo(c0[0], c0[1]); c.lineTo(headCx, headCy); c.closePath(); c.fill();
				c.strokeStyle = hsla(lHu2, 100, 90, 0.90 * ext * lit);
				c.lineWidth = Math.max(minW * 0.85, r0 * 0.012);
				c.beginPath();
				c.moveTo(nk[0], nk[1]); c.lineTo(c0[0], c0[1]);
				c.moveTo(c0[0], c0[1]); c.lineTo(c1[0], c1[1]);
				c.moveTo(headCx, headCy); c.lineTo(c0[0], c0[1]);
				c.stroke();
			}
			for (const np of neckPts) {
				drawDiamond(np[0], np[1], Math.max(minW, r0 * 0.018 * ext), hsla(lHu, 100, 90, 0.86 * ext * lit));
			}
			for (const cp of crownPts) {
				drawDiamond(cp[0], cp[1], Math.max(minW * 1.15, r0 * 0.023 * ext), hsla(lHu2, 100, 94, 0.94 * ext * lit));
			}
			drawDiamond(headCx, headCy, Math.max(minW * 1.4, r0 * 0.028 * ext), hsla(lHu2, 100, 98, 0.98 * ext * lit));
		}
	}

	if (doneK > 0.15) {
		const bins = Array.from({ length: 12 }, () => null);
		for (let i = 0; i < pv.length; i++) {
			const dx = pv[i][0] - cx, dy = pv[i][1] - cy;
			const dist = Math.hypot(dx, dy);
			const ang = (Math.atan2(dy, dx) + TAU) % TAU;
			const bi = Math.floor((ang / TAU) * 12) % 12;
			if (!bins[bi] || dist > bins[bi].dist) bins[bi] = { i, dist, dx, dy };
		}
		const rim = bins.filter(Boolean);
		const lockScale = 1.12 + 0.025 * Math.sin(t * 2.4);
		const outer = rim.map((b) => clampPt(cx + b.dx * lockScale, cy + b.dy * lockScale, r0 * 0.14));
		if (outer.length >= 4) {
			c.strokeStyle = hsla(160, 100, 82, 0.78 * doneK * lit);
			c.lineWidth = Math.max(minW * 0.9, r0 * 0.013);
			c.beginPath();
			for (let i = 0; i < outer.length; i++) {
				const j = (i + 1) % outer.length;
				const base = pv[rim[i].i];
				c.moveTo(base[0], base[1]); c.lineTo(outer[i][0], outer[i][1]);
				c.moveTo(outer[i][0], outer[i][1]); c.lineTo(outer[j][0], outer[j][1]);
			}
			c.stroke();
			for (const op of outer) {
				drawDiamond(op[0], op[1], Math.max(minW, r0 * 0.020 * doneK), hsla(160, 100, 92, 0.92 * doneK * lit));
			}
		}
	}

	if (happyK > 0.15) {
		const bloomDirs = [
			[-0.78, -0.62, 36], [0.78, -0.60, 332], [-0.94, 0.24, 190],
			[0.94, 0.28, 48], [0.02, -0.98, 152], [-0.18, 0.94, 286],
		];
		for (let bi = 0; bi < bloomDirs.length; bi++) {
			const [dx, dy, hu] = bloomDirs[bi];
			const pulse = I.rm ? 0.85 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4.4 + bi * 1.15));
			const bestFace = facesSorted.reduce((best, fc) => {
				if (fc.fz < -0.1) return best;
				const score = fc.fx * dx + fc.fy * dy + fc.fz * 0.25;
				return !best || score > best.score ? { fc, score } : best;
			}, null);
			if (!bestFace) continue;
			const { a, b, d } = bestFace.fc;
			const pA = pv[a], pB = pv[b], pD = pv[d];
			const reach = r0 * (1.16 + 0.22 * pulse) * happyK;
			const [tipX, tipY] = clampPt(cx + dx * reach, cy + dy * reach, r0 * 0.16);
			const fPts = [pA, pB, pD];
			for (let k = 0; k < 3; k++) {
				const q0 = fPts[k], q1 = fPts[(k + 1) % 3];
				c.fillStyle = hsla(hu, 100, 70, 0.26 * pulse * happyK * lit);
				c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.lineTo(tipX, tipY); c.closePath(); c.fill();
				c.strokeStyle = hsla(hu, 100, 90, 0.90 * pulse * happyK * lit);
				c.lineWidth = Math.max(minW * 0.85, r0 * 0.012);
				c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(tipX, tipY); c.stroke();
			}
			drawDiamond(tipX, tipY, Math.max(minW * 1.2, r0 * 0.025 * pulse * happyK), hsla(hu, 100, 96, 0.96 * happyK * lit));
		}
	}

	if (confK > 0.1) {
		const kinkDirs = [
			[-0.96, -0.18, 42, 0.34],
			[0.96, 0.14, 192, -0.32],
			[0.24, -0.96, 46, 0.28],
		];
		for (let ki = 0; ki < kinkDirs.length; ki++) {
			const [dx, dy, hu, skew] = kinkDirs[ki];
			const wobble = I.rm ? 0 : Math.sin(t * 2.8 + ki * 2.1) * 0.24;
			const near = tv
				.map((p, i) => ({ i, d: p[0] * dx + p[1] * dy + p[2] * 0.2 }))
				.sort((a, b) => b.d - a.d)
				.slice(0, 3);
			if (near.length < 3) continue;
			const reach = r0 * (1.28 + 0.08 * Math.sin(t * 3.2 + ki));
			const ang = Math.atan2(dy, dx) + skew + wobble;
			const [tipX, tipY] = clampPt(cx + Math.cos(ang) * reach, cy + Math.sin(ang) * reach, r0 * 0.16);
			const [p0, p1, p2] = near.map((o) => pv[o.i]);
			c.fillStyle = hsla(hu, 100, 66, 0.22 * confK * lit);
			c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p2[0], p2[1]); c.lineTo(tipX, tipY); c.closePath(); c.fill();
			c.strokeStyle = hsla(hu, 100, 86, 0.88 * confK * lit);
			c.lineWidth = Math.max(minW * 0.85, r0 * 0.012);
			c.beginPath();
			c.moveTo(p0[0], p0[1]); c.lineTo(tipX, tipY);
			c.moveTo(p1[0], p1[1]); c.lineTo(tipX, tipY);
			c.moveTo(p2[0], p2[1]); c.lineTo(tipX, tipY);
			c.moveTo(p0[0], p0[1]); c.lineTo(p2[0], p2[1]);
			c.stroke();
			drawDiamond(tipX, tipY, Math.max(minW * 1.2, r0 * 0.025 * confK), hsla(hu, 100, 94, 0.94 * confK * lit));
		}
	}

	for (let i = 0; i < tv.length; i++) {
		const [vx3, vy3, z] = tv[i];
		if (z < 0.05) continue;
		const k = clamp(z / 0.9, 0, 1);
		const scanBoost = readK > 0.05 ? Math.exp(-(((vy3 - scanY) / 0.16) ** 2)) : 0;
		const nudgeBoost = nudgeK > 0.05 ? Math.exp(-(((vy3 - nudgeWaveY) / 0.24) ** 2)) * nudgeK : 0;
		const pulse = 0.65 + 0.35 * Math.sin(I.ph * 2.1 + i * 1.1) + scanBoost * 0.9 + nudgeBoost * 0.95 + surpK * 0.65;
		const [px, py] = pv[i];
		const dSz = Math.max(minW * 1.1, r0 * 0.022 * k * (1 + scanBoost * 0.55 + nudgeBoost * 0.55));
		const vHu = toRed(happyK > 0.25 ? (36 + i * 29) % 360 : confK > 0.2 && i % 2 ? 42 : baseHu + (i % 5) * 18, v.red);
		drawDiamond(px, py, dSz, hsla(vHu, 100, 90, Math.min(1, (waitK > 0.3 ? 0.5 : 0.92) * k * pulse * lit)));
	}
	c.restore();

	c.restore();
};

const drawPod = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.45);
	const w = I.fw;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const rawHappy = Math.max(M.smile, I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 ? 0 : rawHappy;
	const readK = I.act === 'reading' ? 1 : 0;

	const qx = clamp(I.q[0] * 0.8 + M.gx, -0.8, 0.8);
	const qy = clamp(I.q[1] * 0.8 + M.gy, -0.8, 0.8);
	const sat = 94 * (1 - v.dim * 0.65);

	const shakeX = v.red * Math.sin(t * 48) * R * 0.022;
	const cx = x + shakeX;
	const cy = y;
	const rOut = R * 0.92 * (1 + 0.018 * I.br + surpK * 0.05);
	const vx = cx + qx * R * 0.068, vy = cy + qy * R * 0.06;
	const rVis = rOut * 0.78;
	const fill = I.spec.faceFill || 'open';

	const stateHu = toRed(
		w.done > 0.35 ? 156 :
		happyK > 0.25 ? 44 :
		confK > 0.25 ? 36 :
		w.thinking > 0.35 ? 262 :
		w.working > 0.35 ? 168 :
		196,
		v.red,
	);

	const shadow = c.createRadialGradient(cx, cy + rOut * 0.14, rOut * 0.55, cx, cy + rOut * 0.1, R * 1.15);
	shadow.addColorStop(0, dark ? 'rgba(0,0,0,0.52)' : 'rgba(15,23,42,0.18)');
	shadow.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = shadow; c.beginPath(); c.arc(cx, cy + rOut * 0.1, R * 1.15, 0, TAU); c.fill();

	const rimAura = c.createRadialGradient(cx, cy, rOut * 0.72, cx, cy, rOut * 1.24);
	rimAura.addColorStop(0, hsla(stateHu, sat, 62, (dark ? 0.24 : 0.12) * lit));
	rimAura.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = rimAura;
	c.beginPath(); c.arc(cx, cy, rOut * 1.24, 0, TAU); c.fill();

	c.save();
	traceSquirclePath(c, cx, cy, rOut);
	const shell = c.createLinearGradient(cx - rOut * 0.8, cy - rOut, cx + rOut * 0.8, cy + rOut);
	if (dark) {
		shell.addColorStop(0, '#465066');
		shell.addColorStop(0.24, '#272d3d');
		shell.addColorStop(0.74, '#141822');
		shell.addColorStop(1, '#2f374a');
	} else {
		shell.addColorStop(0, '#ffffff');
		shell.addColorStop(0.32, '#eceff5');
		shell.addColorStop(0.8, '#cbd3e0');
		shell.addColorStop(1, '#e5e9f2');
	}
	c.fillStyle = shell;
	c.fill();

	c.strokeStyle = v.red > 0.25 ? hsla(355, 95, 64, 0.78 * lit) : (dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.94)');
	c.lineWidth = Math.max(1.2 * I.dpr, R * 0.022);
	c.stroke();

	c.clip();
	const topSpec = c.createRadialGradient(cx - rOut * 0.24, cy - rOut * 0.74, 0, cx - rOut * 0.14, cy - rOut * 0.56, rOut * 0.8);
	topSpec.addColorStop(0, dark ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.96)');
	topSpec.addColorStop(1, 'rgba(255,255,255,0)');
	c.fillStyle = topSpec; c.fillRect(cx - rOut, cy - rOut, rOut * 2, rOut);
	c.restore();

	const ledPulse = 0.55 + 0.45 * Math.sin(t * (v.red > 0.25 ? 12 : w.working > 0.3 ? 8 : 2.6));
	c.save();
	c.fillStyle = hsla(stateHu, 100, 68, ledPulse * lit);
	c.beginPath(); c.arc(cx, cy - rOut * 0.885, Math.max(1.2 * I.dpr, R * 0.026), 0, TAU); c.fill();
	c.restore();

	c.save();
	traceSquirclePath(c, vx, vy, rVis * 1.035);
	c.fillStyle = dark ? '#04060b' : '#181d28';
	c.fill();

	if (fill === 'open') {
		traceSquirclePath(c, vx, vy, rVis);
		const oled = c.createRadialGradient(vx, vy - rVis * 0.18, 0, vx, vy, rVis * 1.06);
		oled.addColorStop(0, hsla(stateHu, 38, 12 * lit));
		oled.addColorStop(0.68, '#080b14');
		oled.addColorStop(1, '#04060c');
		c.fillStyle = oled;
		c.fill();
	} else {
		drawFaceTexture(I, c, vx, vy, rVis, t, M.torch || [qx, qy], lit, fl, fill, (ctx) => traceSquirclePath(ctx, vx, vy, rVis));
	}

	traceSquirclePath(c, vx, vy, rVis);
	c.clip();

	const oledCol = hsla(stateHu, sat, 66, lit);
	const oledHi = hsla(stateHu, 100, 88, lit);
	const hasEyes = !!I.spec.eyes;

	c.save();
	c.globalCompositeOperation = 'lighter';
	c.lineCap = 'round';
	c.lineJoin = 'round';

	if (hasEyes) {
		if (v.red > 0.25) {
			const glitch = Math.sin(t * 26) > 0.2 ? 1 : 0.45;
			for (let i = 0; i < 4; i++) {
				const gy = vy + (i - 1.5) * rVis * 0.44 + Math.sin(t * 32 + i * 2.1) * rVis * 0.05;
				const gw = rVis * (0.55 + 0.42 * Math.abs(Math.sin(t * 14 + i * 1.7)));
				const gx = vx + Math.sin(t * 19 + i * 3) * rVis * 0.16;
				c.fillStyle = hsla(355, 96, 58, 0.18 * glitch * lit);
				c.fillRect(gx - gw * 0.5, gy - rVis * 0.025, gw, rVis * 0.05);
			}
		} else if (readK > 0.05) {
			const cyc = I.rm ? 0.42 : (t * 0.85) % 3;
			const lineIdx = Math.floor(cyc);
			const seg = cyc - lineIdx;
			const scan = seg < 0.82 ? seg / 0.82 : 1 - (seg - 0.82) / 0.18;
			const halfW = rVis * 0.56;
			for (let i = 0; i < 3; i++) {
				const ly = vy + rVis * (0.44 + i * 0.14);
				const lw = i === 2 ? halfW * 1.32 : halfW * 1.9;
				const lx0 = vx - halfW * 0.95;
				const active = i === lineIdx;
				c.strokeStyle = hsla(196, sat, active ? 76 : 58, (active ? 0.46 : 0.16) * lit);
				c.lineWidth = Math.max(minW, rVis * 0.032);
				c.beginPath(); c.moveTo(lx0, ly); c.lineTo(lx0 + lw, ly); c.stroke();
				if (active) {
					const cxp = lx0 + scan * lw;
					const sg = c.createRadialGradient(cxp, ly, 0, cxp, ly, rVis * 0.18);
					sg.addColorStop(0, '#ffffff');
					sg.addColorStop(0.45, hsla(192, 100, 74, 0.82 * lit));
					sg.addColorStop(1, 'rgba(0,0,0,0)');
					c.fillStyle = sg;
					c.beginPath(); c.arc(cxp, ly, rVis * 0.18, 0, TAU); c.fill();
				}
			}
		} else if (w.searching > 0.35) {
			const sw = Math.sin(t * 2.6) * rVis * 0.66;
			const bg = c.createLinearGradient(vx + sw - rVis * 0.36, vy, vx + sw + rVis * 0.36, vy);
			bg.addColorStop(0, 'rgba(0,0,0,0)');
			bg.addColorStop(0.5, hsla(194, 100, 72, 0.34 * lit));
			bg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = bg;
			c.fillRect(vx + sw - rVis * 0.36, vy - rVis, rVis * 0.72, rVis * 2);
			c.strokeStyle = '#ffffff';
			c.globalAlpha = 0.75 * lit;
			c.lineWidth = Math.max(minW, rVis * 0.02);
			c.beginPath(); c.moveTo(vx + sw, vy - rVis * 0.82); c.lineTo(vx + sw, vy + rVis * 0.82); c.stroke();
		} else if (w.working > 0.35) {
			traceSquirclePath(c, vx, vy, rVis * 0.92);
			c.setLineDash([rVis * 0.65, rVis * 0.55]);
			c.lineDashOffset = -t * rVis * 3.8;
			c.strokeStyle = hsla(168, 96, 70, 0.78 * w.working * lit);
			c.lineWidth = Math.max(minW * 1.4, rVis * 0.036);
			c.stroke();
			c.setLineDash([]);
		} else if (w.done > 0.35) {
			traceSquirclePath(c, vx, vy, rVis * 0.92);
			glowLine(c, hsla(156, 95, 58, lit), hsla(156, 100, 88, lit), Math.max(minW, rVis * 0.032), 0.72 * w.done * lit, minW);
		} else if (surpK > 0.2) {
			traceSquirclePath(c, vx, vy, rVis * (0.64 + 0.28 * surpK));
			glowLine(c, oledCol, '#ffffff', Math.max(minW, rVis * 0.034), 0.82 * surpK * lit, minW);
		} else if (happyK > 0.2) {
			for (let i = 0; i < 4; i++) {
				const sx = vx + (i < 2 ? -1 : 1) * rVis * (0.56 + (i % 2) * 0.14);
				const sy2 = vy - rVis * (0.44 - (i % 2) * 0.24) + Math.sin(t * 5 + i) * rVis * 0.04;
				star(I, c, sx, sy2, rVis * 0.075 * happyK, 46, happyK * lit);
			}
		} else if (w.nudge > 0.1) {
			traceSquirclePath(c, vx, vy, rVis * (0.62 + 0.3 * w.nudge));
			c.strokeStyle = oledHi;
			c.globalAlpha = 0.52 * w.nudge * lit;
			c.lineWidth = Math.max(minW, rVis * 0.025);
			c.stroke();
		}
	} else if (v.red > 0.25) {
		const glitch = Math.sin(t * 26) > 0.2 ? 1 : 0.45;
		for (let i = 0; i < 5; i++) {
			const gy = vy + (i - 2) * rVis * 0.28 + Math.sin(t * 32 + i * 2.1) * rVis * 0.04;
			const gw = rVis * (0.36 + 0.48 * Math.abs(Math.sin(t * 14 + i * 1.7)));
			const gx = vx + Math.sin(t * 19 + i * 3) * rVis * 0.18;
			c.fillStyle = hsla(355, 96, 58, 0.16 * glitch * lit);
			c.fillRect(gx - gw * 0.5, gy - rVis * 0.03, gw, rVis * 0.06);
		}
		const xr = rVis * 0.24;
		c.beginPath();
		c.moveTo(vx - xr, vy - xr); c.lineTo(vx + xr, vy + xr);
		c.moveTo(vx + xr, vy - xr); c.lineTo(vx - xr, vy + xr);
		glowLine(c, hsla(355, 100, 60, lit), '#ffd6da', Math.max(minW * 1.5, rVis * 0.06), 0.92 * glitch * lit, minW);
	} else if (w.done > 0.35) {
		const cr = rVis * 0.34;
		c.beginPath(); c.arc(vx, vy, cr * 1.28, 0, TAU);
		glowLine(c, hsla(156, 95, 58, lit), hsla(156, 100, 88, lit), Math.max(minW, rVis * 0.03), 0.65 * w.done * lit, minW);
		c.beginPath();
		c.moveTo(vx - cr * 0.62, vy + cr * 0.04);
		c.lineTo(vx - cr * 0.14, vy + cr * 0.52);
		c.lineTo(vx + cr * 0.68, vy - cr * 0.44);
		glowLine(c, hsla(156, 100, 62, lit), '#ffffff', Math.max(minW * 1.4, rVis * 0.065), 0.95 * w.done * lit, minW);
	} else if (readK > 0.05) {
		const cyc = I.rm ? 0.42 : (t * 0.85) % 3;
		const lineIdx = Math.floor(cyc);
		const seg = cyc - lineIdx;
		const scan = seg < 0.82 ? seg / 0.82 : 1 - (seg - 0.82) / 0.18;
		const halfW = rVis * 0.56;
		for (let i = 0; i < 3; i++) {
			const ly = vy + (i - 1) * rVis * 0.24;
			const lw = i === 2 ? halfW * 1.35 : halfW * 1.95;
			const lx0 = vx - halfW * 0.98;
			const active = i === lineIdx;
			c.strokeStyle = hsla(196, sat, active ? 76 : 58, (active ? 0.48 : 0.18) * lit);
			c.lineWidth = Math.max(minW, rVis * 0.055);
			c.beginPath(); c.moveTo(lx0, ly); c.lineTo(lx0 + lw, ly); c.stroke();
			if (active) {
				const cxp = lx0 + scan * lw;
				const sg = c.createRadialGradient(cxp, ly, 0, cxp, ly, rVis * 0.26);
				sg.addColorStop(0, '#ffffff');
				sg.addColorStop(0.4, hsla(192, 100, 74, 0.85 * lit));
				sg.addColorStop(1, 'rgba(0,0,0,0)');
				c.fillStyle = sg;
				c.beginPath(); c.arc(cxp, ly, rVis * 0.26, 0, TAU); c.fill();
			}
		}
	} else if (w.thinking > 0.35) {
		const sp = rVis * 0.28;
		for (let gy = -1; gy <= 1; gy++) {
			for (let gx = -1; gx <= 1; gx++) {
				const wave = 0.5 + 0.5 * Math.sin(t * 4.4 - (gx + gy) * 1.15);
				const px = vx + gx * sp + qx * rVis * 0.08;
				const py = vy + gy * sp + qy * rVis * 0.08;
				const dr = rVis * (0.042 + 0.036 * wave);
				c.fillStyle = hsla(toRed(256 + (gx + 1) * 18, v.red), 100, 72 + 20 * wave, (0.28 + 0.72 * wave) * lit);
				c.beginPath(); c.arc(px, py, dr, 0, TAU); c.fill();
			}
		}
	} else if (w.searching > 0.35) {
		const sw = Math.sin(t * 2.6) * rVis * 0.64;
		const bg = c.createLinearGradient(vx + sw - rVis * 0.36, vy, vx + sw + rVis * 0.36, vy);
		bg.addColorStop(0, 'rgba(0,0,0,0)');
		bg.addColorStop(0.5, hsla(194, 100, 72, 0.42 * lit));
		bg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = bg;
		c.fillRect(vx + sw - rVis * 0.36, vy - rVis, rVis * 0.72, rVis * 2);
		c.strokeStyle = '#ffffff';
		c.globalAlpha = 0.88 * lit;
		c.lineWidth = Math.max(minW, rVis * 0.025);
		c.beginPath(); c.moveTo(vx + sw, vy - rVis * 0.75); c.lineTo(vx + sw, vy + rVis * 0.75); c.stroke();
		for (let i = 0; i < 3; i++) {
			const bx = vx + (i - 1) * rVis * 0.36, by = vy + (i % 2 ? -0.14 : 0.14) * rVis;
			const near = Math.exp(-(((bx - (vx + sw)) / (rVis * 0.18)) ** 2));
			c.fillStyle = hsla(190, 100, 86, (0.18 + 0.82 * near) * lit);
			c.beginPath(); c.arc(bx, by, rVis * (0.032 + 0.03 * near), 0, TAU); c.fill();
		}
	} else if (w.working > 0.35) {
		const bars = 7;
		const bw = rVis * 0.085;
		const gap = rVis * 0.155;
		const baseY = vy + rVis * 0.24;
		for (let i = 0; i < bars; i++) {
			const env = 1 - Math.abs(i - 3) * 0.14;
			const amp = (0.28 + 0.72 * Math.abs(Math.sin(t * (5.2 + i * 0.7) + i * 1.1))) * env;
			const bh = rVis * 0.52 * amp;
			const bx = vx + (i - 3) * gap;
			c.strokeStyle = hsla(toRed(168 + i * 8, v.red), 96, 68, 0.88 * lit);
			c.lineWidth = Math.max(minW * 1.4, bw);
			c.beginPath(); c.moveTo(bx, baseY); c.lineTo(bx, baseY - bh); c.stroke();
		}
	} else if (w.waiting > 0.35) {
		const u = mt(I, t, 'waiting');
		for (let i = 0; i < 3; i++) {
			const p = (u * 0.55 + i / 3) % 1;
			const rr = rVis * (0.72 - 0.56 * p);
			traceSquirclePath(c, vx, vy, Math.max(2, rr));
			c.strokeStyle = hsla(198, sat, 72, Math.sin(p * Math.PI) * 0.65 * lit);
			c.lineWidth = Math.max(minW, rVis * 0.025);
			c.stroke();
		}
		c.fillStyle = oledHi;
		c.beginPath(); c.arc(vx, vy, rVis * 0.055, 0, TAU); c.fill();
	} else if (confK > 0.2) {
		qmark(I, c, vx + qx * rVis * 0.12, vy, rVis * 0.78, confK, Math.sin(t * 2.6) * 0.14);
	} else if (surpK > 0.2) {
		const rr = rVis * (0.38 + 0.36 * surpK);
		traceSquirclePath(c, vx, vy, rr);
		glowLine(c, oledCol, '#ffffff', Math.max(minW * 1.3, rVis * 0.042), 0.9 * surpK * lit, minW);
		c.fillStyle = '#ffffff';
		c.beginPath(); c.arc(vx, vy, rVis * 0.12 * surpK, 0, TAU); c.fill();
	} else if (happyK > 0.2) {
		const sw = rVis * 0.42;
		const sy = vy + rVis * 0.06;
		c.beginPath();
		c.moveTo(vx - sw, sy - sw * 0.18);
		c.quadraticCurveTo(vx, sy + sw * 0.58, vx + sw, sy - sw * 0.18);
		glowLine(c, hsla(44, 100, 64, lit), '#fff8d6', Math.max(minW * 1.4, rVis * 0.055), 0.94 * happyK * lit, minW);
		for (let i = 0; i < 4; i++) {
			const sx = vx + (i < 2 ? -1 : 1) * rVis * (0.44 + (i % 2) * 0.14);
			const sy2 = vy - rVis * (0.28 - (i % 2) * 0.32) + Math.sin(t * 5 + i) * rVis * 0.05;
			star(I, c, sx, sy2, rVis * 0.08 * happyK, 46, happyK * lit);
		}
	} else {
		const N = 40;
		const waveW = rVis * 0.68;
		const amp = rVis * (0.14 + w.nudge * 0.18 + Math.abs(I.br) * 0.05);
		c.beginPath();
		for (let i = 0; i <= N; i++) {
			const u = (i / N) * 2 - 1;
			const env = Math.cos(u * Math.PI * 0.5) ** 1.4;
			const wy = Math.sin(u * Math.PI * 2.2 + I.ph * 2.4) * amp * env + Math.cos(u * Math.PI * 3.8 - I.ph * 1.7) * amp * 0.35 * env;
			const px = vx + u * waveW + qx * rVis * 0.1;
			const py = vy + wy + qy * rVis * 0.1;
			if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
		}
		glowLine(c, oledCol, oledHi, Math.max(minW * 1.2, rVis * 0.044), 0.9 * lit, minW);

		if (w.nudge > 0.1) {
			traceSquirclePath(c, vx, vy, rVis * (0.52 + 0.36 * w.nudge));
			c.strokeStyle = oledHi;
			c.globalAlpha = 0.55 * w.nudge * lit;
			c.lineWidth = Math.max(minW, rVis * 0.025);
			c.stroke();
		}
	}
	c.restore();

	if (hasEyes) {
		const onDarkEye = fill !== 'frost' || dark;
		drawEyes(I, c, vx, vy - (readK > 0.05 ? rVis * 0.14 : 0), R * 0.88, onDarkEye ? '#f6f8ff' : '#1b2030', onDarkEye);
	}

	const glassSheen = c.createLinearGradient(vx - rVis, vy - rVis, vx + rVis * 0.22, vy + rVis * 0.28);
	glassSheen.addColorStop(0, 'rgba(255,255,255,0.2)');
	glassSheen.addColorStop(0.44, 'rgba(255,255,255,0.035)');
	glassSheen.addColorStop(0.47, 'rgba(255,255,255,0)');
	c.fillStyle = glassSheen; c.fillRect(vx - rVis, vy - rVis, rVis * 2, rVis * 2);
	c.restore();

	traceSquirclePath(c, vx, vy, rVis);
	c.strokeStyle = v.red > 0.25 ? hsla(355, 95, 62, 0.55 * lit) : (dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.24)');
	c.lineWidth = Math.max(1, R * 0.015);
	c.stroke();

	if (hasEyes) {
		const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
		if (w.thinking > 0.05) {
			const u = mt(I, t, 'thinking'), k = w.thinking;
			const cu = u % 4.2, D = [1.14, 1.38, 1.7], S = [0.068, 0.105, 0.2];
			const tqx = qx || 0.45, tqy = qy - 0.52, tql = Math.hypot(tqx, tqy) || 1;
			const tdx = tqx / tql, tdy = tqy / tql;
			c.save();
			c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
			for (let i = 0; i < 3; i++) {
				const pin = clamp((cu - 0.14 - i * 0.26) / 0.32, 0, 1);
				const out = clamp((cu - 3.65 - (2 - i) * 0.08) / 0.3, 0, 1);
				const sc = (pin < 1 ? Math.max(0, backOut(pin)) : 1) * (1 - out);
				const bob = Math.sin(u * 2.4 + i * 1.4) * R * 0.025;
				let bx = cx + tdx * R * D[i], by = cy + tdy * R * D[i] + bob;
				const br = R * S[i] * sc;
				if (br < 1) continue;
				if (cw && ch) { bx = clamp(bx, br + 6, cw - br - 6); by = clamp(by, br + 6, ch - br - 6); }
				traceSquirclePath(c, bx, by, br);
				c.fillStyle = hsla(260 + i * 14, 72, dark ? 22 : 90, 0.88 * k);
				c.fill();
				c.strokeStyle = hsla(258 + i * 16, 95, dark ? 76 : 48, 0.9 * k * lit);
				c.lineWidth = Math.max(minW, br * 0.14);
				c.stroke();
				if (i === 2) {
					for (let j = -1; j <= 1; j++) {
						const pw = 0.45 + 0.55 * Math.sin(u * 4.5 - j * 1.2);
						c.fillStyle = hsla(256, 100, dark ? 86 : 46, pw * k * lit);
						c.beginPath(); c.arc(bx + j * br * 0.44, by, Math.max(minW, br * 0.14), 0, TAU); c.fill();
					}
				}
			}
			c.restore();
		}
		if (w.waiting > 0.05) {
			const u = mt(I, t, 'waiting'), k = w.waiting;
			c.save();
			c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
			for (let i = 0; i < 2; i++) {
				const p = (u * 0.5 + i * 0.5) % 1;
				traceSquirclePath(c, cx, cy, rOut * (1.36 - 0.34 * p));
				c.strokeStyle = hsla(198, sat, dark ? 72 : 46, k * Math.sin(p * Math.PI) * 0.48 * lit);
				c.lineWidth = Math.max(minW, R * 0.018);
				c.stroke();
			}
			c.restore();
		}
		if (w.done > 0.2) {
			badge(I, c, cx + rOut * 0.82, cy - rOut * 0.82, R * 0.22 * w.done, w.done);
		}
		if (confK > 0.15) {
			const pts = [[0.78, -0.62, 0.36], [-0.74, -0.44, 0.28]];
			for (let i = 0; i < pts.length; i++) {
				const [dx, dy, sz] = pts[i];
				qmark(I, c, cx + dx * rOut * 1.32, cy + dy * rOut * 1.32 + Math.sin(t * 2.6 + i * 2) * R * 0.04, R * sz * confK, confK, i % 2 ? -0.16 : 0.16);
			}
		}
	}
};

const drawHex = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.4);
	const q = [I.q[0] * 0.8 + M.gx, I.q[1] * 0.8 + M.gy];
	const fill = I.spec.faceFill || 'open';
	const rot = -Math.PI / 6 + q[0] * 0.08 + Math.sin(I.ph * 0.25) * 0.03;
	const rOut = R * 0.92 * (1 + 0.02 * I.br);
	drawFaceTexture(I, c, x, y, rOut * 0.84, t, M.torch || q, lit, fl, fill, (ctx) => traceHexPath(ctx, x, y, rOut * 0.84, rot));

	const sweep = c.createConicGradient(I.ph * 0.7 - Math.PI / 2, x, y);
	const sat = 88 * (1 - v.dim * 0.6), L = dark ? 62 : 44;
	sweep.addColorStop(0, hsla(toRed(174, v.red), sat, L, 0.95));
	sweep.addColorStop(0.35, hsla(toRed(212, v.red), sat, L + 6, 0.95));
	sweep.addColorStop(0.68, hsla(toRed(268, v.red), sat, L, 0.9));
	sweep.addColorStop(1, hsla(toRed(174, v.red), sat, L, 0.95));

	c.save();
	traceHexPath(c, x, y, rOut, rot);
	glowLine(c, sweep, dark ? '#e8fbff' : hsla(toRed(205, v.red), 78, 36), Math.max(1.5 * I.dpr, R * 0.042), 0.92 * lit, 1.1 * I.dpr);

	traceHexPath(c, x, y, rOut * 0.84, rot);
	c.strokeStyle = dark ? 'rgba(210,235,255,0.22)' : 'rgba(28,38,56,0.22)';
	c.lineWidth = Math.max(1, R * 0.015);
	c.stroke();

	for (let i = 0; i < 6; i++) {
		const a = rot + (i * TAU) / 6;
		const vx = x + Math.cos(a) * rOut * 0.95, vy = y + Math.sin(a) * rOut * 0.95;
		const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(I.ph * 1.6 - i * (TAU / 6)), 2);
		const hu = toRed(178 + i * 16, v.red);
		c.fillStyle = hsla(hu, 95, dark ? 76 : 45, 0.38 * pulse * lit);
		c.beginPath(); c.arc(vx, vy, R * 0.068, 0, TAU); c.fill();
		c.fillStyle = dark ? '#ffffff' : hsla(hu, 88, 38, 1);
		c.globalAlpha = (0.45 + 0.55 * pulse) * lit;
		c.beginPath(); c.arc(vx, vy, Math.max(1.3 * I.dpr, R * 0.025), 0, TAU); c.fill();
	}
	c.restore();

	const onDarkEye = dark || isDarkFaceFill(fill);
	drawEyes(I, c, x, y, R, onDarkEye ? '#f2f7ff' : '#1d2230', onDarkEye);
};

const drawWave = (I, c, x, y, R, t) => {
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl;
	const lit = (1 - v.dim * 0.6) * v.glow * (1 + fl * 0.45);
	const q = [I.q[0] * 0.8 + M.gx, I.q[1] * 0.8 + M.gy];
	const fill = I.spec.faceFill || 'open';
	drawFaceTexture(I, c, x, y, R * 0.67, t, M.torch || q, lit, fl, fill);

	const energy = clamp(0.42 + v.spin * 0.45 + fl * 0.75 + Math.abs(I.br) * 0.18, 0.25, 1.5);
	const bands = [
		[190, 3, 5, 1.0, 0.82, 0.0],
		[292, 4, 3, -0.82, 0.85, 2.0],
		[34, 2, 5, 0.68, 0.79, 4.1],
	];
	const N = 84, sat = 96 * (1 - v.dim * 0.65), L = dark ? 62 : 46;
	c.save();
	for (const [hu0, f1, f2, sp, rad, ph0] of bands) {
		const hu = toRed(hu0, v.red);
		c.beginPath();
		for (let i = 0; i <= N; i++) {
			const a = (i / N) * TAU;
			const w1 = Math.sin(a * f1 + I.ph * sp * 1.4 + ph0);
			const w2 = 0.55 * Math.cos(a * f2 - I.ph * sp * 1.9 + ph0 * 1.7);
			const gazePull = (Math.cos(a) * q[0] + Math.sin(a) * q[1]) * 0.045;
			const rr = R * (rad + (0.048 * w1 + 0.032 * w2) * energy + gazePull);
			const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
			if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
		}
		c.closePath();
		const col = hsla(hu, sat, L, 0.9 * lit);
		const core = dark ? hsla(hu, 95, 86, 0.92 * lit) : hsla(hu, 88, 38, 0.92 * lit);
		glowLine(c, col, core, Math.max(1.3 * I.dpr, R * 0.03), 0.88 * lit, 0.9 * I.dpr);
	}
	c.restore();

	const onDarkEye = dark || isDarkFaceFill(fill);
	drawEyes(I, c, x, y, R, onDarkEye ? '#f6f8ff' : '#1b2030', onDarkEye);
};

const drawGhost = (I, outC, x, y, R, t) => {
	let c = outC;
	const v = I.v, M = I.M || NOM, dark = !!I.spec.onDark, fl = I.fl + M.fl, minW = 0.7 * I.dpr;
	const lit = (1 - v.dim * 0.55) * v.glow * (1 + fl * 0.42);
	const w = I.fw;
	const hp = oneShot(I, 'happy', I.hapT);
	const su = oneShot(I, 'surprise', I.surT);
	const cf = oneShot(I, 'confused', I.conT);
	const surpK = Math.max(I.moodW?.surprised || 0, su >= 0 ? (I.rm ? 1 : smooth(0, 0.08, su) * (1 - smooth(0.75, 1.2, su))) : 0);
	const confK = Math.max(M.confused || 0, I.moodW?.confused || 0, cf >= 0 ? (I.rm ? 1 : smooth(0, 0.16, cf) * (1 - smooth(1.8, 2.2, cf))) : 0);
	const doneK = w.done;
	const rawHappy = Math.max(I.moodW?.happy || 0, hp >= 0 ? (I.rm ? 1 : smooth(0, 0.16, hp) * (1 - smooth(1.5, 1.9, hp))) : 0);
	const happyK = surpK > 0.15 || confK > 0.15 || doneK > 0.25 ? 0 : rawHappy;
	const readK = I.act === 'reading' ? 1 : 0;
	const searchK = w.searching;
	const thinkK = w.thinking;
	const workK = w.working;
	const waitK = w.waiting;
	const nudgeK = w.nudge;

	let qx = clamp(I.q[0] * 0.85 + M.gx, -0.82, 0.82);
	let qy = clamp(I.q[1] * 0.85 + M.gy, -0.82, 0.82);
	if (readK > 0.05 && !Array.isArray(I.gazeOverride)) {
		const cyc = I.rm ? 0.36 : (t * 0.82) % 1;
		qx = cyc < 0.82 ? mix(-0.62, 0.62, cyc / 0.82) : mix(0.62, -0.62, (cyc - 0.82) / 0.18);
		qy = 0.54;
	} else if (thinkK > 0.2 && !Array.isArray(I.gazeOverride)) {
		qx = I.rm ? 0.24 : Math.sin(t * 0.9) * 0.34;
		qy = -0.44;
	} else if (workK > 0.2 && !Array.isArray(I.gazeOverride)) {
		qx = I.rm ? 0.12 : Math.sin(t * 2.4) * 0.36;
		qy = 0.42;
	} else if (waitK > 0.2 && !Array.isArray(I.gazeOverride)) {
		qx = I.rm ? 0 : Math.sin(t * 0.55) * 0.18;
		qy = 0.16;
	} else if (confK > 0.2 && !Array.isArray(I.gazeOverride)) {
		qx = I.rm ? 0.38 : Math.sin(t * 2.4) * 0.48;
		qy = -0.22;
	} else if (doneK > 0.2 && !Array.isArray(I.gazeOverride)) {
		qx = 0;
		qy = -0.06;
	}

	const su2 = mt(I, t, 'searching');
	const tu = mt(I, t, 'thinking');
	const wu = mt(I, t, 'working');
	const wtu = mt(I, t, 'waiting');
	const nu = mt(I, t, 'nudge');

	const melt = waitK;
	const searchPhase = I.rm ? 0.72 : Math.sin(su2 * 1.45);
	const searchGlideX = searchK * searchPhase * R * 0.22;
	const happyBeat = I.rm ? 0.85 : Math.abs(Math.sin(t * 3.2));
	const happySwayX = happyK * (I.rm ? 0.08 : Math.sin(t * 3.2)) * R * 0.14;
	const happyBounceY = happyK * (-happyBeat * 0.13) * R;
	const nudgePop = nudgeK * (I.rm ? 0.85 : Math.exp(-((((nu % 1.4) - 0.16) / 0.22) ** 2)));

	const floatBob = Math.sin(t * 1.45) * R * 0.036 * (1 - melt);
	const waitBreath = Math.sin(wtu * 0.95) * R * 0.014 * melt;
	const hoverY = floatBob + waitBreath + melt * R * 0.14 - surpK * R * 0.10 - doneK * R * 0.07 - thinkK * R * 0.06 + readK * R * 0.05 + happyBounceY - nudgePop * R * 0.09;
	const shakeX = v.red * (I.rm ? 0.025 : Math.sin(t * 46)) * R * 0.032;
	const lean = (-0.055 + qx * 0.08 + Math.sin(t * 1.1) * 0.018) * (1 - melt * 0.88 - doneK * 0.75)
		+ searchK * searchPhase * 0.16
		+ confK * 0.30 * (I.rm ? 1 : Math.sin(t * 1.8) * 0.4 + 0.6)
		+ thinkK * -0.10 * (I.rm ? 1 : 0.75 + 0.25 * Math.sin(tu * 1.1))
		+ readK * 0.07
		+ happyK * (I.rm ? -0.13 : Math.sin(t * 3.2) * 0.17);
	const u = R * 0.93 * (1 + 0.018 * I.br * (1 - melt * 0.4));
	const sx = 1 - melt * 0.03 - surpK * 0.08 + nudgePop * 0.15 + workK * 0.03 * Math.sin(wu * 3.8) + happyK * (0.07 - happyBeat * 0.10);
	const sy = 1 - melt * 0.02 + surpK * 0.14 + nudgePop * 0.09 - readK * 0.03 - workK * 0.02 * Math.sin(wu * 3.8) + happyK * (-0.05 + happyBeat * 0.11);

	const cx = x + shakeX + searchGlideX + happySwayX;
	const cy = y + hoverY;

	const waveSp = mix(1.35 + v.red * 4.5 + happyK * 2.2 + searchK * 1.2, 0.65, melt);
	const waveAmp = (0.028 + v.red * 0.036 + happyK * 0.036 + surpK * 0.042 + nudgePop * 0.05) * (1 - melt * 0.85);
	const wReach0 = workK * (I.rm ? 0.10 : Math.sin(wu * 4.6) * 0.12) + confK * 0.12;
	const wReach1 = workK * (I.rm ? -0.08 : Math.sin(wu * 5.4 + 1.4) * 0.13) - confK * 0.10;
	const wReach2 = workK * (I.rm ? 0.11 : Math.sin(wu * 4.9 + 2.7) * 0.12) + confK * 0.11;
	const wReach3 = workK * (I.rm ? -0.07 : Math.sin(wu * 5.8 + 4.1) * 0.13) + confK * 0.09;
	const wDrop0 = workK * (I.rm ? 0.12 : (0.5 + 0.5 * Math.cos(wu * 4.6)) * 0.16);
	const wDrop1 = workK * (I.rm ? 0.04 : (0.5 + 0.5 * Math.cos(wu * 5.4 + 1.4)) * 0.16);
	const wDrop2 = workK * (I.rm ? 0.14 : (0.5 + 0.5 * Math.cos(wu * 4.9 + 2.7)) * 0.16);
	const wDrop3 = workK * (I.rm ? 0.05 : (0.5 + 0.5 * Math.cos(wu * 5.8 + 4.1)) * 0.16);

	const l0 = Math.sin(t * waveSp) * waveAmp + wReach0;
	const l1 = Math.sin(t * waveSp - 1.25) * waveAmp + wReach1;
	const l2 = Math.sin(t * waveSp - 2.45) * waveAmp + wReach2;
	const l3 = Math.sin(t * waveSp - 3.65) * waveAmp + wReach3;
	const flare = 1 + surpK * 0.16 + nudgePop * 0.22 + workK * 0.06 + happyK * 0.10;

	const bodyAlpha = clamp(
		1
		- v.red * (I.rm ? 0.12 : 0.18 * (0.5 + 0.5 * Math.sin(t * 38) * Math.cos(t * 19))),
		0.72, 1
	);

	const cw = c.canvas?.width || 0, ch = c.canvas?.height || 0;
	const clampPt = (px, py, pad) => [cw ? clamp(px, pad, cw - pad) : px, ch ? clamp(py, pad, ch - pad) : py];

	const crownY = -0.92 - thinkK * 0.04;
	const tip0 = [(-0.67 + l0) * flare, 0.61 + wDrop0];
	const tip1 = [-0.04 + l1, 0.88 + l1 * 0.4 + wDrop1];
	const tip2 = [0.41 + l2, 0.75 + l2 * 0.4 + wDrop2];
	const tip3 = [(0.82 + l3) * flare, 0.50 + wDrop3];

	const traceBody = (ctx) => {
		ctx.beginPath();
		ctx.moveTo(0.03 * u, crownY * u);
		ctx.bezierCurveTo(0.56 * u, crownY * u, 0.74 * u, -0.44 * u, 0.67 * u, 0.08 * u);
		ctx.bezierCurveTo(0.64 * u, 0.28 * u, (0.76 + l3) * u * flare, (0.39 + wDrop3 * 0.6) * u, tip3[0] * u, tip3[1] * u);
		ctx.bezierCurveTo((0.86 + l3) * u * flare, (0.61 + wDrop3) * u, (0.70 + l3) * u, (0.66 + wDrop3 * 0.7) * u, (0.58 + l2 * 0.5) * u, (0.57 + wDrop2 * 0.3) * u);
		ctx.bezierCurveTo((0.55 + l2) * u, (0.75 + l2 * 0.6 + wDrop2) * u, (0.37 + l2) * u, (0.82 + l2 * 0.6 + wDrop2) * u, (0.26 + l2 * 0.5) * u, (0.69 + wDrop1 * 0.25) * u);
		ctx.bezierCurveTo((0.18 + l1) * u, (0.91 + l1 * 0.7 + wDrop1) * u, (-0.11 + l1) * u, (0.98 + l1 * 0.7 + wDrop1) * u, (-0.23 + l1 * 0.5) * u, (0.74 + wDrop0 * 0.25) * u);
		ctx.bezierCurveTo((-0.34 + l0) * u, (0.74 + l0 * 0.5 + wDrop0) * u, (-0.54 + l0) * u * flare, (0.74 + l0 * 0.5 + wDrop0) * u, tip0[0] * u, tip0[1] * u);
		ctx.bezierCurveTo((-0.78 + l0) * u * flare, (0.49 + wDrop0 * 0.6) * u, (-0.70 + l0 * 0.5) * u, 0.34 * u, -0.58 * u, 0.14 * u);
		ctx.bezierCurveTo(-0.52 * u, -0.08 * u, -0.56 * u, -0.48 * u, -0.42 * u, -0.71 * u);
		ctx.bezierCurveTo(-0.29 * u, -0.87 * u, -0.15 * u, crownY * u, 0.03 * u, crownY * u);
		ctx.closePath();
	};

	const drawPhantomEcho = (ex, ey, rot, escx, escy, alpha, hueA, hueB) => {
		if (alpha <= 0.01) return;
		const [px, py] = clampPt(ex, ey, u * 0.96);
		c.save();
		c.translate(px, py);
		c.rotate(rot);
		c.scale(escx, escy);
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		traceBody(c);
		const eg = c.createLinearGradient(-0.6 * u, -0.8 * u, 0.6 * u, 0.8 * u);
		eg.addColorStop(0, hsla(hueA, 96, dark ? 68 : 48, alpha * 0.48));
		eg.addColorStop(0.55, hsla(hueB, 92, dark ? 64 : 46, alpha * 0.28));
		eg.addColorStop(1, hsla(hueA, 88, dark ? 56 : 42, 0));
		c.fillStyle = eg;
		c.fill();
		c.strokeStyle = hsla(hueA, 100, dark ? 78 : 48, alpha * 0.68);
		c.lineWidth = Math.max(minW, 0.018 * u);
		c.stroke();
		c.restore();
	};

	const drawEctoWisp = (wx, wy, ang, len, wid, hue, alpha) => {
		if (alpha <= 0.01 || len < 2) return;
		const [px, py] = clampPt(wx, wy, len * 0.6 + wid * 2 + 6);
		c.save();
		c.translate(px, py);
		c.rotate(ang);
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		const wg = c.createLinearGradient(0, 0, -len, 0);
		wg.addColorStop(0, hsla(hue, 100, dark ? 86 : 52, alpha * 0.95));
		wg.addColorStop(0.32, hsla((hue + 38) % 360, 96, dark ? 68 : 46, alpha * 0.56));
		wg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = wg;
		c.beginPath();
		c.moveTo(wid * 0.9, 0);
		c.quadraticCurveTo(-len * 0.18, -wid * 1.1, -len, -wid * 0.12 * Math.sin(t * 6 + hue));
		c.quadraticCurveTo(-len * 0.18, wid * 1.1, wid * 0.9, 0);
		c.closePath();
		c.fill();
		const head = c.createRadialGradient(0, 0, 0, 0, 0, wid * 1.6);
		head.addColorStop(0, `rgba(255,255,255,${(alpha * 0.88).toFixed(3)})`);
		head.addColorStop(0.45, hsla(hue, 100, dark ? 76 : 52, alpha * 0.45));
		head.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = head;
		c.beginPath(); c.arc(0, 0, wid * 1.6, 0, TAU); c.fill();
		c.restore();
	};

	const drawMistPuff = (mx, my, rx, ry, rot, hue, alpha) => {
		if (alpha <= 0.01) return;
		const [px, py] = clampPt(mx, my, Math.max(rx, ry) + 4);
		c.save();
		c.translate(px, py);
		c.rotate(rot);
		c.scale(1, ry / Math.max(1, rx));
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		const mg = c.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
		mg.addColorStop(0, hsla(hue, 96, dark ? 76 : 48, alpha * 0.56));
		mg.addColorStop(0.45, hsla((hue + 34) % 360, 90, dark ? 64 : 44, alpha * 0.24));
		mg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = mg;
		c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
		c.restore();
	};

	const amb = c.createRadialGradient(cx, cy + u * 0.08, u * 0.18, cx, cy + u * 0.05, u * 1.26);
	amb.addColorStop(0, hsla(toRed(214, v.red), 88, 56, (dark ? 0.24 : 0.12) * lit));
	amb.addColorStop(0.55, hsla(toRed(282, v.red), 84, 52, (dark ? 0.12 : 0.05) * lit));
	amb.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = amb;
	c.beginPath(); c.arc(cx, cy + u * 0.05, u * 1.26, 0, TAU); c.fill();

	if (readK > 0.05) {
		const [gx0, gy0] = clampPt(cx + qx * u * 0.14, cy + u * 1.02, u * 0.34);
		drawMistPuff(gx0, gy0, u * 0.78, u * 0.24, -0.05, 190, readK * 0.92 * lit);
		drawMistPuff(gx0 + qx * u * 0.10, gy0 - u * 0.04, u * 0.42, u * 0.13, -0.05, 178, readK * 0.85 * lit);
	}

	if (waitK > 0.05) {
		const [fx, fy] = clampPt(cx, cy + u * 0.28, u * 0.22);
		drawMistPuff(fx, fy, u * 0.96, u * 0.16, 0, 206, waitK * 0.85 * lit);
		drawMistPuff(fx, fy, u * 0.62, u * 0.07, 0, 286, waitK * 0.72 * lit);
	}

	if (surpK > 0.1) {
		drawPhantomEcho(cx + u * 0.08, cy + u * 0.14, lean * 0.4, sx * 1.14, sy * 0.94, surpK * 0.48 * lit, 188, 298);
	}

	if (confK > 0.1) {
		const sep = (I.rm ? 0.28 : 0.22 + 0.09 * Math.sin(t * 2.6)) * u;
		drawPhantomEcho(cx - sep, cy - u * 0.04, lean - 0.16, sx * 0.96, sy * 0.96, confK * 0.50 * lit, 188, 248);
		drawPhantomEcho(cx + sep, cy + u * 0.04, lean + 0.16, sx * 0.96, sy * 0.96, confK * 0.46 * lit, 292, 36);
	}

	if (v.red > 0.25) {
		const split = (I.rm ? 0.14 : 0.10 + 0.06 * Math.abs(Math.sin(t * 24))) * u * v.red;
		drawPhantomEcho(cx - split, cy - u * 0.02, lean - 0.04, sx, sy, v.red * 0.44 * lit, 352, 16);
		drawPhantomEcho(cx + split, cy + u * 0.02, lean + 0.04, sx, sy, v.red * 0.34 * lit, 286, 344);
	}

	const usePhaseBuf = melt > 0.03;
	let gBuf = null, gHalf = 0;
	if (usePhaseBuf) {
		const bSize = Math.max(4, Math.ceil(u * 2.8));
		gHalf = bSize * 0.5;
		gBuf = I.ghostBuf || (I.ghostBuf = document.createElement('canvas'));
		if (gBuf.width !== bSize || gBuf.height !== bSize) { gBuf.width = bSize; gBuf.height = bSize; }
		c = gBuf.getContext('2d');
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, bSize, bSize);
		c.save();
		c.globalAlpha = bodyAlpha;
		c.translate(gHalf, gHalf);
		c.rotate(lean);
		c.scale(sx, sy);
	} else {
		c.save();
		c.globalAlpha = bodyAlpha;
		c.translate(cx, cy);
		c.rotate(lean);
		c.scale(sx, sy);
	}

	c.save();
	traceBody(c);
	const bodyGrad = c.createRadialGradient(-0.04 * u, -0.18 * u, 0.04 * u, 0.04 * u, 0.06 * u, 1.12 * u);
	if (v.red > 0.25) {
		bodyGrad.addColorStop(0, '#4a1432');
		bodyGrad.addColorStop(0.45, '#2c0b22');
		bodyGrad.addColorStop(0.82, '#1a0616');
		bodyGrad.addColorStop(1, '#48132a');
	} else {
		bodyGrad.addColorStop(0, '#2a4c8a');
		bodyGrad.addColorStop(0.34, '#1b356b');
		bodyGrad.addColorStop(0.68, '#162452');
		bodyGrad.addColorStop(1, '#2b2d62');
	}
	c.fillStyle = bodyGrad;
	c.fill();
	c.clip();

	const leftCyan = c.createRadialGradient(-0.62 * u, -0.46 * u, 0.02 * u, -0.46 * u, -0.34 * u, 0.72 * u);
	leftCyan.addColorStop(0, hsla(toRed(188, v.red), 100, 68, 0.98 * lit));
	leftCyan.addColorStop(0.34, hsla(toRed(196, v.red), 98, 54, 0.56 * lit));
	leftCyan.addColorStop(0.72, hsla(toRed(206, v.red), 90, 44, 0.14 * lit));
	leftCyan.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = leftCyan;
	c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);

	const rightViolet = c.createRadialGradient(0.58 * u, -0.48 * u, 0.04 * u, 0.44 * u, -0.26 * u, 0.86 * u);
	rightViolet.addColorStop(0, hsla(toRed(294, v.red), 100, 76, 0.96 * lit));
	rightViolet.addColorStop(0.38, hsla(toRed(272, v.red), 94, 62, 0.58 * lit));
	rightViolet.addColorStop(0.76, hsla(toRed(252, v.red), 84, 48, 0.14 * lit));
	rightViolet.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = rightViolet;
	c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);

	const coreDepth = c.createRadialGradient(0.06 * u, -0.18 * u, 0.04 * u, 0.05 * u, -0.14 * u, 0.56 * u);
	coreDepth.addColorStop(0, v.red > 0.25 ? 'rgba(22,4,16,0.52)' : 'rgba(8,18,56,0.56)');
	coreDepth.addColorStop(0.65, v.red > 0.25 ? 'rgba(22,4,16,0.22)' : 'rgba(10,24,68,0.22)');
	coreDepth.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = coreDepth;
	c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);

	const warmLeft = c.createRadialGradient(-0.58 * u, 0.60 * u, 0.02 * u, -0.44 * u, 0.48 * u, 0.64 * u);
	warmLeft.addColorStop(0, hsla(toRed(36, v.red), 100, 68, (0.98 + happyK * 0.02) * lit));
	warmLeft.addColorStop(0.38, hsla(toRed(28, v.red), 98, 56, 0.56 * lit));
	warmLeft.addColorStop(0.78, hsla(toRed(166, v.red), 68, 54, 0.22 * lit));
	warmLeft.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = warmLeft;
	c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);

	const warmMid = c.createRadialGradient(-0.04 * u, 0.86 * u, 0.02 * u, 0.0 * u, 0.66 * u, 0.62 * u);
	warmMid.addColorStop(0, hsla(toRed(16, v.red), 100, 68, 0.98 * lit));
	warmMid.addColorStop(0.42, hsla(toRed(348, v.red), 94, 64, 0.56 * lit));
	warmMid.addColorStop(0.82, hsla(toRed(304, v.red), 82, 56, 0.14 * lit));
	warmMid.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = warmMid;
	c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);

	const warmRight = c.createRadialGradient(0.54 * u, 0.62 * u, 0.02 * u, 0.46 * u, 0.52 * u, 0.54 * u);
	warmRight.addColorStop(0, hsla(toRed(326, v.red), 96, 72, 0.92 * lit));
	warmRight.addColorStop(0.46, hsla(toRed(282, v.red), 92, 64, 0.48 * lit));
	warmRight.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = warmRight;
	c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);

	if (readK > 0.05) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const readUp = c.createRadialGradient(qx * 0.26 * u, 0.56 * u, 0.04 * u, 0, 0.34 * u, 0.86 * u);
		readUp.addColorStop(0, hsla(188, 100, 80, 0.42 * readK * lit));
		readUp.addColorStop(0.5, hsla(212, 96, 72, 0.18 * readK * lit));
		readUp.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = readUp;
		c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);
		c.restore();
	}

	if (doneK > 0.05) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const doneGlow = c.createRadialGradient(0, -0.34 * u, 0.04 * u, 0, -0.18 * u, 0.96 * u);
		doneGlow.addColorStop(0, hsla(164, 100, 80, 0.44 * doneK * lit));
		doneGlow.addColorStop(0.55, hsla(188, 96, 70, 0.22 * doneK * lit));
		doneGlow.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = doneGlow;
		c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);
		c.restore();
	}

	if (nudgePop > 0.05) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const ng = c.createRadialGradient(0, -0.22 * u, 0.04 * u, 0, -0.12 * u, 0.92 * u);
		ng.addColorStop(0, hsla(192, 100, 86, 0.36 * nudgePop * lit));
		ng.addColorStop(0.6, hsla(294, 96, 74, 0.16 * nudgePop * lit));
		ng.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = ng;
		c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);
		c.restore();
	}

	if (happyK > 0.1 && doneK < 0.35) {
		const hk = happyK * (1 - doneK);
		c.save();
		c.globalCompositeOperation = 'lighter';
		const hg = c.createRadialGradient(-0.04 * u, 0.34 * u, 0.06 * u, 0, 0.14 * u, 0.96 * u);
		hg.addColorStop(0, hsla(30, 100, 74, 0.34 * hk * lit));
		hg.addColorStop(0.5, hsla(332, 98, 72, 0.20 * hk * lit));
		hg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = hg;
		c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u);
		c.restore();
	}

	const folds = [
		{ x0: -0.26, y0: 0.72, x1: -0.36, y1: 0.22, w: 0.13 },
		{ x0: 0.24, y0: 0.68, x1: -0.02, y1: 0.20, w: 0.15 },
		{ x0: 0.55, y0: 0.56, x1: 0.24, y1: 0.16, w: 0.13 },
	];
	for (const f of folds) {
		const fg = c.createLinearGradient((f.x0 - f.w) * u, f.y0 * u, (f.x0 + f.w) * u, f.y0 * u);
		fg.addColorStop(0, 'rgba(8,12,34,0)');
		fg.addColorStop(0.45, 'rgba(8,12,34,0.62)');
		fg.addColorStop(0.55, 'rgba(8,12,34,0.54)');
		fg.addColorStop(1, 'rgba(8,12,34,0)');
		c.strokeStyle = fg;
		c.lineWidth = f.w * 1.45 * u;
		c.lineCap = 'round';
		c.beginPath();
		c.moveTo(f.x0 * u, f.y0 * u);
		c.quadraticCurveTo(((f.x0 + f.x1) * 0.5 - 0.04) * u, (f.y0 + f.y1) * 0.5 * u, f.x1 * u, f.y1 * u);
		c.stroke();
	}

	const ridges = [
		{ x0: -0.54 + l0, y0: 0.58, x1: -0.44, y1: 0.12, hu: 38 },
		{ x0: -0.06 + l1, y0: 0.80, x1: -0.20, y1: 0.20, hu: 18 },
		{ x0: 0.34 + l2, y0: 0.68, x1: 0.08, y1: 0.20, hu: 334 },
		{ x0: 0.68 + l3, y0: 0.52, x1: 0.40, y1: 0.20, hu: 286 },
	];
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const rg of ridges) {
		const rGrad = c.createLinearGradient(rg.x0 * u, rg.y0 * u, rg.x1 * u, rg.y1 * u);
		rGrad.addColorStop(0, hsla(toRed(rg.hu, v.red), 100, 76, (0.48 + happyK * 0.18) * lit));
		rGrad.addColorStop(0.52, hsla(toRed(rg.hu, v.red), 94, 68, 0.16 * lit));
		rGrad.addColorStop(1, 'rgba(255,255,255,0)');
		c.strokeStyle = rGrad;
		c.lineWidth = 0.135 * u;
		c.lineCap = 'round';
		c.beginPath();
		c.moveTo(rg.x0 * u, rg.y0 * u);
		c.quadraticCurveTo(((rg.x0 + rg.x1) * 0.5 + 0.03) * u, (rg.y0 + rg.y1) * 0.5 * u, rg.x1 * u, rg.y1 * u);
		c.stroke();
	}

	const crown = c.createLinearGradient(0.06 * u, -0.90 * u, 0.24 * u, -0.48 * u);
	crown.addColorStop(0, 'rgba(255,255,255,0.68)');
	crown.addColorStop(0.32, 'rgba(246,232,255,0.34)');
	crown.addColorStop(0.70, 'rgba(220,185,255,0.08)');
	crown.addColorStop(1, 'rgba(255,255,255,0)');
	c.fillStyle = crown;
	c.beginPath();
	c.moveTo(-0.18 * u, -0.84 * u);
	c.bezierCurveTo(0.18 * u, -0.94 * u, 0.56 * u, -0.72 * u, 0.62 * u, -0.32 * u);
	c.bezierCurveTo(0.48 * u, -0.56 * u, 0.16 * u, -0.76 * u, -0.18 * u, -0.84 * u);
	c.closePath();
	c.fill();

	const leftFresnel = c.createLinearGradient(-0.58 * u, -0.58 * u, -0.34 * u, -0.26 * u);
	leftFresnel.addColorStop(0, hsla(toRed(188, v.red), 100, 82, 0.58 * lit));
	leftFresnel.addColorStop(0.55, hsla(toRed(194, v.red), 100, 72, 0.2 * lit));
	leftFresnel.addColorStop(1, 'rgba(0,0,0,0)');
	c.strokeStyle = leftFresnel;
	c.lineWidth = 0.055 * u;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(-0.32 * u, -0.78 * u);
	c.quadraticCurveTo(-0.54 * u, -0.54 * u, -0.54 * u, -0.10 * u);
	c.stroke();

	if (thinkK > 0.05) {
		const mindY = -0.62 * u;
		const mg = c.createRadialGradient(0.02 * u, mindY, 0.02 * u, 0.02 * u, mindY, 0.44 * u);
		mg.addColorStop(0, hsla(192, 100, 86, 0.72 * thinkK * lit));
		mg.addColorStop(0.42, hsla(282, 98, 72, 0.44 * thinkK * lit));
		mg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = mg;
		c.beginPath(); c.ellipse(0.02 * u, mindY, 0.44 * u, 0.24 * u, 0, 0, TAU); c.fill();

		c.lineCap = 'round';
		for (let i = 0; i < 2; i++) {
			const ang = tu * (2.2 - i * 0.7) + i * Math.PI;
			c.strokeStyle = hsla(i === 0 ? 188 : 296, 100, 84, 0.76 * thinkK * lit);
			c.lineWidth = Math.max(minW, (0.026 - i * 0.006) * u);
			c.beginPath(); c.ellipse(0.02 * u, mindY, (0.30 - i * 0.10) * u, (0.11 - i * 0.03) * u, i === 0 ? -0.12 : 0.14, ang, ang + Math.PI * 1.25); c.stroke();
		}
		for (let i = 0; i < 3; i++) {
			const a = tu * 2.5 + (i / 3) * TAU;
			const ox = 0.02 * u + Math.cos(a) * 0.26 * u;
			const oy = mindY + Math.sin(a) * 0.09 * u;
			const og = c.createRadialGradient(ox, oy, 0, ox, oy, 0.09 * u);
			og.addColorStop(0, `rgba(255,255,255,${(0.95 * thinkK).toFixed(3)})`);
			og.addColorStop(0.45, hsla(188 + i * 52, 100, 76, 0.65 * thinkK * lit));
			og.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = og;
			c.beginPath(); c.arc(ox, oy, 0.09 * u, 0, TAU); c.fill();
		}
	}
	c.restore();

	const drawCarvedEye = (ex, ey, rx, ry, isLeft) => {
		const blinkK = clamp(I.blink, 0.08, 1);
		const confRx = confK > 0.1 ? (isLeft ? 1 + confK * 0.24 : 1 - confK * 0.06) : 1;
		const confRy = confK > 0.1 ? (isLeft ? 1 + confK * 0.24 : 1 - confK * 0.56) : 1;
		const errSquint = 1 - v.red * 0.34;
		const readSquint = 1 - readK * 0.18;
		const waitDroop = 1 - melt * 0.28;
		const erx = rx * (1 + surpK * 0.20 + nudgePop * 0.12 + melt * 0.06) * confRx;
		const ery = ry * (1 + surpK * 0.26 + nudgePop * 0.14) * blinkK * errSquint * readSquint * waitDroop * confRy;

		c.save();
		c.translate(ex, ey);
		c.rotate((isLeft ? -0.05 : 0.03) + (v.red > 0.25 ? (isLeft ? 0.16 : -0.16) : 0) + (confK > 0.1 ? (isLeft ? -0.10 : 0.24) * confK : 0));

		if (happyK > 0.2 && blinkK > 0.2) {
			const cw2 = erx * 1.24, ch2 = ery * 0.48;
			c.save();
			c.globalCompositeOperation = 'lighter';
			const cheek = c.createRadialGradient(0, ch2 * 0.82, 0, 0, ch2 * 0.65, cw2 * 1.45);
			cheek.addColorStop(0, hsla(toRed(isLeft ? 24 : 338, v.red), 100, 72, 0.54 * happyK * lit));
			cheek.addColorStop(0.55, hsla(toRed(348, v.red), 96, 68, 0.24 * happyK * lit));
			cheek.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = cheek;
			c.beginPath(); c.ellipse(0, ch2 * 0.65, cw2 * 1.4, ch2 * 0.9, 0, 0, TAU); c.fill();
			c.restore();

			const traceCrescent = () => {
				c.beginPath();
				c.moveTo(-cw2, ch2 * 0.38);
				c.quadraticCurveTo(0, -ch2 * 1.48, cw2, ch2 * 0.38);
				c.quadraticCurveTo(0, -ch2 * 0.38, -cw2, ch2 * 0.38);
				c.closePath();
			};

			traceCrescent();
			const cLip = c.createLinearGradient(-cw2, -ch2, cw2, ch2);
			cLip.addColorStop(0, hsla(toRed(38, v.red), 100, 82, 0.92 * lit));
			cLip.addColorStop(1, hsla(toRed(324, v.red), 96, 82, 0.88 * lit));
			c.strokeStyle = cLip;
			c.lineWidth = Math.max(minW * 1.4, 0.044 * u);
			c.lineJoin = 'round';
			c.stroke();

			const cFill = c.createLinearGradient(0, -ch2, 0, ch2 * 0.5);
			cFill.addColorStop(0, '#01040c');
			cFill.addColorStop(0.7, '#06122e');
			cFill.addColorStop(1, '#183a6e');
			c.fillStyle = cFill;
			c.fill();
			c.restore();
			return;
		}

		const lipGrad = c.createLinearGradient(-erx, -ery * 0.6, erx, ery * 0.8);
		lipGrad.addColorStop(0, hsla(toRed(isLeft ? 188 : 204, v.red), 100, 82, 0.92 * lit));
		lipGrad.addColorStop(0.48, hsla(toRed(222, v.red), 60, 56, 0.32 * lit));
		lipGrad.addColorStop(1, hsla(toRed(isLeft ? 214 : 292, v.red), 92, 80, 0.82 * lit));
		c.strokeStyle = lipGrad;
		c.lineWidth = Math.max(minW * 1.35, 0.044 * u);
		c.beginPath(); c.ellipse(0, 0, erx * 1.05, ery * 1.035, 0, 0, TAU); c.stroke();

		const sock = c.createRadialGradient(erx * 0.12, -ery * 0.14, erx * 0.06, 0, 0, Math.max(erx, ery) * 1.12);
		sock.addColorStop(0, '#000105');
		sock.addColorStop(0.64, '#020614');
		sock.addColorStop(0.88, '#081738');
		sock.addColorStop(1, '#153466');
		c.fillStyle = sock;
		c.beginPath(); c.ellipse(0, 0, erx, ery, 0, 0, TAU); c.fill();

		c.save();
		c.clip();
		c.globalCompositeOperation = 'lighter';
		const bounce = c.createRadialGradient(-erx * 0.34 + qx * erx * 0.22, ery * 0.66 + qy * ery * 0.16, 0, -erx * 0.24, ery * 0.62, erx * 0.88);
		bounce.addColorStop(0, hsla(toRed(38, v.red), 98, 60, 0.36 * lit));
		bounce.addColorStop(0.45, hsla(toRed(186, v.red), 92, 52, 0.22 * lit));
		bounce.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = bounce;
		c.fillRect(-erx * 1.4, -ery * 1.4, erx * 2.8, ery * 2.8);

		const rimIn = c.createRadialGradient(erx * 0.66, -ery * 0.38, 0, erx * 0.56, -ery * 0.34, erx * 0.72);
		rimIn.addColorStop(0, hsla(toRed(214, v.red), 96, 76, 0.24 * lit));
		rimIn.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = rimIn;
		c.fillRect(-erx * 1.4, -ery * 1.4, erx * 2.8, ery * 2.8);

		if (readK > 0.05) {
			const scanX = qx * erx * 0.52;
			const pageRefl = c.createRadialGradient(scanX, ery * 0.36, 0, scanX, ery * 0.34, erx * 0.92);
			pageRefl.addColorStop(0, hsla(188, 100, 90, 0.88 * readK * lit));
			pageRefl.addColorStop(0.42, hsla(198, 100, 74, 0.44 * readK * lit));
			pageRefl.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = pageRefl;
			c.fillRect(-erx * 1.2, -ery * 1.2, erx * 2.4, ery * 2.4);
		}

		if (thinkK > 0.05) {
			const tgEye = c.createRadialGradient(qx * erx * 0.35, -ery * 0.36, 0, qx * erx * 0.25, -ery * 0.34, erx * 0.82);
			tgEye.addColorStop(0, hsla(286, 100, 88, 0.72 * thinkK * lit));
			tgEye.addColorStop(0.45, hsla(194, 100, 74, 0.36 * thinkK * lit));
			tgEye.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = tgEye;
			c.fillRect(-erx * 1.2, -ery * 1.2, erx * 2.4, ery * 2.4);
		}

		if (searchK > 0.05) {
			const sxEye = searchPhase * erx * 0.46;
			const sgEye = c.createRadialGradient(sxEye, -ery * 0.04, 0, sxEye, -ery * 0.04, erx * 0.78);
			sgEye.addColorStop(0, hsla(186, 100, 90, 0.92 * searchK * lit));
			sgEye.addColorStop(0.45, hsla(202, 100, 72, 0.42 * searchK * lit));
			sgEye.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = sgEye;
			c.fillRect(-erx * 1.2, -ery * 1.2, erx * 2.4, ery * 2.4);
		}

		if (surpK > 0.1) {
			c.strokeStyle = `rgba(210,250,255,${(0.75 * surpK).toFixed(3)})`;
			c.lineWidth = Math.max(minW, 0.018 * u);
			c.beginPath(); c.ellipse(0, 0, erx * 0.44, ery * 0.36, 0, 0, TAU); c.stroke();
			const cg = c.createRadialGradient(-erx * 0.24, -ery * 0.34, 0, -erx * 0.24, -ery * 0.34, erx * 0.42);
			cg.addColorStop(0, `rgba(245,255,255,${(0.78 * surpK).toFixed(3)})`);
			cg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = cg;
			c.fillRect(-erx, -ery, erx * 2, ery * 2);
		}

		if (workK > 0.05) {
			const wgEye = c.createRadialGradient(qx * erx * 0.32, ery * 0.34, 0, qx * erx * 0.25, ery * 0.32, erx * 0.74);
			wgEye.addColorStop(0, hsla(38, 100, 82, 0.68 * workK * lit));
			wgEye.addColorStop(0.5, hsla(290, 100, 74, 0.32 * workK * lit));
			wgEye.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = wgEye;
			c.fillRect(-erx, -ery, erx * 2, ery * 2);
		}

		if (doneK > 0.1) {
			const dgEye = c.createRadialGradient(0, -ery * 0.14, 0, 0, -ery * 0.10, erx * 0.78);
			dgEye.addColorStop(0, hsla(162, 100, 88, 0.85 * doneK * lit));
			dgEye.addColorStop(0.45, hsla(176, 100, 70, 0.38 * doneK * lit));
			dgEye.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = dgEye;
			c.fillRect(-erx, -ery, erx * 2, ery * 2);
		}

		if (confK > 0.1) {
			const gxC = qx * erx * 0.36, gyC = qy * ery * 0.25;
			if (isLeft) {
				c.strokeStyle = hsla(44, 100, 82, 0.82 * confK * lit);
				c.lineWidth = Math.max(minW, 0.017 * u);
				c.beginPath();
				for (let s = 0; s <= 18; s++) {
					const a = (s / 18) * TAU * 1.4 + t * 2.4;
					const rr = (s / 18) * erx * 0.56;
					const px = gxC + Math.cos(a) * rr, py = gyC + Math.sin(a) * rr * 1.15;
					if (s) c.lineTo(px, py); else c.moveTo(px, py);
				}
				c.stroke();
			} else {
				const cgEye = c.createRadialGradient(gxC, gyC, 0, gxC, gyC, erx * 0.72);
				cgEye.addColorStop(0, hsla(44, 100, 84, 0.72 * confK * lit));
				cgEye.addColorStop(1, 'rgba(0,0,0,0)');
				c.fillStyle = cgEye;
				c.fillRect(-erx, -ery, erx * 2, ery * 2);
			}
		}
		c.restore();

		c.strokeStyle = isLeft ? 'rgba(205,250,255,0.68)' : 'rgba(232,216,255,0.58)';
		c.lineWidth = Math.max(minW * 0.75, 0.016 * u);
		c.beginPath(); c.ellipse(0, 0, erx * 1.02, ery * 1.01, 0, isLeft ? Math.PI * 0.55 : -Math.PI * 0.35, isLeft ? Math.PI * 1.42 : Math.PI * 0.35); c.stroke();
		c.restore();
	};

	const gxShift = qx * 0.16 * u;
	const gyShift = qy * 0.12 * u + melt * 0.12 * u;
	const p34 = clamp(0.18 - qx * 0.22, -0.2, 0.35);
	const leftEyeX = (-0.24 - melt * 0.04) * u + gxShift, leftEyeY = -0.25 * u + gyShift;
	const rightEyeX = (0.18 + melt * 0.04) * u + gxShift, rightEyeY = -0.22 * u + gyShift;
	drawCarvedEye(leftEyeX, leftEyeY, (0.145 - p34 * 0.04) * u, 0.245 * u, true);
	drawCarvedEye(rightEyeX, rightEyeY, (0.178 + p34 * 0.03) * u, 0.258 * u, false);

	if (v.red > 0.3) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (let i = 0; i < 3; i++) {
			const fy = (-0.52 + i * 0.44 + Math.sin(t * 24 + i * 3) * 0.04) * u;
			c.strokeStyle = hsla(352, 100, 74, 0.28 * v.red * lit);
			c.lineWidth = Math.max(minW * 0.7, 0.014 * u);
			c.beginPath(); c.moveTo(-0.72 * u, fy); c.lineTo(0.72 * u, fy); c.stroke();
		}
		c.restore();
	}

	const pat = pattern(I, c, 'dither');
	const dkScale = 1 / I.dpr;
	pat.setTransform(new DOMMatrix([dkScale * I.dpr, 0, 0, dkScale * I.dpr, I.rm ? 0 : Math.floor(Math.random() * 96), I.rm ? 0 : Math.floor(Math.random() * 96)]));
	c.fillStyle = pat; c.globalAlpha = 0.11;
	c.fillRect(-1.1 * u, -1.1 * u, 2.2 * u, 2.2 * u);
	c.restore();

	traceBody(c);
	const rimConic = c.createConicGradient(-Math.PI * 0.72, 0, -0.05 * u);
	const rimA = (dark ? 0.46 : 0.68) * lit;
	rimConic.addColorStop(0, hsla(toRed(190, v.red), 100, 76, rimA));
	rimConic.addColorStop(0.28, hsla(toRed(282, v.red), 96, 80, rimA));
	rimConic.addColorStop(0.56, hsla(toRed(326, v.red), 96, 76, rimA * 0.92));
	rimConic.addColorStop(0.76, hsla(toRed(28, v.red), 100, 72, rimA * 1.05));
	rimConic.addColorStop(1, hsla(toRed(190, v.red), 100, 76, rimA));
	c.strokeStyle = rimConic;
	c.lineWidth = Math.max(minW * 0.85, 0.013 * u);
	c.stroke();

	if (searchK > 0.05) {
		const beamDir = Math.sign(searchPhase) || 1;
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		for (const [ex, ey] of [[leftEyeX, leftEyeY], [rightEyeX, rightEyeY]]) {
			const bx = ex + beamDir * u * 0.72;
			const by = ey + u * 0.08;
			const bg = c.createLinearGradient(ex, ey, bx, by);
			bg.addColorStop(0, hsla(188, 100, 86, 0.42 * searchK * lit));
			bg.addColorStop(0.55, hsla(208, 96, 74, 0.16 * searchK * lit));
			bg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = bg;
			c.beginPath();
			c.moveTo(ex, ey - u * 0.05);
			c.lineTo(bx, by - u * 0.22);
			c.lineTo(bx, by + u * 0.24);
			c.lineTo(ex, ey + u * 0.05);
			c.closePath();
			c.fill();
		}
		c.restore();
	}

	if (workK > 0.05) {
		const tips = [
			[tip0[0] * u, tip0[1] * u, 36],
			[tip1[0] * u, tip1[1] * u, 190],
			[tip2[0] * u, tip2[1] * u, 326],
			[tip3[0] * u, tip3[1] * u, 286],
		];
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		for (let i = 0; i < tips.length; i++) {
			const [tx, ty, hu] = tips[i];
			const pulse = 0.55 + 0.45 * Math.sin(wu * 5.2 + i * 1.7);
			const tg = c.createRadialGradient(tx, ty, 0, tx, ty, u * 0.22);
			tg.addColorStop(0, `rgba(255,255,255,${(0.75 * pulse * workK).toFixed(3)})`);
			tg.addColorStop(0.38, hsla(hu, 100, dark ? 76 : 50, 0.55 * pulse * workK * lit));
			tg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = tg;
			c.beginPath(); c.arc(tx, ty, u * 0.22, 0, TAU); c.fill();
		}
		c.lineCap = 'round';
		for (let i = 0; i < tips.length - 1; i++) {
			const [x0, y0, hu] = tips[i], [x1, y1] = tips[i + 1];
			const midX = (x0 + x1) * 0.5;
			const midY = Math.max(y0, y1) + u * (0.10 + 0.06 * Math.sin(wu * 6.5 + i * 2.1));
			c.strokeStyle = hsla(hu, 100, dark ? 80 : 48, 0.72 * workK * lit);
			c.lineWidth = Math.max(minW, u * 0.018);
			c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(midX, midY, x1, y1); c.stroke();
			const p = I.rm ? 0.5 : ((wu * 1.4 + i * 0.33) % 1);
			const inv = 1 - p;
			const sx2 = inv * inv * x0 + 2 * inv * p * midX + p * p * x1;
			const sy2 = inv * inv * y0 + 2 * inv * p * midY + p * p * y1;
			c.save();
			c.translate(sx2, sy2);
			c.rotate(wu * 4.5 + i * 1.2);
			const sz = u * 0.062 * workK;
			c.fillStyle = hsla((hu + 40) % 360, 100, dark ? 86 : 52, 0.94 * workK * lit);
			c.beginPath();
			c.moveTo(0, -sz); c.lineTo(sz * 0.7, 0); c.lineTo(0, sz); c.lineTo(-sz * 0.7, 0);
			c.closePath(); c.fill();
			c.restore();

			const sp = I.rm ? 0.45 : ((wu * 1.9 + i * 0.37) % 1);
			const spX = midX + Math.sin(wu * 5 + i * 2) * u * 0.08;
			const spY = midY + u * (0.04 + 0.14 * sp);
			const spA = Math.sin(sp * Math.PI) * 0.85 * workK * lit;
			if (spA > 0.02) {
				c.fillStyle = hsla(hu, 100, dark ? 88 : 54, spA);
				c.beginPath(); c.arc(spX, spY, Math.max(minW, u * 0.024 * (1 - 0.3 * sp)), 0, TAU); c.fill();
			}
		}
		c.restore();
	}

	c.restore();

	if (usePhaseBuf) {
		c.save();
		c.globalCompositeOperation = 'destination-in';
		const cutTop = gHalf + u * mix(1.05, -0.02, melt);
		const cutBot = gHalf + u * mix(1.35, 0.34, melt);
		const maskG = c.createLinearGradient(0, cutTop, 0, cutBot);
		maskG.addColorStop(0, 'rgba(0,0,0,1)');
		maskG.addColorStop(0.58, 'rgba(0,0,0,0.72)');
		maskG.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = maskG;
		c.fillRect(0, 0, gBuf.width, gBuf.height);
		c.restore();
		c = outC;
		c.drawImage(gBuf, cx - gHalf, cy - gHalf);
		const [fx, fy] = clampPt(cx, cy + u * 0.28, u * 0.22);
		c.save();
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		const seam = c.createLinearGradient(fx - u * 0.82, fy, fx + u * 0.82, fy);
		seam.addColorStop(0, 'rgba(0,0,0,0)');
		seam.addColorStop(0.28, hsla(192, 100, dark ? 78 : 48, 0.55 * melt * lit));
		seam.addColorStop(0.5, hsla(246, 98, dark ? 86 : 52, 0.72 * melt * lit));
		seam.addColorStop(0.72, hsla(296, 96, dark ? 78 : 48, 0.55 * melt * lit));
		seam.addColorStop(1, 'rgba(0,0,0,0)');
		c.strokeStyle = seam;
		c.lineWidth = Math.max(minW, u * 0.022);
		c.lineCap = 'round';
		c.beginPath(); c.ellipse(fx, fy, u * 0.78, u * 0.09, 0, 0.14 * Math.PI, 0.86 * Math.PI); c.stroke();
		c.restore();
	}

	if (thinkK > 0.05) {
		const [vx, vy] = clampPt(cx + u * 0.06, cy - u * 1.16, u * 0.24);
		drawMistPuff(vx, vy, u * 0.42, u * 0.18, -0.08, 286, thinkK * 0.65 * lit);
		drawMistPuff(vx - u * 0.06, vy + u * 0.02, u * 0.28, u * 0.12, 0.06, 190, thinkK * 0.72 * lit);
		c.save();
		c.translate(vx, vy);
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		c.lineCap = 'round';
		for (let i = 0; i < 3; i++) {
			const a = tu * (2.4 - i * 0.5) + i * 2.1;
			const rx = u * (0.32 - i * 0.08), ry = u * (0.12 - i * 0.03);
			c.strokeStyle = hsla(190 + i * 48, 100, dark ? 82 : 48, thinkK * (0.82 - i * 0.14) * lit);
			c.lineWidth = Math.max(minW, u * (0.022 - i * 0.004));
			c.beginPath(); c.ellipse(0, 0, rx, ry, -0.1, a, a + Math.PI * 1.18); c.stroke();
		}
		c.restore();
	}

	if (doneK > 0.05) {
		const [dx, dy] = clampPt(cx, cy - u * 1.15, u * 0.24);
		drawMistPuff(dx, dy, u * 0.34, u * 0.22, 0, 162, doneK * 0.72 * lit);
		c.save();
		c.translate(dx, dy);
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		c.lineCap = 'round';
		c.lineJoin = 'round';
		const sz = u * 0.20 * doneK;
		c.strokeStyle = hsla(160, 100, dark ? 74 : 42, 0.52 * doneK * lit);
		c.lineWidth = Math.max(minW * 2.2, u * 0.068);
		c.beginPath(); c.moveTo(-sz * 0.9, sz * 0.05); c.lineTo(-sz * 0.2, sz * 0.72); c.lineTo(sz * 0.95, -sz * 0.62); c.stroke();
		c.strokeStyle = hsla(166, 100, dark ? 92 : 46, 0.96 * doneK * lit);
		c.lineWidth = Math.max(minW * 1.2, u * 0.032);
		c.beginPath(); c.moveTo(-sz * 0.9, sz * 0.05); c.lineTo(-sz * 0.2, sz * 0.72); c.lineTo(sz * 0.95, -sz * 0.62); c.stroke();
		c.restore();
	}

	if (happyK > 0.1) {
		const pts = [[-0.90, -0.58, 36], [0.94, -0.52, 336], [-0.98, 0.08, 192], [0.98, 0.14, 44]];
		for (let i = 0; i < pts.length; i++) {
			const [ox, oy, hu] = pts[i];
			const tw = I.rm ? 1 : (0.55 + 0.45 * Math.sin(t * 5.2 + i * 1.9));
			const [sx2, sy2] = clampPt(cx + ox * u, cy + oy * u - happyBeat * u * 0.08, R * 0.14);
			star(I, c, sx2, sy2, R * 0.085 * happyK * tw, hu, happyK * lit);
		}
	}

	if (confK > 0.1) {
		const [kx, ky] = clampPt(cx + u * 0.26, cy - u * 1.12, u * 0.28);
		drawMistPuff(kx, ky, u * 0.36, u * 0.24, 0.2, 42, confK * 0.56 * lit);
		c.save();
		c.translate(kx, ky);
		c.rotate(0.22 + (I.rm ? 0 : Math.sin(t * 2.2) * 0.14));
		c.globalCompositeOperation = dark ? 'lighter' : 'source-over';
		c.lineCap = 'round';
		const rx = u * 0.28 * confK, ry = u * 0.16 * confK;
		c.strokeStyle = hsla(42, 100, dark ? 78 : 48, 0.45 * confK * lit);
		c.lineWidth = Math.max(minW * 2, u * 0.052);
		c.beginPath();
		for (let i = 0; i <= 40; i++) {
			const p = (i / 40) * TAU;
			const px = Math.sin(p) * rx + Math.sin(p * 2 + t * 2) * rx * 0.22;
			const py = Math.sin(p * 2) * ry * 0.68 + Math.cos(p * 3) * ry * 0.26;
			if (i) c.lineTo(px, py); else c.moveTo(px, py);
		}
		c.stroke();
		c.strokeStyle = hsla(46, 100, dark ? 92 : 48, 0.94 * confK * lit);
		c.lineWidth = Math.max(minW, u * 0.024);
		c.stroke();
		c.restore();
	}

	if (surpK > 0.1) {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * TAU - 0.25;
			const dist = u * (0.94 + 0.20 * surpK);
			drawEctoWisp(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, a, u * 0.28 * surpK, u * 0.048 * surpK, i % 2 ? 190 : 302, surpK * 0.88 * lit);
		}
	}
};

const DRAW = { glass: drawGlass, face: drawFace, halo: drawHalo, ticks: drawTicks, hex: drawHex, wave: drawWave, aurora: drawAurora, liquid: drawLiquid, core: drawCore, flux: drawFlux, mesh: drawMesh, pod: drawPod, ghost: drawGhost };

const RIP = { glass: [200, 95, 72], face: [24, 90, 65], halo: [222, 100, 70], ticks: [220, 10, 30], hex: [176, 85, 58], wave: [288, 90, 66], aurora: [212, 96, 70], liquid: [208, 86, 72], core: [194, 96, 68], flux: [200, 96, 70], mesh: [196, 92, 72], pod: [216, 72, 68], ghost: [288, 96, 74] };

const drawEyes = (I, c, x, y, R, col, glow) => {
	if (!I.spec.eyes) return;
	const v = I.v, M = I.M || NOM, ex = x + (v.gx + M.gx) * R * 0.16, ey = y - R * 0.02 + (v.gy + M.gy) * R * 0.13, sp = R * 0.2;
	const w = Math.max(1.6 * I.dpr, R * 0.11);
	const colored = I.spec.eyeTint === 'color';
	const eyeStyle = I.spec.eyeStyle || 'pill';
	const ea = 1 - v.dim * 0.4;
	c.save();
	c.globalCompositeOperation = 'source-over';
	c.fillStyle = col; c.strokeStyle = col;
	if (glow) { c.shadowColor = col; c.shadowBlur = R * 0.15; }
	for (const s of [-1, 1]) {
		const cx = ex + s * sp;
		if (colored) {
			const Le = glow ? 70 : 50, h1 = toRed(s < 0 ? 290 : 12, v.red), h2 = toRed(s < 0 ? 216 : 196, v.red);
			const eg = c.createLinearGradient(cx, ey - R * 0.16, cx, ey + R * 0.16);
			eg.addColorStop(0, hsla(h1, 95, Le, ea)); eg.addColorStop(0.5, hsla(h2, 85, glow ? 88 : 60, ea)); eg.addColorStop(1, hsla(h2, 95, Le, ea));
			c.fillStyle = c.strokeStyle = eg; c.shadowColor = hsla(h1, 95, Le, 0.9); c.shadowBlur = R * (glow ? 0.26 : 0.1);
		}
		const sm = clamp(Math.max(v.happy, M.smile), 0, 1);
		const h0 = Math.max(w * 0.7, R * 0.3 * v.open * M.open * I.blink * (1 - Math.max(0, s * M.sq)));
		const h = mix(h0, w * 0.7, smooth(0, 0.65, sm));
		drawEyeGlyph(c, cx, ey, w, h, R, eyeStyle, sm, 1, glow, I.dpr);
	}
	c.restore();
};

const RD = { insts: new Set(), raf: 0, last: 0, capture: false, capT: 0, nextId: 0 };
const nowSec = () => (RD.capture ? RD.capT : performance.now() / 1000);
const ease = (k, dt) => Math.min(1, dt * k);
const step = (I, t, dt) => {
	const A = actOf(I), v = I.v, rm = I.rm;
	const mn = I.spec.manner;
	const mw = mn ? clamp(mn.weight ?? 0.5, 0, 1) : 0.5;
	const es = mn ? 1 + (0.5 - mw) * 0.85 : 1;
	const stillMul = mn?.idle === 'still' ? 0.35 : 1;
	for (const k of VK) v[k] += (val(A, k) - v[k]) * (rm ? 1 : ease((k === 'P' ? 1.5 : 3) * es, dt));
	for (const mk of ['happy', 'surprised', 'confused']) {
		const target = I.mood === mk ? 1 : 0;
		I.moodW[mk] += (target - I.moodW[mk]) * (rm ? 1 : ease(7 * es, dt));
	}

	const sg = I.spec.kind === 'glass' ? 0 : 1, sur = sg * (rm ? (oneShot(I, 'surprise', I.surT) >= 0 ? 1 : 0) : clamp(1 - (t - I.surT) / 0.6, 0, 1));
	const [open, gx0, gy0] = A.eye;
	const gx = Array.isArray(I.gazeOverride) ? I.gazeOverride[0] : gx0;
	const gy = Array.isArray(I.gazeOverride) ? I.gazeOverride[1] : gy0;
	v.open += (open + sur * 0.4 - v.open) * (rm ? 1 : ease(9 * es, dt));
	v.gx += (gx - v.gx) * (rm ? 1 : ease(6 * es, dt)); v.gy += (gy - v.gy) * (rm ? 1 : ease(6 * es, dt));
	const spinScale = mn?.idle === 'still' ? 0.72 : 1;
	I.ph += rm ? 0 : v.spin * spinScale * dt * TAU * 0.5;
	I.ph2 += rm ? 0 : (0.6 + v.spin * spinScale) * dt * 2.2;

	const per = I.act === 'sleeping' ? 5.4 : 3.6;
	I.br = rm ? 0 : Math.sin((t * TAU) / per) * stillMul;
	I.fl = rm ? 0 : I.fl * Math.exp(-dt * 5);
	I.shk = rm ? 0 : Math.exp(-(t - I.actT) * 1.5);

	if (!rm && t > I.blinkNext) { I.blinkT = t; I.blinkNext = t + 2.4 + Math.random() * 3.4; }
	const bt = t - I.blinkT;
	I.blink = !rm && bt < 0.16 && I.act !== 'sleeping' ? Math.abs(bt - 0.08) / 0.08 : 1;
	const kind = I.spec.kind;
	if (kind !== 'halo' && kind !== 'ticks') stepGaze(I, t, dt);

	stepFx(I, t, dt);
	if (kind === 'halo') {

		I.sp = I.sp.filter((s) => t - s.t0 < s.life);
		if (!rm && I.sp.length < 40 && Math.random() < dt * (1.5 + 7 * v.spin)) {
			const right = Math.random() < 0.5, f = (right ? 0 : Math.PI) + rnd(-0.75, 0.75);
			I.sp.push({ f, w: (right ? -1 : 1) * rnd(0.1, 0.4), dr: rnd(-0.03, 0.05), sz: rnd(0.01, 0.024), t0: t, life: rnd(0.6, 1.6) });
		}

		if (!rm && baseOf(I.act) === 'working' && fxOf(I, 'working') === 'sparks' && I.sp.length < 90)
			for (let n = Math.random() < dt * 50 ? 2 : 0; n > 0; n--) I.sp.push({ f: t * 2.4 + rnd(-0.2, 0.2), w: rnd(-1.4, 1.4), dr: rnd(0, 0.03), v: rnd(0.3, 0.8), sz: rnd(0.01, 0.022), t0: t, life: rnd(0.25, 0.55) });

		for (; I.burst > 0; I.burst--) I.sp.push({ f: rnd(0, TAU), w: rnd(-0.6, 0.6), dr: rnd(0.02, 0.12), v: rnd(0.1, 0.6), sz: rnd(0.012, 0.026), t0: t, life: rnd(0.4, 0.9) });

		if (rm) I.sp = baseOf(I.act) === 'working' && fxOf(I, 'working') === 'sparks' ? STILL_SPARKS : [];
	}
	if (kind === 'ticks') {

		const b = clamp(v.whip, 0, 0.93), w = 360 / Math.max(0.5, v.P);
		const sp = rm ? 0 : (-w * (1 - b * Math.cos(((I.H - 210) * Math.PI) / 180))) / Math.sqrt(1 - b * b);
		I.hv = sp; I.H = rm ? 200 : (((I.H + sp * dt) % 360) + 360) % 360;

		const tw = rm ? 0 : Math.PI * v.tw * (0.55 + 0.9 * (0.5 + 0.5 * Math.sin(t * 0.37)));
		I.twv = tw; I.tw = rm ? 0.5 : I.tw + tw * dt;
	}
};
const BODY_KEYS = ['dx', 'dy', 'rot', 'sc', 'sx', 'sy', 'gx', 'gy', 'open', 'so', 'sb', 'st', 'smile', 'sq'];
const smoothBodyMods = (I, raw, t) => {
	const mp = mannerParams(I);
	if (!mp) return raw;
	const dt = I.bsT === undefined ? 0 : clamp(t - I.bsT, 0, 0.2);
	I.bsT = t;
	if (!I.bs || !dt || I.rm) {
		I.bs = Object.fromEntries(BODY_KEYS.filter((k) => raw[k] !== undefined).map((k) => [k, [raw[k], 0]]));
		return raw;
	}
	const out = { ...raw };
	for (const k of BODY_KEYS) {
		if (raw[k] === undefined) continue;
		const s = (I.bs[k] ||= [raw[k], 0]);
		const fast = k === 'gx' || k === 'gy' || k === 'open' || k === 'smile' || k === 'sq';
		spring(s, raw[k], fast ? mp.bodyW * 1.15 : mp.bodyW, fast ? clamp(mp.bodyZ + 0.14, 0.36, 0.98) : mp.bodyZ, dt);
		if (k === 'smile' || k === 'sq') out[k] = clamp(s[0], 0, 1);
		else if (k === 'sc' || k === 'sx' || k === 'sy' || k === 'open' || k === 'so' || k === 'sb') out[k] = Math.max(0.25, s[0]);
		else out[k] = s[0];
	}
	return out;
};

const drawSleepZ = (I, c, x, y, R, t) => {
	const dk = !!I.spec.onDark;
	const ch = c.canvas?.height || 0;
	const rise = Math.min(R * 1.55, Math.max(R * 0.65, y - R * 0.35));
	c.save();
	c.lineCap = 'round';
	c.lineJoin = 'round';
	c.strokeStyle = dk ? 'rgba(210, 224, 255, 0.85)' : 'rgba(52, 62, 84, 0.78)';
	for (let i = 0; i < 3; i++) {
		const ph = I.rm ? (i + 0.5) / 3 : (((t * 0.32 + i / 3) % 1) + 1) % 1;
		const fade = Math.sin(ph * Math.PI);
		if (fade < 0.04) continue;
		const s = R * (0.14 + 0.14 * ph);
		const zx = x + R * (0.24 + 0.18 * ph) + Math.sin(ph * TAU + i) * R * 0.08;
		const zy = Math.max(s + 4, y - R * 0.92 - rise * ph);
		if (ch && zy > ch - s) continue;
		c.globalAlpha = fade * 0.82;
		c.lineWidth = Math.max(1.3 * I.dpr, s * 0.22);
		c.beginPath();
		c.moveTo(zx - s * 0.5, zy - s * 0.55);
		c.lineTo(zx + s * 0.5, zy - s * 0.55);
		c.lineTo(zx - s * 0.5, zy + s * 0.55);
		c.lineTo(zx + s * 0.5, zy + s * 0.55);
		c.stroke();
	}
	c.restore();
};

const drawTo = (I, c, W, H, t) => {
	const f = I.frame;
	const st = I.stage;
	const baseW = st ? st.anchorW : W;
	const baseH = st ? st.anchorH : H;
	const offX = st ? st.padLeft : 0;
	const offY = st ? st.padTop : 0;
	c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
	c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	const fr = I.spec.framing || {};
	const fitMul = fr.fit === 'cover' ? 1.16 : fr.fit === 'fill' ? 1.09 : 1;
	const zoomMul = Number.isFinite(fr.zoom) ? fr.zoom : 1;
	const R = f.r * fitMul * zoomMul * Math.min(baseW, baseH);

	const mp = mannerParams(I);
	const hopDur = mp ? mp.hopDur : 0.42;
	const hopScale = mp ? mp.hopHeight : 1;
	const hu = (t - I.hopT) / hopDur, hop = mp && !I.rm ? 0 : I.rm ? (oneShot(I, 'hop', I.hopT) >= 0 ? 0.8 : 0) : hu >= 0 && hu < 1 ? Math.sin(Math.PI * hu) : 0;
	const su = (t - I.surT) / (0.5 / (mp ? mp.tempo : 1)), jolt = !I.rm && I.spec.kind !== 'glass' && su >= 0 && su < 1 ? Math.sin(su * Math.PI * 3) * (1 - su) : 0;
	const x = offX + (f.x + (Number.isFinite(fr.offsetX) ? fr.offsetX : 0)) * baseW;
	const y = offY + (f.y + (Number.isFinite(fr.offsetY) ? fr.offsetY : 0)) * baseH - hop * R * 0.3 * hopScale;
	I.hopY = -hop * R * 0.3 * hopScale;
	const sc = 1 + 0.015 * I.br + 0.06 * jolt * hopScale;
	c.save();
	c.translate(x, y); c.scale(sc, sc); c.translate(-x, -y);
	const kind = I.spec.kind;
	let bx = x, by = y;
	if (kind !== 'glass') {
		const rawM = styleMods(I, t);
		const M = (I.M = smoothBodyMods(I, rawM, t));
		bx = x + M.dx * R; by = y + M.dy * R;
		if (M.sx !== 1 || M.sy !== 1) { c.translate(bx, by + R); c.scale(M.sx, M.sy); c.translate(-bx, -(by + R)); }
		c.translate(bx, by); c.rotate(M.rot); c.scale(M.sc, M.sc); c.translate(-bx, -by);
	}
	DRAW[kind](I, c, bx, by, R, I.rm ? 1.3 : t);
	c.restore();
	if (I.act === 'sleeping') drawSleepZ(I, c, bx, by, R, t);
	if (kind === 'ghost' || kind === 'mesh' || kind === 'halo' || kind === 'face') {
		I.rips = [];
		return;
	}
	if (I.rm && kind !== 'glass') stillRing(I, c, bx, by, R);

	const rc = RIP[kind], gl = kind === 'glass' && I.gc;
	const [rx, ry, rR] = gl ? I.gc : [bx, by, R];
	I.rips = I.rips.filter(([t0, k]) => {
		const u = (t - t0) / 0.7; if (u >= 1) return false;
		if (u < 0) return true;
		c.strokeStyle = gl ? rainbow(c, rx, ry, I.v, I.spec.onDark ? 66 : 52, (1 - u) * 0.6 * k) : hsla(toRed(rc[0], I.v.red), rc[1], rc[2], (1 - u) * 0.5 * k);
		c.lineWidth = Math.max(1, rR * 0.05 * (1 - u));
		c.beginPath(); c.arc(rx, ry, rR * (1.02 + 0.4 * u * k), 0, TAU); c.stroke();
		return true;
	});
};
const draw = (I, t, seed = 0) => {
	const cv = I.out, W = cv.width, H = cv.height;
	const skinId = I.spec.skin || 'live';
	const ss = I.ss || 1;
	const rw = W * ss, rh = H * ss;
	if (skinId === 'live') {
		if (ss > 1) {
			if (!I.ssBuf) I.ssBuf = document.createElement('canvas');
			if (I.ssBuf.width !== rw || I.ssBuf.height !== rh) {
				I.ssBuf.width = rw;
				I.ssBuf.height = rh;
			}
			const sctx = I.ssBuf.getContext('2d');
			drawTo(I, sctx, rw, rh, t);
			I.ctx.setTransform(1, 0, 0, 1, 0, 0);
			I.ctx.clearRect(0, 0, W, H);
			I.ctx.imageSmoothingEnabled = true;
			I.ctx.imageSmoothingQuality = 'high';
			I.ctx.drawImage(I.ssBuf, 0, 0, rw, rh, 0, 0, W, H);
		} else {
			drawTo(I, I.ctx, W, H, t);
		}
		if (I.onDraw) I.onDraw(cv, t, seed);
		return;
	}
	if (!I.skinBuf) I.skinBuf = document.createElement('canvas');
	if (I.skinBuf.width !== rw || I.skinBuf.height !== rh) {
		I.skinBuf.width = rw;
		I.skinBuf.height = rh;
	}
	const sctx = I.skinBuf.getContext('2d');
	drawTo(I, sctx, rw, rh, t);
	const darkGround = ['glass', 'halo', 'aurora', 'liquid', 'core', 'flux', 'mesh', 'pod', 'ghost'].includes(I.spec.kind) || isDarkFaceFill(I.spec.faceFill);
	if (ss > 1) {
		if (!I.ssBuf) I.ssBuf = document.createElement('canvas');
		if (I.ssBuf.width !== rw || I.ssBuf.height !== rh) {
			I.ssBuf.width = rw;
			I.ssBuf.height = rh;
		}
		const bctx = I.ssBuf.getContext('2d');
		applySkin(bctx, I.skinBuf, skinId, seed, !!I.spec.onDark, I.skinScratch, darkGround, true);
		I.ctx.setTransform(1, 0, 0, 1, 0, 0);
		I.ctx.clearRect(0, 0, W, H);
		I.ctx.imageSmoothingEnabled = true;
		I.ctx.imageSmoothingQuality = 'high';
		I.ctx.drawImage(I.ssBuf, 0, 0, rw, rh, 0, 0, W, H);
	} else {
		applySkin(I.ctx, I.skinBuf, skinId, seed, !!I.spec.onDark, I.skinScratch, darkGround, true);
	}
	if (I.onDraw) I.onDraw(cv, t, seed);
};
const advanceInst = (I, t, dt, ignoreVis) => {
	if (!ignoreVis && !I.visible) return;
	const rw = I.el.offsetWidth, rh = I.el.offsetHeight;
	if (rw < 2 || rh < 2) return;
	const pad = I.stagePad || { top: 0, right: 0, bottom: 0, left: 0 };
	const totalW = rw + pad.left + pad.right;
	const totalH = rh + pad.top + pad.bottom;
	const rect = I.el.getBoundingClientRect();
	const cssScale = Math.max(1, (rect.width || rw) / Math.max(1, rw), (rect.height || rh) / Math.max(1, rh));
	const nativeDpr = Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * cssScale));
	const capScale = 960 / Math.max(1, Math.max(totalW, totalH));
	const outScale = Math.min(nativeDpr, capScale);
	const w = Math.max(2, Math.round(totalW * outScale));
	const h = Math.max(2, Math.round(totalH * outScale));
	const ss = Math.min(w, h) < 192 && Math.max(w, h) * 2 <= 960 ? 2 : 1;
	const drawScale = outScale * ss;
	I.ss = ss;
	I.stage = {
		padLeft: pad.left * drawScale,
		padTop: pad.top * drawScale,
		padRight: pad.right * drawScale,
		padBottom: pad.bottom * drawScale,
		anchorW: rw * drawScale,
		anchorH: rh * drawScale,
		northBias: pad.top / Math.max(1, rh),
	};
	if (I.out.width !== w || I.out.height !== h) { I.out.width = w; I.out.height = h; I.dirty = true; I.lastStep = -1; }
	I.dpr = Math.min(4, Math.max(1, drawScale / Math.max(1, cssScale)));
	step(I, t, dt);
	const skinId = I.spec.skin || 'live';
	const fps = I.spec.fps != null ? I.spec.fps : skinMeta(skinId).fps;
	const phase = RD.capture ? 0 : (I.fpsPhase || 0);
	const stepIdx = fps > 0 ? Math.floor(t * fps + phase) : -1;
	if (I.rm && !I.dirty) return;
	if (fps > 0 && stepIdx === I.lastStep && !I.dirty) return;
	I.lastStep = stepIdx;
	I.dirty = false;
	draw(I, t, stepIdx >= 0 ? stepIdx : Math.floor(t * 6));
};
const tick = (now) => {
	RD.raf = 0;
	if (RD.capture) return;
	const dt = Math.min(1 / 30, Math.max(0, (now - (RD.last || now)) / 1000)); RD.last = now;
	const t = now / 1000;
	for (const I of RD.insts) advanceInst(I, t, dt, false);
	if (RD.insts.size) RD.raf = requestAnimationFrame(tick);
};

export const entityClock = {
	setCapture(on, startTime = 0) {
		RD.capture = !!on;
		if (RD.capture) {
			if (RD.raf) { cancelAnimationFrame(RD.raf); RD.raf = 0; }
			RD.capT = startTime;
			for (const I of RD.insts) { I.dirty = true; I.lastStep = -1; }
		} else if (RD.insts.size && !RD.raf) {
			RD.last = performance.now();
			RD.raf = requestAnimationFrame(tick);
		}
	},
	step(dt = 1 / 30) {
		RD.capT += dt;
		for (const I of RD.insts) advanceInst(I, RD.capT, dt, true);
		return RD.capT;
	},
	now() {
		return nowSec();
	},
};

const FRAMES = { head: { x: 0.5, y: 0.645, r: 0.245 }, full: { x: 0.5, y: 0.52, r: 0.265 }, thumb: { x: 0.5, y: 0.5, r: 0.415 } };

const HEX = [];
for (let i = -7; i <= 7; i++) {
	const la = (i / 7.6) * (Math.PI / 2), n = Math.max(6, Math.round(Math.cos(la) * 34));
	for (let j = 0; j < n; j++) HEX.push([la, ((j + (i & 1) * 0.5) / n) * TAU, (i + j) & 1]);
}

export const createEntity = (el, spec, opts = {}) => {
	const out = document.createElement('canvas');
	out.style.cssText = 'display:block;width:100%;height:100%';
	out.setAttribute('role', 'img');
	el.replaceChildren(out);
	const t = nowSec(), act = opts.activity || 'idle', A = (spec.kind === 'glass' ? GACT : ACT)[act] || ACT.idle;
	const prng = spec.seed != null ? makePrng(spec.seed) : null;
	const r0 = () => (prng ? prng() : Math.random());
	const I = {
		el, out, ctx: out.getContext('2d'), spec: { ...spec }, prng, onDraw: opts.onDraw || null, frame: FRAMES[opts.framing] || FRAMES.full, act, actT: t,
		mood: opts.mood || 'neutral',
		moodW: { happy: opts.mood === 'happy' ? 1 : 0, surprised: opts.mood === 'surprised' ? 1 : 0, confused: opts.mood === 'confused' ? 1 : 0 },
		gazeOverride: Array.isArray(opts.gaze) ? [...opts.gaze] : null,
		rm: opts.reducedMotion ?? reducedMQ.matches, visible: true, dirty: true, lastStep: -1, fpsPhase: ((RD.nextId++ % 6) / 6), skinBuf: null, skinScratch: {}, dpr: 1, pat: {},
		stagePad: { top: 0, right: 0, bottom: 0, left: 0 },
		stage: null,
		v: { ...Object.fromEntries(VK.map((k) => [k, val(A, k)])), open: A.eye[0], gx: A.eye[1], gy: A.eye[2] },
		ph: r0() * TAU, ph2: r0() * TAU, br: 0, fl: 0, shk: 0, blink: 1, blinkT: -9, blinkNext: t + 1 + r0() * 3,
		hopT: -9, surT: -9, hapT: -9, conT: -9, nudgeNext: 0, hopY: 0, rips: [], burst: 0,

		fw: Object.fromEntries(FXK.map((k) => [k, k === baseOf(act) ? 1 : 0])), fxT: Object.fromEntries(FXK.map((k) => [k, t])), fxU: Object.fromEntries(FXK.map((k) => [k, 0])), cyc: {}, gs: [], gc: null,

		q: [0, 0], qVel: [0, 0], zm: val(A, 'near'), gz: { q0: [0, 0], q1: [0, 0], t0: t, dur: 0.3, until: t + 0.3 + r0() * 0.7, nz: 0, n: 0, line: 0, side: 1 },

		H: 210, hv: 0, tw: r0() * TAU, twv: 0,

		sp: [], hex: HEX,
		fib: Array.from({ length: 240 }, () => [rnd(0, TAU), rnd(0.06, 0.34), Math.random(), Math.random() < 0.13 ? 1 : 0, rnd(0, TAU), rnd(1, 4.5)]),
		rb: [[190, 1.08, 0.95, rnd(0, TAU), 1.1, 2.3, 0], [270, 1.16, 1.1, rnd(0, TAU), 0.85, 2, 2], [320, 1.0, 0.7, rnd(0, TAU), 1.25, 1.6, 4],
			[45, 1.22, 1.0, rnd(0, TAU), 0.7, 1.4, 1], [205, 0.95, 0.5, rnd(0, TAU), -0.9, 1.8, 3], [300, 1.12, 0.3, rnd(0, TAU), 1.0, 2.4, 5],
			[170, 1.04, 0.6, rnd(0, TAU), 1.3, 2.1, 0.5], [30, 0.9, 0.85, rnd(0, TAU), 0.95, 2.6, 2.5]],
	};
	out.setAttribute('aria-label', spec.name || spec.kind);
	const io = new IntersectionObserver((es) => es.forEach((e) => (I.visible = e.isIntersecting)));
	io.observe(el);
	const onRM = (e) => { if (opts.reducedMotion === undefined) { I.rm = e.matches; if (I.rm) { I.rips = []; I.gs = []; } I.dirty = true; } };
	reducedMQ.addEventListener?.('change', onRM);
	RD.insts.add(I);
	if (!RD.raf && !RD.capture) RD.raf = requestAnimationFrame(tick);
	return {
		get settings() { return I.spec; },
		get state() { return { activity: I.act, mood: I.mood, gaze: I.gazeOverride }; },

		set({ activity, again, mood, gaze, snap, clearOneShots, framing } = {}) {
			const now = nowSec();
			if (framing && typeof framing === 'object') {
				I.spec = { ...I.spec, framing: { ...(I.spec.framing || {}), ...framing } };
				I.dirty = true;
			}
			if (clearOneShots) {
				I.conT = -9;
				I.hapT = -9;
				I.surT = -9;
				I.hopT = -9;
				I.dirty = true;
			}
			if (mood !== undefined) {
				I.mood = mood || 'neutral';
				I.dirty = true;
			}
			if (gaze !== undefined) {
				I.gazeOverride = Array.isArray(gaze) ? [clamp(gaze[0], -1, 1), clamp(gaze[1], -1, 1)] : null;
				I.gz.until = 0;
				I.dirty = true;
			}
			if (activity && ACT[activity]) {
				if (activity === I.act) {
					const b = baseOf(activity);
					if (again && b in I.fxT) { I.fxT[b] = now; if (I.fxU) I.fxU[b] = 0; I.cyc[b] = -1; I.dirty = true; }
				} else {
					I.act = activity; I.actT = now; I.dirty = true; I.nudgeNext = 0; I.gz.until = 0; I.gz.nz = 0; I.gz.n = 0;
					const b = baseOf(activity);
					if (b in I.fxT) { I.fxT[b] = now; if (I.fxU) I.fxU[b] = 0; I.cyc[b] = -1; }
					if ((activity === 'error' || activity === 'done') && !I.rm && !snap) { I.fl = 1; I.rips.push([now, 1.2]); }
				}
			}
			if (snap) {
				const A2 = actOf(I);
				for (const k of VK) I.v[k] = val(A2, k);
				I.v.open = A2.eye[0];
				I.v.gx = Array.isArray(I.gazeOverride) ? I.gazeOverride[0] : A2.eye[1];
				I.v.gy = Array.isArray(I.gazeOverride) ? I.gazeOverride[1] : A2.eye[2];
				for (const mk of ['happy', 'surprised', 'confused']) I.moodW[mk] = I.mood === mk ? 1 : 0;
				for (const fk of FXK) I.fw[fk] = fk === baseOf(I.act) ? 1 : 0;
				if (Array.isArray(I.gazeOverride)) { I.q = [...I.gazeOverride]; I.qVel = [0, 0]; }
				I.ls = null;
				I.bs = null;
				I.lastStep = -1;
				I.dirty = true;
			}
		},
		pulse(kind) {
			if (I.rm) return;
			const k = kind === 'sentence' ? 1 : kind === 'word' ? 0.55 : 0.25;
			I.fl = Math.max(I.fl, k);
			const now = nowSec();
			if (kind !== 'key') I.rips.push([now, k]);

			if (I.spec.kind === 'glass') {
				gsparks(I, now, kind === 'sentence' ? 14 : kind === 'word' ? 6 : 3, kind === 'key' ? 0.3 : 0.5, kind === 'key' ? 0.45 : 0.75);
				if (kind === 'sentence') I.rips.push([now + 0.15, 0.8]);
			}
		},

		play(kind, version) {
			const now = nowSec();
			if (version) I.spec = { ...I.spec, fx: { ...(I.spec.fx || {}), [kind]: version } };
			if (kind === 'blink') I.blinkNext = 0;
			if (kind === 'happy') I.hapT = now;
			if (kind === 'confused') { I.conT = now; I.gz.until = 0; }
			if (I.rm) {

				if (kind in ONCE) {
					if (kind === 'hop') I.hopT = now;
					if (kind === 'surprise') I.surT = now;
					I.dirty = true; setTimeout(() => (I.dirty = true), ONCE[kind] * 1000 + 60);
				}
				return;
			}
			if (kind === 'hop') I.hopT = now;
			if (kind === 'surprise' && I.spec.kind === 'glass') {

				const f = fxOf(I, 'surprise');
				I.surT = now; I.gz.until = 0;
				if (f === 'jump') I.rips.push([now + 0.02, 0.9]);
				if (f === 'pop') { I.rips.push([now + 0.15, 1.2], [now + 0.3, 0.8]); gsparks(I, now + 0.15, 14, 0.62, 0.75); }
				if (f === 'double') I.rips.push([now + 0.38, 0.9]);
			} else if (kind === 'surprise') { I.surT = now; I.fl = 1; I.rips.push([now, 1]); I.gz.until = 0; if (I.spec.kind === 'halo') I.burst = 20; }
			if (kind === 'happy' && I.spec.kind === 'glass') {

				if (fxOf(I, 'happy') === 'squeeze') I.rips.push([now + SQ_POP, 0.9]);
			} else if (kind === 'happy') {
				I.fl = Math.max(I.fl, 0.6); I.rips.push([now + 0.05, 0.7]);

				if (I.spec.kind === 'halo') I.burst = 16;
			}
		},
		update(next) { I.spec = { ...I.spec, ...next }; I.pat = {}; I.lastStep = -1; I.dirty = true; I.cyc = {}; out.setAttribute('aria-label', I.spec.name || I.spec.kind); },
		setStagePad(pad) {
			const p = {
				top: Math.max(0, Math.round(pad?.top || 0)),
				right: Math.max(0, Math.round(pad?.right || 0)),
				bottom: Math.max(0, Math.round(pad?.bottom || 0)),
				left: Math.max(0, Math.round(pad?.left || 0)),
			};
			if (
				I.stagePad.top === p.top &&
				I.stagePad.right === p.right &&
				I.stagePad.bottom === p.bottom &&
				I.stagePad.left === p.left
			) return;
			I.stagePad = p;
			if (p.top > 0 || p.right > 0 || p.bottom > 0 || p.left > 0) {
				out.style.cssText = `display:block;position:absolute;left:${-p.left}px;top:${-p.top}px;width:calc(100% + ${p.left + p.right}px);height:calc(100% + ${p.top + p.bottom}px);pointer-events:none;`;
			} else {
				out.style.cssText = 'display:block;width:100%;height:100%';
			}
			I.dirty = true;
			I.lastStep = -1;
		},
		setReducedMotion(v) { I.rm = !!v; if (I.rm) { I.rips = []; I.gs = []; } I.dirty = true; },

		anchor() {
			const H = (out.height || 1) * (I.ss || 1), f = I.frame;
			return { x: f.x, y: f.y + I.hopY / H, r: f.r, rx: f.r };
		},
		destroy() {
			io.disconnect();
			reducedMQ.removeEventListener?.('change', onRM);
			RD.insts.delete(I);
			if (I.skinBuf) { I.skinBuf.width = 0; I.skinBuf.height = 0; I.skinBuf = null; }
			if (I.ssBuf) { I.ssBuf.width = 0; I.ssBuf.height = 0; I.ssBuf = null; }
			if (I.ghostBuf) { I.ghostBuf.width = 0; I.ghostBuf.height = 0; I.ghostBuf = null; }
			disposeSkinScratch(I.skinScratch);
			out.remove();
		},
	};
};
