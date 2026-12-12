import { createMotion, durations, hero } from './studio-motion.js';
import { createImageEntity } from './image-player.js';
import { engineActivityOf, enginePlayOf } from './protocol.js';
import { applySkin, disposeSkinScratch } from './skins.js';

const motions = { thinking: 'think', searching: 'search', dormant: 'sleep' };
const motionOf = (activity) => motions[activity] ?? activity;
export const studioDuration = (activity) => durations[motionOf(activity)];
export const studioPose = (activity) => hero[motionOf(activity)];
const surface = (size) => {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	return canvas;
};
const load = async (url) => {
	const image = new Image();
	image.crossOrigin = 'anonymous';
	image.src = url;
	await image.decode();
	return image;
};
export const createStudioPlayer = async (canvas, project) => {
	const { kind, eyes, iris, faceMode } = project;
	const size = canvas.width;
	const ctx = canvas.getContext('2d');
	const source = surface(size);
	const sourceCtx = source.getContext('2d');
	const scratch = {};
	let image, actor, visor, last;
	if (kind === 'image') {
		await new Promise((resolve, reject) => {
			image = createImageEntity(
				document.createElement('div'),
				{
					imageUrl: project.imageUrl,
					imageRig: { ...project.imageRig, faceMode },
					framing: { fit: project.framing.fit, autoTrim: project.framing.autoTrim },
				},
				{
					renderSize: size,
					onLoad: resolve,
					onError: (error) => {
						image?.destroy();
						reject(error);
					},
				},
			);
		});
	} else {
		const options = { kind, eyes, iris, faceMode };
		if (kind === 'gen') {
			const [source, body] = await Promise.all([load(project.images.source), load(project.images.body)]);
			options.images = { source, body };
			if (faceMode && !['original', 'eyes'].includes(faceMode)) {
				options.visorCanvas = surface(256);
				visor = createMotion(options.visorCanvas, { kind: faceMode, eyes, iris, isVisor: true });
			}
		}
		actor = createMotion(source, options);
	}
	const styled = surface(size);
	const paint = (t, activity = project.activity, dt = 1, tool = project.tool) => {
		const action = motionOf(activity);
		if (last !== activity) {
			actor?.change();
			visor?.change();
			if (image) {
				image.set({ activity: engineActivityOf(activity), clearOneShots: true });
				const affect = enginePlayOf(activity);
				if (affect) image.play(affect);
			}
			last = activity;
		}
		if (image) image.renderTo(sourceCtx, t);
		else {
			visor?.render(t, action, dt, tool);
			actor.render(t, action, dt, tool);
		}
		const {
			skin,
			framing: { zoom, offsetX, offsetY },
		} = project;
		const hasStyle = skin && skin !== 'live';
		if (hasStyle)
			applySkin(
				styled.getContext('2d'),
				source,
				skin,
				Math.floor(t * 24),
				project.dark,
				scratch,
				false,
				true,
			);
		ctx.clearRect(0, 0, size, size);
		ctx.drawImage(
			hasStyle ? styled : source,
			size * ((1 - zoom) / 2 + offsetX),
			size * ((1 - zoom) / 2 + offsetY),
			size * zoom,
			size * zoom,
		);
	};
	return {
		render: paint,
		look: (x, y) => {
			actor?.look(x, y);
			visor?.look(x, y);
			image?.set({ gaze: Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null });
		},
		destroy: () => {
			image?.destroy();
			disposeSkinScratch(scratch);
		},
	};
};
