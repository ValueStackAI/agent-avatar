import { onboardAvatarImage } from '../packages/web/src/onboard.js';

const storageKey = 'agent_avatar_studio_uploads_v1';
const bodyRoles = {
	head: 'Head',
	face: 'Face',
	visor: 'Visor',
	hair: 'Hair',
	torso: 'Torso',
	arm_left: 'Left arm',
	arm_right: 'Right arm',
	hand_left: 'Left hand',
	hand_right: 'Right hand',
	hands_typing: 'Typing hands',
	leg_left: 'Left leg',
	leg_right: 'Right leg',
	foot_left: 'Left foot',
	foot_right: 'Right foot',
};
const propRoles = {
	monitor_screen: 'Screen',
	floating_prop: 'Floating prop',
	coffee_steam: 'Steam',
	desk_lamp: 'Lamp',
	plant: 'Plant',
	held_prop: 'Held prop',
	desk_surface: 'Desk',
	chair: 'Chair',
	desk_prop: 'Desk prop',
};
const staticProps = new Set(['desk_surface', 'chair', 'held_prop', 'desk_prop']);
const pivotRoles = new Set(['head', 'face', 'arm_left', 'arm_right', 'hand_left', 'hand_right']);
const regions = (item) => [...item.parts, ...item.artifacts];
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const percent = (v) => Number((v * 100).toFixed(2));
const allEnabled = (item) => Object.fromEntries(regions(item).map(({ id }) => [id, true]));

const syncRig = (item) => {
	const rig = item.imageRig;
	rig.parts = item.parts;
	rig.artifacts = item.artifacts;
	const screen = item.parts.find((p) => p.role === 'visor')?.bbox;
	item.hasVisorScreen = Boolean(screen);
	if (screen) {
		const { x, y, w, h } = screen;
		rig.visor = { cx: x + w / 2, cy: y + h / 2, rx: w * 0.44, ry: h * 0.44, shape: 'circle' };
	} else {
		delete rig.visor;
		item.faceMode = 'original';
	}
	const floating = item.artifacts.find(
		(a) => a.role === 'floating_prop' && item.enabledParts[a.id] !== false,
	);
	if (floating) rig.holo = floating.bbox;
	else delete rig.holo;
};

export const loadUploads = () => {
	localStorage.removeItem('agent_avatar_gemini_key');
	const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
	return saved.map((item) => {
		item.thumbUrl ??= item.imageUrl;
		item.sourceUrl ??= item.imageUrl;
		item.enabledParts ??= {};
		item.imageRig ??= {};
		item.parts ??= item.imageRig.parts || [];
		item.artifacts ??= item.imageRig.artifacts || [];
		item.imageRig.parts = item.parts;
		item.imageRig.artifacts = item.artifacts;
		return item;
	});
};

const compactRegion = ({ id, label, role, bbox, pivot, animation }) => ({
	id,
	label,
	role,
	bbox,
	pivot,
	animation,
});

export const persistUploads = (items) => {
	const saved = items
		.filter((item) => item.kind === 'image')
		.map((item) => ({
			id: item.id,
			name: item.name,
			kind: item.kind,
			imageUrl: item.imageUrl,
			archetype: item.archetype,
			summary: item.summary,
			planSource: item.planSource,
			behaviorPlan: item.behaviorPlan,
			hasVisorScreen: item.hasVisorScreen,
			enabledParts: item.enabledParts,
			faceMode: item.faceMode,
			framing: item.framing,
			skin: item.skin,
			eyes: item.eyes,
			parts: item.parts.map(compactRegion),
			artifacts: item.artifacts.map(compactRegion),
			imageRig: { ...item.imageRig, parts: undefined, artifacts: undefined },
		}));
	localStorage.setItem(storageKey, JSON.stringify(saved));
};

const readImage = async (file) => {
	if (!file || !/^image\/(png|jpeg|webp|avif|gif)$/i.test(file.type)) {
		throw new Error('Choose a PNG, JPG, WebP, AVIF or GIF image.');
	}
	if (file.size > 20 * 1024 * 1024) throw new Error('Choose an image under 20 MB.');
	const src = URL.createObjectURL(file);
	try {
		const original = new Image();
		original.src = src;
		await original.decode().catch(() => {
			throw new Error('Cannot read this image. Try a different file.');
		});
		const { naturalWidth: width, naturalHeight: height } = original;
		if (!width || !height || width * height > 48_000_000)
			throw new Error('Use an image up to 48 megapixels.');
		const scale = Math.min(1, 1024 / Math.max(width, height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(width * scale));
		canvas.height = Math.max(1, Math.round(height * scale));
		const ctx = canvas.getContext('2d');
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(original, 0, 0, canvas.width, canvas.height);
		const image = new Image();
		image.src = canvas.toDataURL('image/webp', 0.9);
		await image.decode();
		return image;
	} finally {
		URL.revokeObjectURL(src);
	}
};

const analyze = async (image, apiKey, onProgress) => {
	try {
		const plan = await onboardAvatarImage(image, {
			apiKey,
			onStage: ({ label }) => onProgress?.(label),
		});
		if (!plan.parts.length) throw new Error();
		return {
			planSource: plan.source,
			summary: plan.source === 'local-heuristic' ? 'Parts estimated from the image outline.' : plan.summary,
			archetype: plan.archetype,
			behaviorPlan: plan.behaviorPlan,
			hasVisorScreen: plan.hasVisorScreen,
			imageRig: plan.imageRig,
			parts: plan.parts,
			artifacts: plan.artifacts,
			enabledParts: allEnabled(plan),
		};
	} catch {
		throw new Error(
			apiKey
				? 'Gemini could not map the image. Check your key and try again.'
				: 'Could not map this image. Try another image.',
		);
	}
};

export const importImage = async (file, { onProgress, apiKey } = {}) => {
	onProgress?.('Reading image…');
	const image = await readImage(file);
	return {
		id: 'upload-' + crypto.randomUUID(),
		name:
			file.name
				.replace(/\.[^.]+$/, '')
				.trim()
				.slice(0, 45) || 'New avatar',
		kind: 'image',
		imageUrl: image.src,
		sourceUrl: image.src,
		thumbUrl: image.src,
		framing: { shape: 'circle', fit: 'contain', autoTrim: true, zoom: 1, offsetX: 0, offsetY: 0 },
		faceMode: 'original',
		...(await analyze(image, apiKey?.trim(), onProgress)),
	};
};

const parseMap = (value, item) => {
	const plan = JSON.parse(value);
	if (!Array.isArray(plan?.parts) || !plan.parts.length || !Array.isArray(plan.artifacts ?? []))
		throw new Error();
	const ids = new Set();
	const unit = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
	const readRegions = (arr, roles) =>
		arr.map((entry, index) => {
			const { role, bbox, pivot } = entry;
			if (typeof role !== 'string' || !Object.hasOwn(roles, role)) throw new Error();
			const id = String(entry.id || role + '-' + index);
			if (ids.has(id) || Object.hasOwn(Object.prototype, id) || id === 'prototype') throw new Error();
			ids.add(id);
			const { x, y, w, h } = bbox;
			if (![x, y, w, h].every(unit) || !w || !h || x + w > 1.0001 || y + h > 1.0001) throw new Error();
			if (pivot && (!unit(pivot.x) || !unit(pivot.y))) throw new Error();
			return {
				id,
				role,
				label: String(entry.label || roles[role]),
				bbox: { x, y, w, h },
				animation: String(entry.animation || ''),
				pivot: pivotRoles.has(role) ? { x: pivot?.x ?? x + w / 2, y: pivot?.y ?? y + h / 2 } : undefined,
			};
		});
	const parts = readRegions(plan.parts, bodyRoles);
	const artifacts = readRegions(plan.artifacts || [], propRoles);
	const { groundY = item.imageRig.groundY ?? 0.92, accent = item.imageRig.accent || '#22d3ee' } = plan;
	if (!unit(groundY) || !/^#[0-9a-f]{6}$/i.test(accent)) throw new Error();
	const archetype = String(plan.archetype || item.archetype);
	return {
		parts,
		artifacts,
		archetype,
		planSource: 'manual',
		summary: String(plan.summary || 'Imported part map.'),
		imageRig: { groundY, accent, archetype },
		enabledParts: allEnabled({ parts, artifacts }),
	};
};

const markup = `
	<div class="map-title">
		<h3>Character parts</h3>
		<span data-source></span>
	</div>
	<div class="map-grid">
		<div class="map-stage">
			<div class="map-canvas">
				<img draggable="false" alt="">
				<div class="map-box" data-drag="move"><span data-drag="resize"></span></div>
				<div class="map-joint" data-drag="pivot"></div>
			</div>
		</div>
		<div class="map-options">
			<div class="map-row">
				<select aria-label="Selected part" data-part></select>
				<label class="map-toggle"><input type="checkbox" data-active> Enabled</label>
			</div>
			<p data-hint></p>
			<div class="map-numbers"></div>
			<div class="map-row">
				<button type="button" data-reset>Reset position</button>
				<button type="button" data-remove>Remove part</button>
			</div>
			<div class="map-row map-add">
				<select aria-label="New part" data-new></select>
				<button type="button" data-add>Add part</button>
			</div>
		</div>
	</div>
	<details>
		<summary>Replace the part map</summary>
		<p>Replacing the map clears part edits. Use the current map as a template or paste a new one.</p>
		<textarea rows="5" aria-label="Part map JSON" placeholder="Paste JSON here" spellcheck="false"></textarea>
		<div class="map-row">
			<button type="button" data-copy>Load current map</button>
			<button type="button" data-apply>Apply JSON</button>
		</div>
		<p>Or send this image to Gemini for a new map. Your key is used once. Google may charge for the request.</p>
		<div class="map-row">
			<input type="password" autocomplete="off" aria-label="Gemini API key" placeholder="Gemini API key" spellcheck="false">
			<button type="button" data-analyze>Send to Gemini</button>
		</div>
		<p role="status"></p>
	</details>
`;

const addOptions = (select, label, options) => {
	if (!options.length) return;
	const group = document.createElement('optgroup');
	group.label = label;
	for (const { id, label } of options) group.append(new Option(label, id));
	select.append(group);
};

const snapshot = ({ bbox, pivot }) => ({ bbox: { ...bbox }, pivot: pivot && { ...pivot } });

const position = (box, { x, y, w, h }) => {
	box.style.left = percent(x) + '%';
	box.style.top = percent(y) + '%';
	if (w && h) {
		box.style.width = percent(w) + '%';
		box.style.height = percent(h) + '%';
	}
};

export const mountInspector = (container, item, onChange) => {
	const root = document.createElement('section');
	root.className = 'avatar-map';
	root.innerHTML = markup;
	container.replaceChildren(root);
	const find = (selector) => root.querySelector(selector);
	const canvas = find('.map-canvas');
	const image = find('img');
	image.onload = () => canvas.style.setProperty('--source-ratio', image.naturalWidth / image.naturalHeight);
	image.src = item.imageUrl;
	image.alt = item.name + ' source image';
	const box = find('.map-box');
	const joint = find('.map-joint');
	const active = find('[data-active]');
	const select = find('[data-part]');
	const addSelect = find('[data-new]');
	const status = find('[role="status"]');
	const inputs = new Map();
	let selected;
	let drag;
	const originals = new Map();
	const remember = () => {
		originals.clear();
		for (const region of regions(item)) originals.set(region.id, snapshot(region));
	};
	remember();

	const update = () => {
		syncRig(item);
		onChange();
	};
	const paint = () => {
		if (!selected) return;
		position(box, selected.bbox);
		if (selected.pivot) position(joint, selected.pivot);
		for (const [name, field] of inputs) {
			const [key, axis] = name.split('.');
			field.value = percent(selected[key][axis]);
		}
	};
	const setGeometry = (original, changes) => {
		const { bbox, pivot } = original;
		const w = clamp(changes.w ?? bbox.w, 0.01, changes.x === undefined ? 1 - bbox.x : 1);
		const h = clamp(changes.h ?? bbox.h, 0.01, changes.y === undefined ? 1 - bbox.y : 1);
		const x = clamp(changes.x ?? bbox.x, 0, 1 - w);
		const y = clamp(changes.y ?? bbox.y, 0, 1 - h);
		selected.bbox = { x, y, w, h };
		if (pivot) {
			selected.pivot = {
				x: clamp(changes.px ?? x + ((pivot.x - bbox.x) * w) / bbox.w),
				y: clamp(changes.py ?? y + ((pivot.y - bbox.y) * h) / bbox.h),
			};
		}
		paint();
	};
	const field = (label, name, axis) => {
		const wrapper = document.createElement('label');
		wrapper.textContent = label + ' %';
		const input = document.createElement('input');
		input.type = 'number';
		input.min = axis === 'w' || axis === 'h' ? '1' : '0';
		input.max = '100';
		input.step = 'any';
		input.onchange = () => {
			if (!Number.isFinite(input.valueAsNumber)) return paint();
			const key = name === 'pivot' ? 'p' + axis : axis;
			setGeometry(snapshot(selected), { [key]: input.valueAsNumber / 100 });
			update();
		};
		inputs.set(name + '.' + axis, input);
		wrapper.append(input);
		find('.map-numbers').append(wrapper);
	};
	const choose = (region) => {
		selected = region;
		box.hidden = !region;
		const hasPivot = pivotRoles.has(region?.role) && Boolean(region.pivot);
		joint.hidden = !hasPivot;
		active.disabled = !region || staticProps.has(region.role);
		active.checked = Boolean(region) && item.enabledParts[region.id] !== false;
		find('[data-reset]').disabled = !region;
		find('[data-remove]').disabled = !region || (item.parts.length === 1 && item.parts.includes(region));
		find('.map-numbers').replaceChildren();
		inputs.clear();
		if (!region) {
			find('[data-hint]').textContent = 'Add a part to start mapping the image.';
			return;
		}
		select.value = region.id;
		find('[data-hint]').textContent =
			'Drag the box to move it. Drag its corner to resize it.' +
			(hasPivot ? ' Move the dot to set the pivot.' : '') +
			(staticProps.has(region.role) ? ' This prop stays fixed in the image.' : '');
		field('Left', 'bbox', 'x');
		field('Top', 'bbox', 'y');
		field('Width', 'bbox', 'w');
		field('Height', 'bbox', 'h');
		if (hasPivot) {
			field('Pivot X', 'pivot', 'x');
			field('Pivot Y', 'pivot', 'y');
		}
		paint();
	};
	const refresh = (region = item.parts[0] || item.artifacts[0]) => {
		find('[data-source]').textContent =
			item.planSource === 'gemini-vision'
				? 'Gemini map'
				: item.planSource === 'local-heuristic'
					? 'Estimated from outline'
					: 'Custom map';
		select.replaceChildren();
		addOptions(select, 'Body', item.parts);
		addOptions(select, 'Props', item.artifacts);
		addSelect.replaceChildren();
		const available = (roles) =>
			Object.entries(roles)
				.filter(([id]) => !staticProps.has(id) && !item.parts.some((p) => p.role === id))
				.filter(
					([id]) => !['plant', 'floating_prop'].includes(id) || !item.artifacts.some((a) => a.role === id),
				)
				.map(([id, label]) => ({ id, label }));
		addOptions(addSelect, 'Body', available(bodyRoles));
		addOptions(addSelect, 'Props', available(propRoles));
		choose(region);
	};
	select.onchange = () => choose(regions(item).find((r) => r.id === select.value));
	active.onchange = () => {
		item.enabledParts = { ...item.enabledParts, [selected.id]: active.checked };
		update();
	};
	find('[data-reset]').onclick = () => {
		Object.assign(selected, snapshot(originals.get(selected.id)));
		paint();
		update();
	};
	find('[data-remove]').onclick = () => {
		item.parts = item.parts.filter((r) => r !== selected);
		item.artifacts = item.artifacts.filter((r) => r !== selected);
		delete item.enabledParts[selected.id];
		originals.delete(selected.id);
		refresh();
		update();
	};
	find('[data-add]').onclick = () => {
		const role = addSelect.value;
		const isPart = Object.hasOwn(bodyRoles, role);
		const region = {
			id: role + '-' + crypto.randomUUID(),
			role,
			label: addSelect.selectedOptions[0].textContent,
			bbox: { x: 0.375, y: 0.375, w: 0.25, h: 0.25 },
			pivot: pivotRoles.has(role) ? { x: 0.5, y: 0.5 } : undefined,
		};
		(isPart ? item.parts : item.artifacts).push(region);
		originals.set(region.id, snapshot(region));
		item.enabledParts[region.id] = true;
		refresh(region);
		update();
	};
	canvas.onpointerdown = (event) => {
		if (!event.target.dataset.drag || event.button !== 0 || drag) return;
		event.preventDefault();
		canvas.setPointerCapture(event.pointerId);
		drag = {
			mode: event.target.dataset.drag,
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			bounds: canvas.getBoundingClientRect(),
			original: snapshot(selected),
		};
	};
	canvas.onpointermove = (event) => {
		if (drag?.id !== event.pointerId) return;
		const dx = (event.clientX - drag.x) / drag.bounds.width;
		const dy = (event.clientY - drag.y) / drag.bounds.height;
		const { bbox, pivot } = drag.original;
		if (drag.mode === 'resize') setGeometry(drag.original, { w: bbox.w + dx, h: bbox.h + dy });
		else if (drag.mode === 'pivot') setGeometry(drag.original, { px: pivot.x + dx, py: pivot.y + dy });
		else setGeometry(drag.original, { x: bbox.x + dx, y: bbox.y + dy });
	};
	canvas.onpointerup = (event) => {
		if (drag?.id !== event.pointerId) return;
		drag = null;
		update();
	};
	canvas.onlostpointercapture = (event) => {
		if (drag?.id !== event.pointerId) return;
		Object.assign(selected, drag.original);
		drag = null;
		paint();
	};

	const json = find('textarea');
	const key = find('input[type="password"]');
	const replace = (plan) => {
		Object.assign(item, plan);
		remember();
		refresh();
		json.value = '';
		status.textContent = 'Map replaced.';
		update();
	};
	find('[data-copy]').onclick = () => {
		const {
			parts,
			artifacts,
			summary,
			archetype,
			imageRig: { accent, groundY },
		} = item;
		json.value = JSON.stringify(
			{
				archetype,
				summary,
				accent,
				groundY,
				parts: parts.map(compactRegion),
				artifacts: artifacts.map(compactRegion),
			},
			null,
			2,
		);
		json.select();
		status.textContent = 'Edit the map here or copy it to use elsewhere.';
	};
	find('[data-apply]').onclick = () => {
		let plan;
		try {
			plan = parseMap(json.value, item);
		} catch {
			status.textContent =
				'Check the JSON, part names and coordinates. Use values from 0 to 1 within the image.';
			return;
		}
		replace(plan);
	};
	find('[data-analyze]').onclick = async () => {
		const apiKey = key.value.trim();
		if (!apiKey) {
			status.textContent = 'Enter your Gemini key first.';
			key.focus();
			return;
		}
		key.value = '';
		const controls = root.querySelectorAll('input:not(:disabled), select, button:not(:disabled), textarea');
		controls.forEach((control) => {
			control.disabled = true;
		});
		canvas.inert = true;
		let plan;
		try {
			plan = await analyze(image, apiKey, (label) => {
				status.textContent = label;
			});
		} catch (error) {
			status.textContent = error.message;
		} finally {
			controls.forEach((control) => {
				control.disabled = false;
			});
			canvas.inert = false;
		}
		if (plan && root.isConnected) replace(plan);
	};
	refresh();
};
