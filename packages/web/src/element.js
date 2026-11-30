import { createEntity } from './entity-player.js';
import {
	createAgUiBridge,
	engineActivityOf,
	enginePlayOf,
	normalizeDescriptor,
	toEngineSpec,
} from './protocol.js';
import { createChoreographer } from './choreography.js';

export const createAvatarController = (container, descriptor = {}, options = {}) => {
	let desc = normalizeDescriptor(descriptor);
	let dark = options.dark !== false;
	const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
	let reducedMotion = options.reducedMotion ?? !!media?.matches;
	let activity = options.activity || 'idle';
	let paused = false;
	let entity = null;
	let affectResetTimer = 0;

	const choreo = createChoreographer(container);

	const mountEntity = () => {
		if (entity) entity.destroy();
		const spec = toEngineSpec(desc, { dark, fps: options.fps ?? 0, seed: options.seed ?? 101 });
		const box = Math.max(container.offsetWidth || 0, container.offsetHeight || 0);
		const framing = options.framing || (box > 0 && box <= 128 ? 'thumb' : 'full');
		entity = createEntity(container, spec, {
			activity: engineActivityOf(activity),
			mood: 'neutral',
			framing,
			reducedMotion: reducedMotion || paused,
		});
	};

	const setActivity = (next) => {
		activity = next || 'idle';
		if (affectResetTimer) { clearTimeout(affectResetTimer); affectResetTimer = 0; }
		entity?.set({ activity: engineActivityOf(activity), mood: 'neutral' });
		choreo.playForActivity(activity, reducedMotion);
	};

	const triggerAffect = (mood, opts = {}) => {
		const play = enginePlayOf(mood);
		if (!play || !entity) return;
		if (affectResetTimer) clearTimeout(affectResetTimer);
		entity.set({ mood });
		entity.play(play);
		const ttl = opts.ttlMs ?? 1900;
		if (ttl > 0) {
			affectResetTimer = setTimeout(() => {
				entity?.set({ mood: 'neutral' });
				affectResetTimer = 0;
			}, ttl);
		}
	};

	const pulse = (kind) => {
		if (!entity) return;
		if (kind === 'typing') entity.pulse('key');
		else if (kind === 'token') entity.pulse('word');
		else if (kind === 'tool_hit') entity.pulse('sentence');
		else if (kind === 'handoff' || kind === 'hop') entity.play('hop');
	};

	const setAttention = (target) => {
		if (!entity) return;
		if (Array.isArray(target) && target.length === 2) {
			entity.lookAt(target);
			return;
		}
		if (target && typeof target === 'object' && typeof target.x === 'number' && typeof target.y === 'number') {
			entity.lookAt([target.x, target.y]);
			return;
		}
		const vec = choreo.resolveAttention(target);
		entity.lookAt(vec);
	};

	const bridge = createAgUiBridge(
		{ setActivity, triggerAffect, pulse, setAttention },
		{
			doneSettleMs: options.doneSettleMs,
			nudgeAfterMs: options.nudgeAfterMs,
			dormantAfterMs: options.dormantAfterMs,
			onEvent: options.onEvent,
			onError: options.onError,
		},
	);

	mountEntity();

	let io = null;
	if (options.autoPause !== false && typeof IntersectionObserver === 'function') {
		io = new IntersectionObserver((entries) => {
			const visible = entries.some((e) => e.isIntersecting);
			if (paused !== !visible) {
				paused = !visible;
				entity?.set({ reducedMotion: reducedMotion || paused });
			}
		});
		io.observe(container);
	}

	const onMotionChange = (ev) => {
		if (options.reducedMotion !== undefined) return;
		reducedMotion = ev.matches;
		entity?.set({ reducedMotion: reducedMotion || paused });
	};
	media?.addEventListener?.('change', onMotionChange);

	return {
		setDescriptor: (next) => {
			desc = normalizeDescriptor({ ...desc, ...next, options: { ...desc.options, ...(next?.options || {}) } });
			mountEntity();
		},
		getDescriptor: () => desc,
		setActivity,
		triggerAffect,
		pulse,
		setAttention,
		setAnchors: choreo.setAnchors,
		setEnvironment: (env = {}) => {
			if (typeof env.dark === 'boolean' && env.dark !== dark) {
				dark = env.dark;
				mountEntity();
			}
			if (typeof env.reducedMotion === 'boolean') {
				reducedMotion = env.reducedMotion;
				entity?.set({ reducedMotion: reducedMotion || paused });
			}
		},
		handleAgUiEvent: bridge.handleEvent,
		connectAgUi: bridge.connectSse,
		destroy: () => {
			if (affectResetTimer) clearTimeout(affectResetTimer);
			media?.removeEventListener?.('change', onMotionChange);
			io?.disconnect();
			bridge.destroy();
			choreo.destroy();
			entity?.destroy();
			entity = null;
		},
	};
};

const BaseHTMLElement = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};

export class AgentAvatarElement extends BaseHTMLElement {
	static get observedAttributes() {
		return ['kind', 'style-preset', 'activity', 'eyes', 'eye-tint', 'face-fill', 'theme', 'size', 'reduced-motion'];
	}

	constructor() {
		super();
		this._ctrl = null;
		this._host = null;
		this._stream = null;
	}

	connectedCallback() {
		if (!this.style.display) this.style.display = 'inline-block';
		this._applySize();
		if (!this._host) {
			this._host = document.createElement('div');
			this._host.style.width = '100%';
			this._host.style.height = '100%';
			this.appendChild(this._host);
		}
		this._ctrl = createAvatarController(this._host, this._readDescriptor(), {
			dark: this.getAttribute('theme') !== 'light',
			activity: this.getAttribute('activity') || 'idle',
			reducedMotion: this.hasAttribute('reduced-motion') ? this.getAttribute('reduced-motion') !== 'false' : undefined,
		});
	}

	disconnectedCallback() {
		this._stream?.abort();
		this._stream = null;
		this._ctrl?.destroy();
		this._ctrl = null;
	}

	attributeChangedCallback(name, oldVal, newVal) {
		if (oldVal === newVal) return;
		if (name === 'size') {
			this._applySize();
			return;
		}
		if (!this._ctrl) return;
		if (name === 'activity') {
			this._ctrl.setActivity(newVal || 'idle');
		} else if (name === 'theme') {
			this._ctrl.setEnvironment({ dark: newVal !== 'light' });
		} else if (name === 'reduced-motion') {
			this._ctrl.setEnvironment({ reducedMotion: newVal !== null && newVal !== 'false' });
		} else {
			this._ctrl.setDescriptor(this._readDescriptor());
		}
	}

	_applySize() {
		const raw = this.getAttribute('size');
		if (!raw) return;
		const px = /^\d+$/.test(raw) ? `${raw}px` : raw;
		this.style.width = px;
		this.style.height = px;
	}

	_readDescriptor() {
		return {
			kind: this.getAttribute('kind') || 'glass',
			style: this.getAttribute('style-preset') || 'live',
			options: {
				eyes: this.getAttribute('eyes') || 'none',
				eyeTint: this.getAttribute('eye-tint') || 'mono',
				faceFill: this.getAttribute('face-fill') || 'open',
			},
		};
	}

	setDescriptor(desc) { this._ctrl?.setDescriptor(desc); }
	setActivity(activity) { this._ctrl?.setActivity(activity); }
	triggerAffect(mood, opts) { this._ctrl?.triggerAffect(mood, opts); }
	pulse(kind) { this._ctrl?.pulse(kind); }
	setAttention(target) { this._ctrl?.setAttention(target); }
	setAnchors(anchors) { this._ctrl?.setAnchors(anchors); }
	handleAgUiEvent(ev) { this._ctrl?.handleAgUiEvent(ev); }

	connectAgUi(url, init) {
		this._stream?.abort();
		this._stream = this._ctrl?.connectAgUi(url, init) || null;
		return this._stream;
	}
}

export const registerAvatarElement = (tagName = 'agent-avatar') => {
	if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
		customElements.define(tagName, AgentAvatarElement);
	}
	return AgentAvatarElement;
};
