import {
	AVATAR_CATALOG,
	AVATAR_STYLES,
	normalizeDescriptor,
	registerAvatarElement,
} from '/packages/web/src/index.js';

registerAvatarElement();

const hero = document.getElementById('hero');
const mirrors = ['sz-80', 'sz-64', 'sz-40'].map((id) => document.getElementById(id));
const allAvatars = [hero, ...mirrors];
const statusLine = document.getElementById('status-line');
const statusMeta = document.getElementById('status-meta');
const eventLog = document.getElementById('event-log');
const descriptorJson = document.getElementById('descriptor-json');
const bubble = document.getElementById('message-bubble');
const composer = document.getElementById('composer-input');

hero.setAnchors({ message: bubble, composer });

const BEHAVIOURS = [
	{ id: 'idle', label: 'Idle', kind: 'activity' },
	{ id: 'reading', label: 'Reading', kind: 'activity' },
	{ id: 'thinking', label: 'Thinking', kind: 'activity' },
	{ id: 'searching', label: 'Searching', kind: 'activity' },
	{ id: 'tools', label: 'Tools', kind: 'activity' },
	{ id: 'waiting', label: 'Waiting', kind: 'activity' },
	{ id: 'done', label: 'Done', kind: 'activity' },
	{ id: 'nudge', label: 'Nudge', kind: 'activity' },
	{ id: 'error', label: 'Error', kind: 'activity' },
	{ id: 'happy', label: 'Happy', kind: 'affect' },
	{ id: 'surprised', label: 'Surprised', kind: 'affect' },
	{ id: 'confused', label: 'Confused', kind: 'affect' },
];

const state = { kind: 'ghost', style: 'live', activeBehaviour: 'idle' };
let activeStream = null;
let typingTimer = 0;

const renderDescriptor = () => {
	const desc = normalizeDescriptor({ kind: state.kind, style: state.style });
	descriptorJson.textContent = JSON.stringify(desc, null, 2);
	for (const av of allAvatars) av.setDescriptor(desc);
};

const appendLog = (ev) => {
	const row = document.createElement('div');
	const t = String(ev.type || '');
	row.className = `log-row${t === 'CUSTOM' ? ' custom' : t === 'RUN_ERROR' ? ' err' : ''}`;
	row.textContent = JSON.stringify(ev);
	eventLog.prepend(row);
	while (eventLog.children.length > 30) eventLog.lastChild.remove();
};

const setActiveBtn = (container, id) => {
	for (const b of container.querySelectorAll('button')) {
		b.classList.toggle('active', b.dataset.id === id);
	}
};

const avatarGrid = document.getElementById('avatar-grid');
for (const item of AVATAR_CATALOG) {
	const b = document.createElement('button');
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.kind = item.id;
		setActiveBtn(avatarGrid, item.id);
		renderDescriptor();
	};
	avatarGrid.appendChild(b);
}

const styleGrid = document.getElementById('style-grid');
for (const item of AVATAR_STYLES) {
	const b = document.createElement('button');
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.name;
	b.onclick = () => {
		state.style = item.id;
		setActiveBtn(styleGrid, item.id);
		renderDescriptor();
	};
	styleGrid.appendChild(b);
}

const behaviourGrid = document.getElementById('behaviour-grid');
for (const item of BEHAVIOURS) {
	const b = document.createElement('button');
	b.className = 'btn';
	b.dataset.id = item.id;
	b.textContent = item.label;
	b.onclick = () => {
		activeStream?.abort();
		state.activeBehaviour = item.id;
		setActiveBtn(behaviourGrid, item.id);
		if (item.kind === 'affect') {
			for (const av of allAvatars) av.triggerAffect(item.id);
			statusLine.textContent = `Affect overlay: ${item.label}`;
		} else {
			for (const av of allAvatars) av.setActivity(item.id);
			statusLine.textContent = `Activity: ${item.label}`;
		}
	};
	behaviourGrid.appendChild(b);
}

const runScenario = async (scenario) => {
	activeStream?.abort();
	eventLog.innerHTML = '';
	statusLine.textContent = `Streaming AG-UI scenario: ${scenario}...`;
	const ctrl = new AbortController();
	activeStream = ctrl;
	try {
		const res = await fetch(`/api/demo-agui?scenario=${encodeURIComponent(scenario)}`, {
			headers: { Accept: 'text/event-stream' },
			signal: ctrl.signal,
		});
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
				const raw = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
				if (!raw || raw === '[DONE]') continue;
				const ev = JSON.parse(raw);
				appendLog(ev);
				for (const av of allAvatars) av.handleAgUiEvent(ev);
				statusLine.textContent = ev.type === 'TEXT_MESSAGE_CONTENT' ? ev.delta : `Event: ${ev.type}${ev.toolCallName ? ` (${ev.toolCallName})` : ev.name ? ` (${ev.name})` : ''}`;
				statusMeta.textContent = `Live AG-UI event -> <agent-avatar>`;
			}
		}
	} catch (err) {
		if (err?.name !== 'AbortError') statusLine.textContent = `Stream error: ${err.message}`;
	}
};

document.getElementById('play-turn').onclick = () => runScenario('turn');
document.getElementById('play-wait').onclick = () => runScenario('waiting');
document.getElementById('play-error').onclick = () => runScenario('error');

composer.addEventListener('input', () => {
	for (const av of allAvatars) {
		av.setActivity('reading');
		av.setAttention('composer');
		av.pulse('typing');
	}
	statusLine.textContent = 'Reading user input (attention -> composer)';
	clearTimeout(typingTimer);
	typingTimer = setTimeout(() => {
		for (const av of allAvatars) {
			av.setActivity('idle');
			av.setAttention(null);
		}
		statusLine.textContent = 'Idle';
	}, 1100);
});

setActiveBtn(avatarGrid, state.kind);
setActiveBtn(styleGrid, state.style);
setActiveBtn(behaviourGrid, state.activeBehaviour);
renderDescriptor();
