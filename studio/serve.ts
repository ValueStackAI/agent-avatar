import path from 'node:path';

const ROOT = path.resolve(import.meta.dir, '..');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4540);

const MIME = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.md': 'text/markdown; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.jpg': 'image/jpeg',
};

const SCENARIOS = {
	turn: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-1', runId: 'run-1' }],
		[450, { type: 'REASONING_START' }],
		[1500, { type: 'TOOL_CALL_START', toolCallId: 'tc_1', toolCallName: 'web_search' }],
		[1900, { type: 'TOOL_CALL_END', toolCallId: 'tc_1' }],
		[2200, { type: 'TOOL_CALL_START', toolCallId: 'tc_2', toolCallName: 'run_sql_query' }],
		[1800, { type: 'TOOL_CALL_END', toolCallId: 'tc_2' }],
		[400, { type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'surprised', intensity: 0.9, ttlMs: 1400 } }],
		[1200, { type: 'TEXT_MESSAGE_CONTENT', delta: 'Found a 38% drop in latency after indexing.' }],
		[650, { type: 'RUN_FINISHED', threadId: 'demo-1', runId: 'run-1' }],
	],
	waiting: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-2', runId: 'run-2' }],
		[1100, { type: 'TOOL_CALL_START', toolCallId: 'tc_3', toolCallName: 'prepare_deployment' }],
		[1300, { type: 'TOOL_CALL_END', toolCallId: 'tc_3' }],
		[500, { type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'confused', intensity: 0.8, ttlMs: 1600 } }],
		[1300, { type: 'RUN_FINISHED', threadId: 'demo-2', runId: 'run-2', result: { awaitingUserInput: true } }],
		[2200, { type: 'CUSTOM', name: 'avatar.activity', value: { activity: 'nudge', reason: 'awaiting_reply' } }],
	],
	error: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-3', runId: 'run-3' }],
		[1000, { type: 'TOOL_CALL_START', toolCallId: 'tc_4', toolCallName: 'fetch_records' }],
		[1300, { type: 'RUN_ERROR', message: 'Upstream API timed out after 30s' }],
	],
};

const streamDemoAgUi = (scenarioName) => {
	const steps = SCENARIOS[scenarioName] || SCENARIOS.turn;
	const enc = new TextEncoder();
	const stream = new ReadableStream({
		async start(controller) {
			for (const [delayMs, ev] of steps) {
				if (delayMs > 0) await Bun.sleep(delayMs);
				controller.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
			}
			controller.enqueue(enc.encode('data: [DONE]\n\n'));
			controller.close();
		},
	});
	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream; charset=utf-8',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive',
		},
	});
};

const server = Bun.serve({
	hostname: HOST,
	port: PORT,
	async fetch(req) {
		const url = new URL(req.url);
		if (url.pathname === '/favicon.ico') return new Response(null, { status: 204 });
		if (url.pathname === '/api/demo-agui') {
			return streamDemoAgUi(url.searchParams.get('scenario') || 'turn');
		}
		if (url.pathname === '/' || url.pathname === '/studio') return Response.redirect(new URL('/studio/', url));
		const rel = url.pathname === '/studio/' ? '/studio/index.html' : url.pathname;
		const full = path.resolve(ROOT, `.${rel}`);
		if (!full.startsWith(ROOT + path.sep)) return new Response('Forbidden', { status: 403 });
		const file = Bun.file(full);
		if (!(await file.exists())) return new Response('Not found', { status: 404 });
		const ext = path.extname(full);
		return new Response(file, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } });
	},
});

console.log(`Agent Avatar Studio on http://${server.hostname}:${server.port}/`);
