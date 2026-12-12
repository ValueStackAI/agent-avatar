export type AvatarKind =
	'glass' | 'liquid' | 'core' | 'pod' | 'mesh' | 'ghost' | 'halo' | 'face' | 'image' | 'puppet';

export type AvatarStyle = 'live' | 'sketch' | 'riso' | 'hologram' | 'pixel' | 'crt' | 'chrome' | 'thermal';

export type AvatarImageRegion = {
	x: number;
	y: number;
	w: number;
	h: number;
};

export type AvatarImageVisor = {
	cx: number;
	cy: number;
	rx: number;
	ry: number;
	shape?: 'circle' | 'ellipse';
};

export type AvatarOnboardRegion = {
	id: string;
	label: string;
	role: string;
	bbox: AvatarImageRegion;
	animation: string;
};

export type AvatarImageRig = {
	groundY?: number;
	accent?: string;
	archetype?: string;
	visor?: AvatarImageVisor;
	holo?: AvatarImageRegion;
	tapPoint?: { x: number; y: number };
	parts?: AvatarOnboardRegion[];
	artifacts?: AvatarOnboardRegion[];
	enabledParts?: Record<string, boolean>;
};

export type AvatarOnboardPlan = {
	source: 'gemini-vision' | 'local-heuristic';
	model?: string;
	archetype: string;
	summary: string;
	accent: string;
	groundY: number;
	hasVisorScreen: boolean;
	recommendedFaceMode: 'preserve' | 'visor';
	parts: AvatarOnboardRegion[];
	artifacts: AvatarOnboardRegion[];
	behaviorPlan: Record<string, string>;
	imageRig: AvatarImageRig;
};

export type AvatarActivity =
	| 'idle'
	| 'reading'
	| 'thinking'
	| 'searching'
	| 'tools'
	| 'waiting'
	| 'done'
	| 'nudge'
	| 'error'
	| 'dormant';

export type AvatarAffect = 'happy' | 'surprised' | 'confused';

export type AvatarPulse = 'typing' | 'token' | 'tool_hit' | 'handoff' | 'hop';

export type AvatarBehavior = {
	nudgeAfterMs?: number;
	dormantAfterMs?: number;
	doneSettleMs?: number;
	bubbleInteraction?: boolean;
	spatialStage?: boolean;
};

export type AvatarPuppetPart = {
	src: string;
	width?: number;
	height?: number;
	shoulder?: { x: number; y: number };
	pivotRatio?: { x: number; y: number };
	tipRatio?: { x: number; y: number };
	offset?: { x: number; y: number };
};

export type AvatarPuppetFaceMode = 'original' | 'liquid' | 'glass' | 'eyes' | 'hud';

export type AvatarPuppetEnabledParts = {
	body?: boolean;
	face?: boolean;
	rightArm?: boolean;
	leftArm?: boolean;
	holo?: boolean;
};

export type AvatarPuppetSpec = {
	baseWidth?: number;
	baseHeight?: number;
	groundPivot?: { x: number; y: number };
	accent?: string;
	visor?: { cx: number; cy: number; rx: number; ry: number };
	faceMode?: AvatarPuppetFaceMode;
	enabledParts?: AvatarPuppetEnabledParts;
	parts: {
		body: AvatarPuppetPart;
		rightArm?: AvatarPuppetPart;
		leftArm?: AvatarPuppetPart;
		holo?: AvatarPuppetPart;
	};
};

export type AvatarDescriptor = {
	protocol?: 'agent-avatar/v1';
	renderer?: 'entity-2d';
	kind: AvatarKind;
	style?: AvatarStyle;
	options?: {
		eyes?: 'none' | 'pill' | 'round' | 'glint' | 'arc' | 'slit' | 'diamond' | 'rings';
		eyeTint?: 'mono' | 'color';
		faceFill?: 'open' | 'globe' | 'obsidian' | 'nebula' | 'mesh' | 'frost';
	};
	behavior?: AvatarBehavior;
	imageUrl?: string | null;
	imageRig?: AvatarImageRig | null;
	puppet?: AvatarPuppetSpec | null;
	fallbackImageUrl?: string | null;
};

export type AgUiEvent = {
	type: string;
	name?: string;
	toolCallId?: string;
	toolCallName?: string;
	message?: string;
	value?: Record<string, unknown>;
	content?: Record<string, unknown>;
	result?: Record<string, unknown>;
};

export type AvatarController = {
	setDescriptor: (next: Partial<AvatarDescriptor>) => void;
	getDescriptor: () => Required<AvatarDescriptor>;
	setActivity: (activity: AvatarActivity) => void;
	triggerAffect: (mood: AvatarAffect, opts?: { intensity?: number; ttlMs?: number }) => void;
	pulse: (kind: AvatarPulse) => void;
	setAttention: (target: string | Element | [number, number] | { x: number; y: number } | null) => void;
	setAnchors: (anchors: Record<string, Element | null | undefined>) => void;
	syncStage: () => void;
	setEnvironment: (env: { dark?: boolean; reducedMotion?: boolean }) => void;
	handleAgUiEvent: (event: AgUiEvent) => void;
	connectAgUi: (
		url: string,
		init?: RequestInit & { body?: unknown },
	) => { abort: () => void; done: Promise<void> };
	destroy: () => void;
};

export declare const PROTOCOL_VERSION: 'agent-avatar/v1';
export declare const DEFAULT_AVATAR_BEHAVIOR: Required<AvatarBehavior>;
export declare const AVATAR_CATALOG: ReadonlyArray<{
	id: AvatarKind;
	name: string;
	canEyes: boolean;
	canFill: boolean;
}>;
export declare const AVATAR_STYLES: ReadonlyArray<{ id: AvatarStyle; name: string }>;
export declare const ACTIVITIES: ReadonlyArray<AvatarActivity>;
export declare const AFFECTS: ReadonlyArray<AvatarAffect>;

export declare const normalizeDescriptor: (input?: Partial<AvatarDescriptor>) => Required<AvatarDescriptor>;
export declare const analyzeAvatarImage: (
	source: string | HTMLImageElement | Blob,
) => Promise<AvatarImageRig>;
export declare const buildLocalFallbackPlan: (
	source: string | HTMLImageElement | Blob,
) => Promise<AvatarOnboardPlan>;
export declare const onboardAvatarImage: (
	source: string | HTMLImageElement | Blob,
	options?: {
		apiKey?: string;
		model?: string;
		onStage?: (info: { stage: string; label: string }) => void;
	},
) => Promise<AvatarOnboardPlan>;
export declare const classifyToolName: (
	toolName?: string,
	hintedCategory?: string | null,
) => 'searching' | 'tools' | 'handoff';
export declare const createAvatarController: (
	container: HTMLElement,
	descriptor?: Partial<AvatarDescriptor>,
	options?: {
		dark?: boolean;
		activity?: AvatarActivity;
		reducedMotion?: boolean;
		framing?: 'full' | 'head' | 'thumb';
		spatialStage?: boolean;
		bubbleInteraction?: boolean;
		autoPause?: boolean;
		doneSettleMs?: number;
		nudgeAfterMs?: number;
		dormantAfterMs?: number;
		onEvent?: (event: AgUiEvent) => void;
		onError?: (err: unknown) => void;
	},
) => AvatarController;

export declare class AgentAvatarElement extends HTMLElement {
	setDescriptor(desc: Partial<AvatarDescriptor>): void;
	setActivity(activity: AvatarActivity): void;
	triggerAffect(mood: AvatarAffect, opts?: { intensity?: number; ttlMs?: number }): void;
	pulse(kind: AvatarPulse): void;
	setAttention(target: string | Element | [number, number] | { x: number; y: number } | null): void;
	setAnchors(anchors: Record<string, Element | null | undefined>): void;
	handleAgUiEvent(ev: AgUiEvent): void;
	connectAgUi(
		url: string,
		init?: RequestInit & { body?: unknown },
	): { abort: () => void; done: Promise<void> } | null;
}

export declare const registerAvatarElement: (tagName?: string) => typeof AgentAvatarElement;

export type StudioAction = AvatarActivity | AvatarAffect;
export type StudioTool = 'cards' | 'steps' | 'window' | 'tray' | 'wrench';
export type StudioProject = {
	name: string;
	eyes: 'round' | 'pill' | 'none';
	iris: 'spectrum' | 'lagoon' | 'ember' | 'orchid';
	skin: AvatarStyle;
	dark: boolean;
	activity: StudioAction;
	tool: StudioTool;
	framing: {
		zoom: number;
		offsetX: number;
		offsetY: number;
		autoTrim: boolean;
		fit: 'contain' | 'cover' | 'fill';
		shape: 'circle' | 'rounded' | 'square';
	};
} & (
	| {
			kind: 'gen';
			images: { source: string; body: string };
			faceMode: 'original' | 'eyes' | Exclude<AvatarKind, 'image' | 'puppet'>;
	  }
	| { kind: 'image'; imageUrl: string; imageRig: AvatarImageRig; faceMode: AvatarPuppetFaceMode }
	| { kind: Exclude<AvatarKind, 'image' | 'puppet'> }
);
export declare const createStudioPlayer: (
	canvas: HTMLCanvasElement,
	project: StudioProject,
) => Promise<{
	render: (seconds: number, activity?: StudioAction, deltaSeconds?: number, tool?: StudioTool) => void;
	look: (x: number | null, y?: number) => void;
	destroy: () => void;
}>;
export declare const studioDuration: (activity: StudioAction) => number;
export declare const studioPose: (activity: StudioAction) => number;
type MotionRect = Pick<DOMRectReadOnly, 'left' | 'top' | 'right' | 'bottom'>;
export declare const fitMotion: (options: {
	slot: MotionRect;
	clip: MotionRect;
	avoid?: MotionRect[];
	allowOverflow?: boolean;
	maxScale?: number;
	maxRise?: number;
	gap?: number;
	side?: 1 | -1;
}) => { x: number; y: number; size: number; circle: boolean; rise: number } | null;
