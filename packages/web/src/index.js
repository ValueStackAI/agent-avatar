export {
	ACTIVITIES,
	AFFECTS,
	AVATAR_CATALOG,
	AVATAR_STYLES,
	DEFAULT_AVATAR_BEHAVIOR,
	PROTOCOL_VERSION,
	classifyToolName,
	createAgUiBridge,
	engineActivityOf,
	enginePlayOf,
	normalizeDescriptor,
	toEngineSpec,
} from './protocol.js';
export { AgentAvatarElement, createAvatarController, registerAvatarElement } from './element.js';
export { createChoreographer, gazeVectorToElement, measureStageClearance } from './choreography.js';
export { createEntity } from './entity-player.js';
export { analyzeAvatarImage, createImageEntity } from './image-player.js';
export { buildLocalFallbackPlan, onboardAvatarImage } from './onboard.js';
export { createPuppetEntity } from './puppet-player.js';
export { SKIN_MODES, skinMeta } from './skins.js';
export { createStudioPlayer, studioDuration, studioPose } from './studio-player.js';
export { fitMotion } from './fit-motion.js';
