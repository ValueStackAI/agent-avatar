export const DEMO_SCENARIOS = {
	turn: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-1', runId: 'run-1' }],
		[450, { type: 'REASONING_START' }],
		[1400, { type: 'TOOL_CALL_START', toolCallId: 'tc_1', toolCallName: 'web_search' }],
		[1700, { type: 'TOOL_CALL_END', toolCallId: 'tc_1' }],
		[1800, { type: 'TOOL_CALL_START', toolCallId: 'tc_2', toolCallName: 'run_sql_query' }],
		[1600, { type: 'TOOL_CALL_END', toolCallId: 'tc_2' }],
		[
			400,
			{ type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'surprised', intensity: 0.9, ttlMs: 1400 } },
		],
		[1000, { type: 'RUN_FINISHED', threadId: 'demo-1', runId: 'run-1' }],
	],
	waiting: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-2', runId: 'run-2' }],
		[1000, { type: 'TOOL_CALL_START', toolCallId: 'tc_3', toolCallName: 'prepare_deployment' }],
		[1200, { type: 'TOOL_CALL_END', toolCallId: 'tc_3' }],
		[
			500,
			{ type: 'CUSTOM', name: 'avatar.affect', value: { mood: 'confused', intensity: 0.8, ttlMs: 1500 } },
		],
		[1200, { type: 'RUN_FINISHED', threadId: 'demo-2', runId: 'run-2', result: { awaitingUserInput: true } }],
		[
			1800,
			{ type: 'CUSTOM', name: 'avatar.activity', value: { activity: 'nudge', reason: 'awaiting_reply' } },
		],
	],
	error: [
		[0, { type: 'RUN_STARTED', threadId: 'demo-3', runId: 'run-3' }],
		[900, { type: 'TOOL_CALL_START', toolCallId: 'tc_4', toolCallName: 'fetch_records' }],
		[1200, { type: 'RUN_ERROR', message: 'Upstream API timed out after 30s' }],
	],
};
