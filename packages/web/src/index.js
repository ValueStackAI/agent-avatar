export {
	ACTIVITIES,
	AFFECTS,
	AVATAR_CATALOG,
	AVATAR_STYLES,
	PROTOCOL_VERSION,
	classifyToolName,
	createAgUiBridge,
	engineActivityOf,
	enginePlayOf,
	normalizeDescriptor,
	toEngineSpec,
} from './protocol.js';
export { AgentAvatarElement, createAvatarController, registerAvatarElement } from './element.js';
export { createChoreographer, gazeVectorToElement } from './choreography.js';
export { createEntity } from './entity-player.js';
export { SKIN_MODES, skinMeta } from './skins.js';
