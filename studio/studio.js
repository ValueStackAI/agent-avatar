import { AVATAR_CATALOG, AVATAR_STYLES, createAgUiBridge } from '../packages/web/src/protocol.js';
import { createStudioPlayer, studioDuration, studioPose } from '../packages/web/src/studio-player.js';
import { fitMotion } from '../packages/web/src/fit-motion.js';
import { loadUploads, persistUploads, importImage, mountInspector } from './imports.js';
import { DEMO_SCENARIOS } from './scenarios.js';

const $ = (id) => document.getElementById(id);
const hero = $('hero');
const sizes = [...$('sizes').children];
const motionNames = {
	thinking: 'Thinking',
	searching: 'Searching',
	tools: 'Tools',
	reading: 'Reading',
	done: 'Done',
	idle: 'Idle',
	waiting: 'Waiting',
	nudge: 'Nudge',
	dormant: 'Sleep',
	happy: 'Happy',
	surprised: 'Surprised',
	confused: 'Confused',
	error: 'Error',
};
const toolNames = { cards: 'Cards', steps: 'Steps', window: 'Window', tray: 'Tray', wrench: 'Wrench' };
const radii = { circle: '50%', rounded: '23%', square: '0' };
const defaults = () => ({
	iris: 'spectrum',
	eyes: 'pill',
	faceMode: 'original',
	skin: 'live',
	framing: { shape: 'circle', zoom: 1, offsetX: 0, offsetY: 0, autoTrim: true, fit: 'contain' },
});
const names = Object.fromEntries(AVATAR_CATALOG.map((a) => [a.id, a.name]));
names.glass = 'Glass eye';
const core = ['gen', 'glass', 'halo', 'liquid', 'face', 'core', 'mesh', 'pod', 'ghost'].map((kind) => ({
	id: kind,
	name: names[kind] || 'Gen',
	kind,
	...defaults(),
}));
const genImages = {
	source: new URL('./assets/gen/source.webp', document.baseURI).href,
	body: new URL('./assets/gen/body.webp', document.baseURI).href,
};
const notice = (message) => {
	$('notice').hidden = !message;
	$('notice').textContent = message;
};
let uploads = [];
const prefKey = 'avatar-studio-settings';
try {
	uploads = loadUploads().map((item) => ({
		...defaults(),
		...item,
		framing: { ...defaults().framing, ...item.framing },
	}));
	const prefs = JSON.parse(localStorage.getItem(prefKey) || '{}');
	for (const item of core) Object.assign(item, prefs[item.id]);
	document.documentElement.classList.toggle('dark', !!prefs.dark);
} catch {
	notice('Browser storage is unavailable. Export your work before leaving.');
}
let current,
	player,
	project,
	version = 0,
	activity = 'thinking',
	tool = 'wrench',
	time = 0,
	frame,
	lastTime,
	drag,
	stream,
	bridge,
	eventTimer;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !reduced.matches;
const dark = () => document.documentElement.classList.contains('dark');
const privateImage = () => current.kind === 'image';
const save = () => {
	try {
		if (privateImage()) persistUploads(uploads);
		const prefs = { dark: dark() };
		for (const { id, iris, eyes, faceMode, skin, framing } of core)
			prefs[id] = { iris, eyes, faceMode, skin, framing };
		localStorage.setItem(prefKey, JSON.stringify(prefs));
	} catch {
		notice('Could not save changes in this browser. Export your project before leaving.');
	}
};
const describe = (item) => {
	const { name, kind, iris, eyes, skin, faceMode, framing } = item;
	const data = { name, kind, iris, eyes, skin, faceMode, framing, activity, tool, dark: dark() };
	if (kind === 'gen') data.images = genImages;
	if (kind === 'image') {
		data.imageUrl = item.imageUrl;
		data.imageRig = { ...item.imageRig, enabledParts: item.enabledParts };
	}
	return data;
};
const fill = (id, entries, click) => {
	$(id).replaceChildren(
		...Object.entries(entries).map(([value, label]) => {
			const button = document.createElement('button');
			button.textContent = label;
			button.value = value;
			button.onclick = () => click(value);
			return button;
		}),
	);
};
const mark = (id, value) => {
	for (const child of $(id).children) child.setAttribute('aria-pressed', String(child.value === value));
};
const library = (id, items) => {
	fill(id, Object.fromEntries(items.map((item) => [item.id, item.name])), (key) =>
		select(items.find((item) => item.id === key)),
	);
	for (const [i, button] of Array.from($(id).children).entries()) {
		const item = items[i];
		const label = document.createElement('span');
		label.textContent = item.name;
		const picture = document.createElement(item.kind === 'image' ? 'img' : 'canvas');
		picture.setAttribute('aria-hidden', 'true');
		button.replaceChildren(picture, label);
		if (item.kind === 'image') picture.src = item.imageUrl;
		else {
			picture.width = picture.height = 152;
			createStudioPlayer(picture, { ...describe(item), ...defaults() })
				.then((p) => {
					p.render(0.5, 'idle');
					p.destroy();
				})
				.catch(() => notice('A collection preview failed to load.'));
		}
	}
};
let chatBox;
const measure = () => {
	const thread = $('thread');
	const clip = thread.getBoundingClientRect();
	const allow = $('space').checked && $('amount').value !== 'tight';
	chatBox = fitMotion({
		slot: $('slot').getBoundingClientRect(),
		clip,
		avoid: [$('copy').getBoundingClientRect()],
		allowOverflow: allow,
		side: $('mirror').checked ? -1 : 1,
	});
	const overlay = $('chatAvatar');
	overlay.hidden = !chatBox;
	if (!chatBox) return;
	const { x, y, size, circle } = chatBox;
	Object.assign(overlay.style, {
		left: x - clip.left + 'px',
		top: y - clip.top + 'px',
		width: size + 'px',
		height: size + 'px',
		borderRadius: circle ? radii[current.framing.shape] : '0',
	});
};
const reply =
	'I am comparing the figures in the report with the original records. I will flag any differences before sending the summary.';
const chatText = () => {
	const mode = $('amount').value;
	const words =
		mode === 'grow'
			? reply
					.split(' ')
					.slice(0, 1 + Math.floor((time / studioDuration(activity)) * 25))
					.join(' ')
			: mode === 'long'
				? reply
				: mode === 'short'
					? 'I will check the figures.'
					: 'On it.';
	if ($('words').textContent !== words) $('words').textContent = words;
};
const chat = () => {
	$('thread').classList.toggle('tight', $('amount').value === 'tight');
	$('thread').classList.toggle('flip', $('mirror').checked);
	$('space').disabled = $('amount').value === 'tight';
	$('speaker').textContent = current.name;
	for (const el of [...sizes, $('slot')]) el.style.borderRadius = radii[current.framing.shape];
	chatText();
	measure();
};
const copyTo = (canvas, flip = false) => {
	const ctx = canvas.getContext('2d');
	const n = canvas.width;
	const inset =
		privateImage() && current.framing.shape === 'circle' && (canvas !== $('chatAvatar') || chatBox?.circle)
			? n * 0.075
			: 0;
	ctx.clearRect(0, 0, n, n);
	ctx.save();
	if (flip) {
		ctx.translate(n, 0);
		ctx.scale(-1, 1);
	}
	ctx.drawImage(hero, inset, inset, n - 2 * inset, n - 2 * inset);
	ctx.restore();
};
const composite = () => {
	if (!player) return;
	for (const tile of sizes) copyTo(tile);
	if (chatBox) {
		const leap =
			activity === 'done'
				? [0.29, 0.66]
				: activity === 'surprised'
					? [0, 0.66]
					: activity === 'nudge'
						? [0.15, 0.74]
						: null;
		const u = leap ? (time - leap[0]) / leap[1] : 0;
		const lift = chatBox.circle ? 0 : Math.max(0, 4 * u * (1 - u)) * chatBox.rise;
		$('chatAvatar').style.transform = 'translateY(' + -lift + 'px)';
		copyTo($('chatAvatar'), $('mirror').checked && current.kind === 'gen');
	}
};
const paint = (dt = 1) => {
	if (!player) return;
	player.render(time, activity, dt, tool);
	$('seek').value = time / studioDuration(activity);
	$('clock').textContent = time.toFixed(1) + ' / ' + studioDuration(activity).toFixed(1) + 's';
	if ($('amount').value === 'grow') chatText();
	composite();
};
const tick = (now) => {
	frame = undefined;
	if (!playing || !player || document.hidden) return;
	const dt = lastTime ? Math.min(0.08, (now - lastTime) / 1000) * Number($('speed').value) : 0;
	lastTime = now;
	time = (time + dt) % studioDuration(activity);
	paint(dt);
	frame = requestAnimationFrame(tick);
};
const playback = (next) => {
	playing = next;
	const text = playing ? 'Pause' : 'Play';
	$('play').title = text;
	$('play').setAttribute('aria-label', text);
	$('play').innerHTML =
		'<svg viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="' +
		(playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M6 4l13 8-13 8Z') +
		'"/></svg>';
	cancelAnimationFrame(frame);
	lastTime = 0;
	if (playing && !document.hidden && player) frame = requestAnimationFrame(tick);
};
const renderSelection = async () => {
	const token = ++version;
	$('png').disabled = true;
	if (project?.imageUrl !== current.imageUrl) {
		player?.destroy();
		player = null;
		for (const el of [hero, ...sizes, $('chatAvatar')])
			el.getContext('2d').clearRect(0, 0, el.width, el.height);
	}
	const next = describe(current);
	try {
		const ready = await createStudioPlayer(hero, next);
		if (version !== token) {
			ready.destroy();
			return;
		}
		player?.destroy();
		player = ready;
		project = next;
		paint();
		$('png').disabled = false;
		playback(playing);
	} catch (error) {
		if (version !== token) return;
		player?.destroy();
		player = null;
		for (const el of [hero, ...sizes, $('chatAvatar')])
			el.getContext('2d').clearRect(0, 0, el.width, el.height);
		notice('Could not draw this avatar. ' + error.message);
	}
};
const showMotion = () => {
	mark('actions', activity);
	mark('tools', tool);
	$('variants').hidden = activity !== 'tools' || privateImage();
	$('state').textContent = motionNames[activity];
};
const choose = (value, variant = tool) => {
	activity = value;
	tool = variant;
	time = playing ? 0 : studioPose(activity);
	showMotion();
	paint(playing ? 0 : 1);
};
const settings = () => {
	const { name, kind, faceMode, eyes, skin, framing } = current;
	$('title').textContent = name;
	$('name').value = name;
	$('private').hidden = $('imageFit').hidden = !privateImage();
	$('faceRow').hidden = kind !== 'gen' && !current.imageRig?.visor;
	const faces = kind === 'gen' ? names : { glass: 'Glass eye', liquid: 'Liquid', hud: 'HUD' };
	$('face').replaceChildren(
		...Object.entries({ original: 'Original', eyes: 'Eyes', ...faces }).map(
			([id, label]) => new Option(label, id),
		),
	);
	$('face').value = faceMode;
	$('eyesRow').hidden =
		privateImage() || kind === 'glass' || (kind === 'gen' && ['original', 'glass'].includes(faceMode));
	$('irisRow').hidden = privateImage() || !(kind === 'glass' || faceMode === 'glass');
	$('iris').value = current.iris;
	$('eyes').value = eyes;
	$('skin').value = skin;
	$('trim').checked = framing.autoTrim;
	$('fit').value = framing.fit;
	for (const id of ['zoom', 'offsetX', 'offsetY']) $(id).value = framing[id];
	$('percent').textContent = Math.round(framing.zoom * 100) + '%';
	mark('shapes', framing.shape);
	showMotion();
	chat();
};
const change = () => {
	settings();
	save();
	renderSelection();
};
const select = (item) => {
	if (!current || (current.kind === 'gen') !== (item.kind === 'gen'))
		tool = item.kind === 'gen' ? 'cards' : 'wrench';
	current = item;
	mark('core', item.id);
	mark('mine', item.id);
	$('inspector').replaceChildren();
	if (privateImage()) mountInspector($('inspector'), current, change);
	time = playing ? 0 : studioPose(activity);
	settings();
	renderSelection();
};
const stop = () => {
	clearTimeout(eventTimer);
	stream?.abort();
	bridge?.destroy();
	bridge = stream = null;
	$('event').textContent = '';
};
const startEvents = () => {
	stop();
	bridge = createAgUiBridge(
		{ setActivity: (value) => choose(value), triggerAffect: (value) => choose(value) },
		{
			onEvent: (event) => {
				$('event').textContent = event.type;
			},
			onError: (error) => {
				$('event').textContent = error.message;
			},
		},
	);
	playback(!reduced.matches);
};
for (const button of document.querySelectorAll('[data-demo]'))
	button.onclick = () => {
		startEvents();
		const queue = [...DEMO_SCENARIOS[button.dataset.demo]];
		const step = () => {
			if (!queue.length) return;
			const [delay, event] = queue.shift();
			eventTimer = setTimeout(() => {
				$('event').textContent = event.type;
				bridge.handleEvent(event);
				step();
			}, delay);
		};
		step();
	};
$('connect').onclick = () => {
	const input = $('url');
	if (!input.value || !input.reportValidity()) {
		input.focus();
		return;
	}
	startEvents();
	$('event').textContent = 'Connecting…';
	stream = bridge.connectSse(input.value, { method: 'GET' });
	const connection = stream;
	stream.done.then(() => {
		if (stream === connection && $('event').textContent === 'Connecting…')
			$('event').textContent = 'Stream ended without events.';
	});
};
$('stop').onclick = stop;
fill('actions', motionNames, (value) => {
	stop();
	choose(value);
});
fill('tools', toolNames, (value) => {
	stop();
	choose('tools', value);
});
fill('shapes', { circle: 'Circle', rounded: 'Rounded', square: 'Square' }, (value) => {
	current.framing.shape = value;
	mark('shapes', value);
	chat();
	save();
	composite();
});
$('skin').replaceChildren(...AVATAR_STYLES.map(({ id, name }) => new Option(name, id)));
for (const id of ['skin', 'face', 'eyes', 'iris'])
	$(id).onchange = () => {
		current[id === 'face' ? 'faceMode' : id] = $(id).value;
		change();
	};
$('fit').onchange = () => {
	current.framing.fit = $('fit').value;
	change();
};
$('trim').onchange = () => {
	current.framing.autoTrim = $('trim').checked;
	change();
};
$('reset').onclick = () => {
	Object.assign(current, defaults());
	change();
};
$('theme').onclick = () => {
	document.documentElement.classList.toggle('dark');
	if (project) project.dark = dark();
	paint();
	save();
};
for (const id of ['zoom', 'offsetX', 'offsetY']) {
	$(id).oninput = () => {
		current.framing[id] = Number($(id).value);
		$('percent').textContent = Math.round(current.framing.zoom * 100) + '%';
		paint();
	};
	$(id).onchange = save;
}
hero.onpointerdown = (event) => {
	if (event.button !== 0) return;
	hero.setPointerCapture(event.pointerId);
	drag = { x: event.clientX, y: event.clientY, ...current.framing };
};
hero.onpointermove = (event) => {
	const rect = hero.getBoundingClientRect();
	if (!drag) {
		if (playing)
			player?.look(
				(2 * (event.clientX - rect.left)) / rect.width - 1,
				(2 * (event.clientY - rect.top)) / rect.height - 1,
			);
		return;
	}
	const move = (key, delta) => {
		current.framing[key] = Math.min(0.5, Math.max(-0.5, drag[key] + delta / rect.width));
		$(key).value = current.framing[key];
	};
	move('offsetX', event.clientX - drag.x);
	move('offsetY', event.clientY - drag.y);
	paint();
};
hero.onlostpointercapture = () => {
	drag = null;
	save();
};
hero.onpointerleave = () => player?.look(null);
$('play').onclick = () => playback(!playing);
$('seek').oninput = () => {
	stop();
	playback(false);
	time = Number($('seek').value) * studioDuration(activity);
	paint();
};
$('replay').onclick = () => {
	stop();
	time = 0;
	paint();
	playback(true);
};
$('expand').hidden = !document.fullscreenEnabled;
$('expand').onclick = () =>
	document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen();
document.onvisibilitychange = () => playback(playing);
reduced.onchange = () => {
	if (reduced.matches) {
		playback(false);
		choose(activity);
	}
};
for (const id of ['space', 'amount', 'mirror'])
	$(id).onchange = () => {
		chat();
		composite();
	};
const observer = new ResizeObserver(() => {
	measure();
	composite();
});
for (const id of ['thread', 'copy', 'slot']) observer.observe($(id));
const upload = async (file) => {
	if (!file || $('file').disabled) return;
	$('file').disabled = true;
	try {
		const item = { ...defaults(), ...(await importImage(file, { onProgress: notice })) };
		uploads.unshift(item);
		library('mine', uploads);
		stop();
		notice('');
		select(item);
		save();
		$('mine').firstElementChild.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		$('stage').scrollIntoView({ block: 'nearest' });
	} catch (error) {
		notice(error.message);
	} finally {
		$('file').disabled = false;
	}
};
$('file').onchange = (event) => {
	const file = event.target.files[0];
	event.target.value = '';
	upload(file);
};
document.ondragover = (event) => {
	if (!event.dataTransfer.types.includes('Files')) return;
	event.preventDefault();
	document.body.classList.add('dragging');
};
document.ondragleave = (event) => {
	if (!event.relatedTarget) document.body.classList.remove('dragging');
};
document.ondrop = (event) => {
	event.preventDefault();
	document.body.classList.remove('dragging');
	upload(event.dataTransfer.files[0]);
};
$('name').onchange = () => {
	current.name = $('name').value.trim() || current.name;
	library('mine', uploads);
	mark('mine', current.id);
	settings();
	save();
};
$('remove').onclick = () => {
	if (!confirm('Remove ' + current.name + ' and its edits from this browser?')) return;
	const next = uploads.filter((item) => item !== current);
	try {
		persistUploads(next);
	} catch {
		notice('Could not remove this image from browser storage.');
		return;
	}
	uploads = next;
	library('mine', uploads);
	select(core[0]);
};
$('export').onclick = () => {
	$('privacy').textContent = privateImage()
		? 'The project contains your image and its part map. Keep the downloaded file private.'
		: 'The project includes your settings and selected motion. The PNG saves the current frame.';
	$('download').showModal();
};
$('close').onclick = () => $('download').close();
const download = (blob, suffix, name = current.name) => {
	const link = document.createElement('a');
	link.download = name + suffix;
	link.href = URL.createObjectURL(blob);
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 2000);
	$('download').close();
};
$('project').onclick = () =>
	download(new Blob([JSON.stringify(describe(current), null, 2)], { type: 'application/json' }), '.json');
$('png').onclick = () => {
	const { name } = current;
	hero.toBlob((blob) => download(blob, '.png', name));
};
library('core', core);
library('mine', uploads);
const id = new URLSearchParams(location.search).get('avatar');
select(core.find((item) => item.id === id) ?? core[location.hash === '#procedural' ? 1 : 0]);
