export const PROTOCOL_VERSION = 'agent-avatar/v1';

export const AVATAR_CATALOG = [
	{ id: 'glass', name: 'Glass ball', canEyes: false, canFill: false },
	{ id: 'liquid', name: 'Liquid', canEyes: false, canFill: false },
	{ id: 'core', name: 'Core', canEyes: false, canFill: false },
	{ id: 'pod', name: 'Pod', canEyes: true, canFill: true },
	{ id: 'mesh', name: 'Mesh', canEyes: false, canFill: false },
	{ id: 'ghost', name: 'Ghost', canEyes: false, canFill: false },
	{ id: 'halo', name: 'Blue orb', canEyes: true, canFill: false },
	{ id: 'face', name: 'Colour ring', canEyes: true, canFill: true },
];

const CUSTOM_AVATAR_META = {
	image: { id: 'image', name: 'Custom image', canEyes: false, canFill: false },
	puppet: { id: 'puppet', name: 'Custom puppet', canEyes: false, canFill: false },
};

export const AVATAR_STYLES = [
	{ id: 'live', name: 'Default' },
	{ id: 'sketch', name: 'Ink' },
	{ id: 'riso', name: 'Riso' },
	{ id: 'hologram', name: 'Holo' },
	{ id: 'pixel', name: 'Pixel' },
	{ id: 'crt', name: 'CRT' },
	{ id: 'chrome', name: 'Chrome' },
	{ id: 'thermal', name: 'Thermal' },
];

export const ACTIVITIES = [
	'idle',
	'reading',
	'thinking',
	'searching',
	'tools',
	'waiting',
	'done',
	'nudge',
	'error',
	'dormant',
];

export const AFFECTS = ['happy', 'surprised', 'confused'];

export const DEFAULT_AVATAR_BEHAVIOR = {
	nudgeAfterMs: 20000,
	dormantAfterMs: 60000,
	doneSettleMs: 3000,
	bubbleInteraction: true,
	spatialStage: true,
};

const SEARCH_TOOL_PATTERN = /(search|web|rag|retriev|query|lookup|browse|find|fetch|scrape|research)/i;
const HANDOFF_TOOL_PATTERN = /(handoff|delegate|subagent|workforce|transfer)/i;

const ACTIVITY_TO_ENGINE = {
	idle: 'idle',
	reading: 'reading',
	thinking: 'thinking',
	searching: 'searching',
	tools: 'working',
	waiting: 'waiting',
	done: 'done',
	nudge: 'nudge',
	error: 'error',
	dormant: 'sleeping',
};

const AFFECT_TO_PLAY = {
	happy: 'happy',
	surprised: 'surprise',
	confused: 'confused',
};

export const normalizeDescriptor = (input = {}) => {
	const meta =
		AVATAR_CATALOG.find((a) => a.id === input.kind) ||
		CUSTOM_AVATAR_META[input.kind] ||
		AVATAR_CATALOG[0];
	const isCustom = meta.id === 'image' || meta.id === 'puppet';
	const style = !isCustom && AVATAR_STYLES.some((s) => s.id === input.style) ? input.style : 'live';
	const opts = input.options || {};
	const beh = input.behavior || {};
	const fr = input.framing || {};
	const numOr = (v, fb) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : fb);
	const clampNum = (v, lo, hi, fb) => {
		const n = Number(v);
		return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
	};
	const eyeStyle = opts.eyes && opts.eyes !== 'none' ? opts.eyes : 'none';
	return {
		protocol: PROTOCOL_VERSION,
		renderer: 'entity-2d',
		kind: meta.id,
		style,
		options: {
			eyes: meta.canEyes ? eyeStyle : 'none',
			eyeTint: opts.eyeTint === 'color' ? 'color' : 'mono',
			faceFill: meta.canFill && opts.faceFill ? opts.faceFill : 'open',
		},
		behavior: {
			nudgeAfterMs: numOr(beh.nudgeAfterMs, DEFAULT_AVATAR_BEHAVIOR.nudgeAfterMs),
			dormantAfterMs: numOr(beh.dormantAfterMs, DEFAULT_AVATAR_BEHAVIOR.dormantAfterMs),
			doneSettleMs: numOr(beh.doneSettleMs, DEFAULT_AVATAR_BEHAVIOR.doneSettleMs),
			bubbleInteraction: beh.bubbleInteraction !== false,
			spatialStage: beh.spatialStage !== false,
		},
		framing: {
			fit: fr.fit === 'cover' || fr.fit === 'fill' ? fr.fit : 'contain',
			autoTrim: fr.autoTrim !== false,
			zoom: Number(clampNum(fr.zoom, 0.5, 2.5, 1).toFixed(3)),
			offsetX: Number(clampNum(fr.offsetX, -0.5, 0.5, 0).toFixed(3)),
			offsetY: Number(clampNum(fr.offsetY, -0.5, 0.5, 0).toFixed(3)),
		},
		imageUrl: input.imageUrl || null,
		imageRig: input.imageRig || null,
		puppet: input.puppet || null,
		fallbackImageUrl: input.fallbackImageUrl || null,
	};
};

export const toEngineSpec = (descriptor, env = {}) => {
	const desc = normalizeDescriptor(descriptor);
	const meta =
		AVATAR_CATALOG.find((a) => a.id === desc.kind) ||
		CUSTOM_AVATAR_META[desc.kind] ||
		AVATAR_CATALOG[0];
	return {
		name: meta.name,
		kind: desc.kind,
		eyes: meta.canEyes && desc.options.eyes !== 'none',
		eyeStyle: desc.options.eyes === 'none' ? 'pill' : desc.options.eyes,
		eyeTint: desc.options.eyeTint,
		faceFill: meta.canFill ? desc.options.faceFill : 'open',
		onDark: env.dark !== false,
		skin: desc.style,
		fps: env.fps ?? 0,
		manner: { weight: 0.5, idle: 'none', gaze: 'steady' },
		seed: env.seed ?? 101,
		framing: desc.framing,
		imageUrl: desc.imageUrl || desc.fallbackImageUrl || null,
		imageRig: desc.imageRig || null,
		puppet: desc.puppet || null,
	};
};

export const engineActivityOf = (activity) => ACTIVITY_TO_ENGINE[activity] || 'idle';

export const enginePlayOf = (affect) => AFFECT_TO_PLAY[affect] || null;

export const classifyToolName = (toolName = '', hintedCategory = null) => {
	if (hintedCategory === 'search') return 'searching';
	if (hintedCategory === 'handoff') return 'handoff';
	if (hintedCategory === 'tools') return 'tools';
	if (HANDOFF_TOOL_PATTERN.test(toolName)) return 'handoff';
	if (SEARCH_TOOL_PATTERN.test(toolName)) return 'searching';
	return 'tools';
};

export const createAgUiBridge = (sink, options = {}) => {
	const doneSettleMs = options.doneSettleMs ?? 2400;
	const nudgeAfterMs = options.nudgeAfterMs ?? 12000;
	const dormantAfterMs = options.dormantAfterMs ?? 30000;
	const toolHints = new Map();
	const activeTools = new Map();
	let currentActivity = 'idle';
	let settleTimer = 0;
	let nudgeTimer = 0;
	let dormantTimer = 0;
	let lastTokenAt = 0;

	const clearTimers = () => {
		if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
		if (nudgeTimer) { clearTimeout(nudgeTimer); nudgeTimer = 0; }
		if (dormantTimer) { clearTimeout(dormantTimer); dormantTimer = 0; }
	};

	const setActivity = (next, meta = {}) => {
		clearTimers();
		currentActivity = next;
		sink.setActivity(next, meta);
		if (next === 'done' && doneSettleMs > 0) {
			settleTimer = setTimeout(() => {
				if (currentActivity === 'done') setActivity('idle');
			}, doneSettleMs);
		} else if (next === 'waiting') {
			if (nudgeAfterMs > 0) {
				nudgeTimer = setTimeout(() => {
					if (currentActivity === 'waiting') setActivity('nudge');
				}, nudgeAfterMs);
			}
		} else if (next === 'nudge') {
			if (dormantAfterMs > 0) {
				dormantTimer = setTimeout(() => {
					if (currentActivity === 'nudge') setActivity('dormant');
				}, dormantAfterMs);
			}
		}
	};

	const refreshToolActivity = () => {
		if (activeTools.size === 0) {
			if (currentActivity === 'searching' || currentActivity === 'tools') setActivity('thinking');
			return;
		}
		const cats = [...activeTools.values()];
		if (cats.includes('searching')) setActivity('searching');
		else setActivity('tools');
	};

	const handleEvent = (ev) => {
		if (!ev || typeof ev !== 'object') return;
		const type = String(ev.type || '').toUpperCase();

		if (type === 'RUN_STARTED') {
			activeTools.clear();
			toolHints.clear();
			setActivity('thinking');
			return;
		}

		if (type === 'REASONING_START' || type === 'THINKING_START' || type === 'REASONING_MESSAGE_START' || type === 'STEP_STARTED') {
			if (activeTools.size === 0) setActivity('thinking');
			return;
		}

		if (type === 'TOOL_CALL_START') {
			const id = ev.toolCallId || ev.id || `tool_${activeTools.size + 1}`;
			const name = ev.toolCallName || ev.name || '';
			const cat = classifyToolName(name, toolHints.get(id) || null);
			if (cat === 'handoff') {
				activeTools.set(id, 'tools');
				sink.pulse?.('handoff', { toolCallId: id, toolCallName: name });
				setActivity('tools', { toolCallName: name });
			} else {
				activeTools.set(id, cat);
				setActivity(cat, { toolCallName: name });
			}
			return;
		}

		if (type === 'TOOL_CALL_END' || type === 'TOOL_CALL_RESULT') {
			const id = ev.toolCallId || ev.id;
			if (id) activeTools.delete(id);
			sink.pulse?.('tool_hit', { toolCallId: id });
			refreshToolActivity();
			return;
		}

		if (type === 'TEXT_MESSAGE_CONTENT' || type === 'TEXT_MESSAGE_CHUNK') {
			const now = Date.now();
			if (now - lastTokenAt > 140) {
				lastTokenAt = now;
				sink.pulse?.('token');
			}
			if (currentActivity === 'thinking' || currentActivity === 'searching' || currentActivity === 'tools') {
				setActivity('idle');
			}
			return;
		}

		if (type === 'ACTIVITY_SNAPSHOT' || type === 'ACTIVITY_DELTA') {
			const content = ev.content || ev.activity || {};
			if (content.subagent || content.handoff) sink.pulse?.('handoff', content);
			return;
		}

		if (type === 'RUN_FINISHED') {
			activeTools.clear();
			const result = ev.result || {};
			if (result.awaitingUserInput || result.waiting) {
				setActivity('waiting');
			} else {
				setActivity('done');
			}
			return;
		}

		if (type === 'RUN_ERROR') {
			activeTools.clear();
			setActivity('error', { message: ev.message || '' });
			return;
		}

		if (type === 'CUSTOM') {
			const name = String(ev.name || '');
			const val = ev.value || {};
			if (name === 'avatar.affect' && AFFECTS.includes(val.mood)) {
				sink.triggerAffect(val.mood, { intensity: val.intensity ?? 1, ttlMs: val.ttlMs });
				return;
			}
			if (name === 'avatar.activity' && ACTIVITIES.includes(val.activity)) {
				setActivity(val.activity, val);
				return;
			}
			if (name === 'avatar.attention') {
				sink.setAttention?.(val.target || null);
				return;
			}
			if (name === 'avatar.pulse' && val.kind) {
				sink.pulse?.(val.kind, val);
				return;
			}
			if (name === 'avatar.tool_hint' && val.toolCallId && val.category) {
				toolHints.set(val.toolCallId, val.category);
				if (activeTools.has(val.toolCallId)) {
					const cat = classifyToolName('', val.category);
					activeTools.set(val.toolCallId, cat === 'handoff' ? 'tools' : cat);
					refreshToolActivity();
				}
			}
		}
	};

	const connectSse = (url, init = {}) => {
		const ctrl = new AbortController();
		const run = async () => {
			const res = await fetch(url, {
				method: init.method || 'POST',
				headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json', ...(init.headers || {}) },
				body: init.body ? (typeof init.body === 'string' ? init.body : JSON.stringify(init.body)) : undefined,
				signal: ctrl.signal,
			});
			if (!res.ok || !res.body) throw new Error(`AG-UI stream failed (${res.status})`);
			const reader = res.body.getReader();
			const dec = new TextDecoder();
			let buf = '';
			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				buf += dec.decode(value, { stream: true });
				const parts = buf.split(/\r?\n\r?\n/);
				buf = parts.pop() || '';
				for (const block of parts) {
					const dataLines = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
					if (!dataLines.length) continue;
					const raw = dataLines.join('\n');
					if (raw === '[DONE]') continue;
					try {
						const parsed = JSON.parse(raw);
						handleEvent(parsed);
						options.onEvent?.(parsed);
					} catch {}
				}
			}
		};
		const promise = run().catch((err) => {
			if (err?.name !== 'AbortError') {
				setActivity('error', { message: String(err?.message || err) });
				options.onError?.(err);
			}
		});
		return { abort: () => ctrl.abort(), done: promise };
	};

	return {
		handleEvent,
		setActivity,
		connectSse,
		getActivity: () => currentActivity,
		destroy: clearTimers,
	};
};
