export const createLiveCues = (g, tools, kind, irisColors) => {
	const { save, end, draw, oval, dot, box, lin, rad, line, shape, scale, rain } = tools;
	const { sin, cos, PI, max, min } = Math;
	const full = 2 * PI;
	const clamp = (v) => max(0, min(1, v));
	const at = (x, y, angle, factor, fn) => {
		save(x, y, angle);
		scale(factor);
		fn();
		end();
	};
	const poly = (coords, stroke, width, fill) => {
		const path = new Path2D();
		for (const point of coords) path.lineTo(...point);
		if (fill) path.closePath();
		draw(path, fill, stroke, width);
	};
	const gleam = (x, y, r, color) => dot(x, y, r, rad(x, y, r, color + 'bb', color + '42', color + '00'));
	const spark = (x, y, r, colour, tilt = 0) =>
		at(x, y, tilt, r / 20, () => {
			shape('M0 -23 Q2 -3 19 0 Q2 3 0 23 Q-2 3 -19 0 Q-2 -3 0 -23', colour);
		});
	const ice = (a = 0) => rain(a, ...irisColors);
	const prism = (phase) => {
		const twist = 6 * sin(phase);
		const apex = [twist, -30],
			left = [-29, 16],
			right = [27, 16],
			tip = [-twist, -1];
		poly([apex, left, [0, 29], right], '#241d55', 5, '#1f2149');
		poly([apex, left, tip], '#fff', 1.8, lin(-27, 0, 0, 0, irisColors[0], '#fcffff'));
		poly([apex, right, tip], '#fff', 1.8, lin(0, -12, 29, 3, irisColors[2], irisColors[1]));
		poly(
			[left, tip, right, [0, 29]],
			'#ffffffb0',
			1.6,
			lin(-24, 5, 24, 14, irisColors[1], irisColors[3], irisColors[0]),
		);
		spark(twist, -26, 7, 'white');
	};
	const bolt = (x, y, u, v, t, weight = 1) => {
		const pts = [];
		for (let j = 0; j <= 8; j++) {
			const z = j / 8;
			const pulse = sin(PI * z) * sin(6 * t + 17 * j) * 11;
			pts.push([x + (u - x) * z + pulse, y + (v - y) * z + sin(j * 31 - t * 9) * sin(PI * z) * 9]);
		}
		poly(pts, '#1849f99c', 13 * weight);
		poly(pts, '#42caff', 7 * weight);
		poly(pts, '#efffff', 3 * weight);
	};
	const charge = (phase) => {
		gleam(0, 0, 53, '#188aff');
		shape(
			'M7 -33L-22 5L-5 5L-12 32L23 -9L6 -9Z',
			lin(-10, -24, 10, 21, '#fff', '#62faff', '#038aff'),
			'#123bc8',
			5,
		);
		line('M6 -25L-14 0H0L-6 19', '#fff', 3);
		spark(7, -28, 6 + 3 * sin(phase * 6), '#fff');
	};
	const drop = (phase) => {
		const s = sin(phase) * 0.09;
		save(0, 0, s);
		shape(
			'M0 -33 C-3 -20 -22 -7 -22 8 A22 22 0 1 0 22 8 C22 -7 5 -20 0 -33Z',
			rad(-9, -5, 38, '#efffff', '#35ece1', '#0086a5', '#103461'),
			'#095877',
			3,
		);
		line('M-13 8Q-14 0 -5 -10', '#f5ffff', 5);
		line('M-8 22Q5 28 15 13', '#78ffed', 3);
		end();
	};
	const braid = (phase) => {
		save(0, 0, sin(phase) * 0.27);
		const cord = 'M0 0C-44 -58 -45 56 0 0S45 58 0 0';
		line(cord, '#4b154f', 17);
		line(cord, rain(phase, '#ff684b', '#f23d9e', '#8f42ef', '#50eaff', '#ff684b'), 13);
		line(cord, '#ffffff9a', 2);
		end();
	};
	const brass = () => lin(-20, -19, 12, 20, '#835022', '#fffacf', '#f6a73f', '#8b4f17', '#ffe8a0');
	const gear = (phase) => {
		save(0, 0, phase);
		const rim = new Path2D();
		for (let j = 0; j < 32; j++) {
			const radius = j % 4 < 2 ? 30 : 22;
			rim.lineTo(radius * cos((j * full) / 32), radius * sin((j * full) / 32));
		}
		rim.closePath();
		draw(rim, brass(), '#5a311b', 4);
		dot(0, 0, 13, '#32172a', '#fff6b7', 3);
		dot(0, 0, 6, '#ffdf85');
		end();
	};
	const node = (x, y, lit) => {
		dot(x, y, lit ? 8 : 6, '#160e51', '#c2b2ff', 3);
		if (lit) {
			gleam(x, y, 25, '#835eff');
			dot(x, y, 5, '#e9ffff');
		}
	};
	const facet = (phase) => {
		const mid = [13 * sin(phase), -7 * cos(phase)];
		const vertices = [
			[0, -30],
			[-28, 18],
			[24, 22],
		];
		for (let j = 0; j < 3; j++)
			poly([vertices[j], mid, vertices[(j + 1) % 3]], '#c8e2ff', 2.8, ['#8964fa', '#342772', '#533cd9'][j]);
		for (let j = 0; j < 3; j++) node(...vertices[j], cos(phase * 3 - j * 2) > 0);
		node(...mid, true);
	};
	const chip = (phase) => {
		for (let j = -1; j <= 1; j++) {
			box(15 * j - 3, -29, 6, 58, 2, '#536080');
			box(-29, 15 * j - 3, 58, 6, 2, '#536080');
		}
		box(-24, -24, 48, 48, 10, lin(-21, -21, 22, 26, '#fff', '#c2cde6', '#7889ac'), '#3a5279', 3);
		box(-18, -18, 36, 36, 6, '#0f203e');
		for (let j = -1; j <= 1; j++) {
			const h = 8 + 16 * (0.5 + 0.5 * sin(phase * 6 + j * 2));
			box(9 * j - 2.7, -h / 2, 5.4, h, 2, '#83ffff');
		}
	};
	const wisp = (phase) => {
		save(0, 0, 0.2 * sin(phase));
		shape(
			'M-25 24Q-17 15 -22 -1 C-33 -37 24 -43 24 -9 Q26 21 36 22 Q20 32 11 18 Q1 38 -8 19 Q-13 29 -25 24Z',
			lin(-12, -27, 16, 25, '#ffffff', '#e4deff', '#8f73fa', '#93e1ff'),
			'#6959bb',
			3,
		);
		for (const x of [-9, 8]) oval(x, -4, 4.5, 8, '#261c54');
		end();
	};
	const material = {
		glass: { mark: prism, ink: '#30246c', light: irisColors[0] },
		halo: { mark: charge, ink: '#073df2', light: '#77f7ff' },
		liquid: { mark: drop, ink: '#00718c', light: '#85fff1' },
		face: { mark: braid, ink: '#bd2480', light: '#ff9fcb' },
		core: { mark: gear, ink: '#77390e', light: '#ffda80' },
		mesh: { mark: facet, ink: '#402199', light: '#c8caff' },
		pod: { mark: chip, ink: '#24375a', light: '#77faff' },
		ghost: { mark: wisp, ink: '#7054c6', light: '#e1dfff' },
	}[kind];
	const { mark, ink, light } = material;
	const particle = (x, y, angle, size, t) => at(x, y, angle, size, () => mark(t));

	const trim = (t) => {
		if (kind === 'glass') return ice(t * 0.54);
		if (kind === 'face') return rain(t, '#ff8654', '#ff4091', '#8c46ff', '#52e9ff', '#ff8654');
		if (kind === 'core') return brass();
		return lin(-44, -37, 32, 55, '#fff', light, ink, light);
	};
	const thinking = (p, t) => {
		const rise = p.thought;
		const idea = p.lit;
		const lift = 4 * sin(3 * t);
		const x = 72,
			y = -119 + lift + 24 * (1 - rise);
		const square = kind === 'pod';
		const outline =
			kind === 'mesh'
				? 'M-77 8 L-64 -20 -39 -27 -24 -48 12 -51 32 -37 56 -35 78 -8 73 19 52 37 23 36 1 49 -30 40 -54 40Z'
				: square
					? 'M-72 -23H-49V-41H47V-27H73V27H51V42H-45V30H-72Z'
					: 'M-52 34 C-87 34 -89 -17 -57 -22 Q-51 -47 -23 -39 C-14 -58 24 -55 31 -35 C51 -43 68 -28 66 -15 C93 -3 77 37 51 34 Q38 52 14 41 Q-10 57 -29 38 Q-42 44 -52 34Z';
		for (let n = 0; n < 2; n++) {
			const r = (7 + 4 * n) * clamp(rise * 3 - n * 0.53) * (1 - idea);
			if (r < 1) continue;
			const tx = x - 100 + n * 16,
				ty = y + 61 - n * 19;
			if (square) box(tx - r, ty - r, 2 * r, 2 * r, 2, 'white', ink, 4);
			else dot(tx, ty, r, rad(tx - 4, ty - 4, 15, 'white', 'white', light), ink, 4);
		}
		const pop = clamp(rise * 1.6 - 0.6);
		if (!pop) return;
		save(x, y, -0.08 + 0.15 * idea);
		scale(pop * (1 + 0.12 * sin(PI * pop)));
		if (idea < 1) {
			save();
			scale(1 - idea);
			shape(outline, '#fff', '#ffffffbd', 12);
			shape(outline, lin(0, -35, 0, 60, '#fff', '#fff', light), ink, 9);
			line(outline, trim(t), 4);
			for (let j = -1; j <= 1; j++) {
				const hop = max(0, sin(6.4 * t - j * 1.32)) ** 4;
				const u = 32 * j,
					v = 3 - 10 * hop;
				if (square) box(u - 10, v - 10, 20, 20, 3, ink);
				else if (kind === 'mesh')
					poly(
						[
							[u - 13, v],
							[u, v - 13],
							[u + 13, v],
							[u, v + 13],
						],
						ink,
						2,
						ink,
					);
				else {
					dot(u, v, 10 + 2 * hop, ink);
					if (kind === 'glass' || kind === 'liquid') dot(u - 3, v - 4, 3, '#fff');
				}
			}
			end();
		}
		if (idea > 0)
			at(3, 8, 0.26, 1.65 * (idea + 0.13 * sin(PI * idea)), () => {
				gleam(0, -4, 51, '#ffce23');
				dot(0, -10, 26, 'white', '#fff', 4);
				shape(
					'M-11 17C-11 7 -24 6 -24 -10A24 24 0 1 1 24 -10C24 6 11 7 11 17Z',
					rad(-9, -22, 39, '#fffac9', '#ffdf39', '#ff9515'),
					'#613316',
					5,
				);
				line('M-4 17L-7 -6Q0 0 7 -6L4 17', '#a85910', 4);
				box(-11, 17, 22, 14, 6, '#6b7397', '#342739', 5);
				line('M-8 23H7', '#fff', 3);
				for (const dir of [-1, 1]) {
					save();
					scale(dir, 1);
					line('M35 -10H44 M29 -30L35 -36 M30 9L37 14', '#fff9d4', 9);
					line('M35 -10H44 M29 -30L35 -36 M30 9L37 14', '#ff9515', 6);
					end();
				}
			});
		end();
	};
	const grip = (y, size) => {
		if (kind === 'ghost') {
			oval(
				-7,
				y,
				34 * size,
				25 * size,
				lin(-14, y - 19, 12, y + 26, '#fff', '#c8bcff', '#8371db'),
				'#7965bf',
				4,
			);
			oval(12, y - 12, 14 * size, 10 * size, '#efeaff', '#998ce6', 3);
		} else if (kind === 'pod') {
			for (const offset of [-1, 0, 1])
				box(
					-24 * size,
					y + offset * 15 * size - 7 * size,
					46 * size,
					16 * size,
					7,
					lin(-20, 0, 17, 0, 'white', '#99acd0'),
					'#24375a',
					4,
				);
		}
	};
	let focusX = 0,
		focusY = 0;
	const focus = () => {
		const matrix = g.getTransform();
		focusX = (matrix.e * 448) / g.canvas.width - 224;
		focusY = (matrix.f * 448) / g.canvas.width - 224;
	};
	const scan = (p, t) => {
		const glass = kind === 'glass';
		const sweep = p.gx;
		const x = focusX;
		const y = focusY + 65 * (1 - p.scan);
		const r = (glass ? 85 : 84) + 12 * p.lit;
		const a = -0.84 + 0.85 * clamp((sweep + 0.05) / 1.05);
		const ratio = g.canvas.width / 448;
		const sample = (r * ratio) / (glass || kind === 'core' ? 1.47 : 1.25);
		save(x, y);
		save();
		g.beginPath();
		g.arc(0, 0, r, 0, full);
		g.clip();
		g.drawImage(
			g.canvas,
			(224 + x) * ratio - sample,
			(224 + y) * ratio - sample,
			2 * sample,
			2 * sample,
			-r,
			-r,
			2 * r,
			2 * r,
		);
		dot(0, 0, r, rad(0, 0, r, '#a6efff00', '#a6efff0b', '#97edff65'));
		end();
		save(0, 0, a);
		const length = 86 - 26 * max(0, sweep) - 8 * p.lit;
		box(-13, r - 7, 26, 34, 7, light, '#181a32', 6);
		box(-20, r + 15, 40, length, 17, lin(-19, 0, 19, 0, ink, light, ink, '#161834'), '#17172e', 7);
		line('M-10 ' + (r + 28) + 'v' + (length - 31), '#ffffffb0', 5);
		grip(r + 14 + length * 0.48, 0.87);
		end();
		dot(0, 0, r, null, '#12152e', 23);
		dot(0, 0, r, null, trim(t), 14);
		dot(0, 0, r - 6, null, '#f3fdff', 3);
		save(0, 0, 0.17 * sweep);
		scale(r / 88);
		line('M-64 -30Q-49 -61 -17 -68', '#ffffffd9', 10);
		line('M-69 -14L-70 -8', '#fff', 7);
		line('M44 55Q61 44 69 20', '#ffffff99', 5);
		end();
		end();
	};

	const work = (p, t, tool) => {
		const stage = Math.floor(p.turn);
		const phase = p.turn - stage;
		const slide = (a, b) => {
			const u = clamp((phase - a) / (b - a));
			return u * u * (3 - 2 * u);
		};
		const steel = lin(-38, -80, 56, 43, '#929dbc', '#ffffff', '#a4b1d2', '#eef7ff');
		const edge = '#19213e';
		save(0, 106 + (1 - p.work) * 52);
		scale(0.72 + 0.28 * p.work);
		if (tool === 'wrench') {
			const swing = 0.73;
			const torque = swing * 1.15 * (stage + slide(0.19, 0.47));
			save(83, 6, torque);
			const rim = new Path2D();
			for (let j = 0; j < 32; j++) {
				const r = j % 4 < 2 ? 68 : 50;
				rim.lineTo(r * cos((j * PI) / 16), r * sin((j * PI) / 16));
			}
			rim.closePath();
			draw(rim, trim(t), edge, 7);
			dot(0, 0, 41, ink, edge, 4);
			end();
			save(83, 6, -1.64 + swing * p.stroke);
			scale(0.99);
			const spanner =
				'M-14 -26 L-14 -105 C-15 -119 -45 -120 -44 -153 Q-44 -175 -22 -189 L-22 -151 L0 -137 L22 -151 L22 -189 Q44 -175 44 -153 C45 -120 15 -119 14 -105 L14 -26 A31 31 0 1 1 -14 -26Z';
			line(spanner, '#ffffffda', 13);
			shape(spanner, lin(-38, 0, 38, 0, '#727c9b', '#ffffff', '#dfefff', '#94a7be', '#fff'), edge, 8);
			box(-8, -111, 16, 79, 8, ink);
			line('M-3 -103V-42', light, 4);
			grip(-83, 0.92);
			end();
			save(83, 6, torque);
			const nut = [];
			for (let j = 0; j < 6; j++) nut.push([18 * cos((j * PI) / 3), 18 * sin((j * PI) / 3)]);
			poly(nut, edge, 5, '#ffbc40');
			end();
		} else if (tool === 'steps') {
			box(-95, -62, 190, 141, 17, ink, edge, 6);
			box(-85, -53, 170, 122, 11, '#fff');
			box(-40, -73, 80, 28, 9, steel, edge, 6);
			for (let j = 0; j < 3; j++) {
				const y = -23 + 34 * j;
				box(-70, y - 11, 22, 22, 4, null, ink, 4);
				line('M-29 ' + y + 'h' + (j === 1 ? 65 : 90), ink, 9);
				const tick = j < stage ? 1 : j === stage ? slide(0.28, 0.5) : 0;
				if (tick) at(-60, y, 0, tick, () => line('M-12 0L-1 10L19 -14', '#009463', 9));
			}
			const row = min(2, stage + slide(0.78, 0.98));
			save(-60 + 37 * (1 - p.lit), -23 + 34 * row - 10 * (1 - p.lit), 0.83 + 0.22 * p.lit);
			shape('M0 0L-13 -28V-111H13V-28Z', '#ffc040', edge, 6);
			box(-13, -122, 26, 24, 5, '#ff6873', edge, 5);
			line('M-11 -28H11', edge, 5);
			end();
		} else if (tool === 'window') {
			box(-116, -68, 232, 133, 15, steel, edge, 7);
			box(-103, -56, 206, 108, 9, edge);
			line('M-84 -32L-67 -19L-84 -6', light, 9);
			for (let j = 0; j < 3; j++) {
				const w = (96 - 17 * j) * clamp(p.turn - j);
				if (w) box(-46, -36 + 29 * j, w, 13, 4, j === 1 ? '#fff' : light);
			}
			box(-135, 55, 270, 23, 10, steel, edge, 7);
			line('M-31 61H31', edge, 8);
		} else {
			const tray = tool === 'tray';
			const card = (x, y, a, n) => {
				save(x, y, a);
				box(-58, -55, 116, 112, 12, 'white', edge, 6);
				box(-51, -47, 102, 34, 7, n % 2 ? ink : light);
				line('M-34 5H34M-34 26H11', ink, 8);
				end();
			};
			if (tray) {
				box(-110, -21, 220, 91, 16, ink, edge, 7);
				const drop = slide(0.11, 0.48);
				save();
				g.globalAlpha *= slide(0, 0.1) * (1 - slide(0.66, 0.95));
				card(76 - 91 * drop, -12 - 56 * sin(PI * drop) + 27 * drop, 0.42 * (1 - drop), stage);
				end();
				shape('M-123 5H-50L-32 27H32L50 5H123L107 66H-107Z', trim(t), edge, 7);
				line('M-24 48H24', edge, 7);
			} else {
				const move = slide(0.1, 0.63);
				card(-58, 14, -0.22, stage);
				card(58, 14, 0.22, stage);
				card(58 - 116 * move, 14 - 52 * sin(PI * move), 0.22 - 0.44 * move, stage + 1);
			}
		}
		end();
	};
	const confused = (p, t) => {
		const dir = Math.sin(p.tilt * 2);
		save(96 * dir, -136 + 5 * sin(t * 4), 0.21 * dir);
		scale(0.91);
		const hook = [
			[-29, -16],
			[-17, -35],
			[9, -38],
			[28, -22],
			[23, -3],
			[3, 12],
			[3, 24],
		];
		if (kind === 'mesh') {
			for (let j = 0; j < hook.length - 1; j++) {
				const a = hook[j],
					b = hook[j + 1];
				poly([a, b, [(a[0] + b[0]) * 0.32, (a[1] + b[1]) * 0.33]], light, 2, ink);
				node(...a, j === Math.floor(t * 6) % 6);
			}
			node(3, 24, true);
		} else if (kind === 'halo') {
			poly(hook, ink, 15);
			for (let j = 1; j < hook.length; j++) bolt(...hook[j - 1], ...hook[j], t + j, 0.72);
		} else if (kind === 'pod') {
			for (const [x, y] of [
				[-2, -1],
				[-2, -2],
				[-1, -3],
				[0, -3],
				[1, -3],
				[2, -2],
				[2, -1],
				[1, 0],
				[0, 1],
				[0, 2],
			])
				box(x * 13 - 6, y * 13 - 6, 13, 13, 2, light, ink, 3);
		} else {
			const path = 'M-28 -15C-27 -51 34 -46 27 -14Q26 -5 14 2Q1 8 1 22';
			line(path, ink, 22);
			line(
				path,
				kind === 'core'
					? brass()
					: kind === 'glass'
						? ice(t)
						: kind === 'face'
							? rain(t, '#ff684b', '#f23d9e', '#813cf5', '#50eaff', '#ff684b')
							: light,
				14,
			);
			save();
			g.lineDashOffset = -t * 50;
			g.setLineDash([18, 43]);
			line(path, '#ffffffb5', 4);
			end();
		}
		particle(2, 52, 0, 0.49, t);
		end();
	};
	const release = (p, t) => {
		const burst = clamp(p.fling);
		const spokes = p.joy > 0.01 ? 6 : 4;
		for (let j = 0; j < spokes; j++) {
			const a = ((j + 0.5) * full) / spokes + 0.13 * burst;
			const r = 131 + 41 * burst;
			const x = cos(a) * r + p.x * 0.46,
				y = sin(a) * r + p.y * 0.52;
			const length = 18 + 10 * burst;
			const tail = [x - cos(a) * length, y - sin(a) * length];
			if (kind === 'mesh') {
				poly(
					[
						[tail[0] + 9 * sin(a), tail[1] - 9 * cos(a)],
						[x, y],
						[tail[0] - 9 * sin(a), tail[1] + 9 * cos(a)],
					],
					light,
					2,
					ink,
				);
				node(x, y, true);
			} else if (kind === 'glass') {
				poly([tail, [x, y]], irisColors[j % irisColors.length], 4);
				spark(x, y, 12 + 7 * burst, irisColors[(j + 1) % irisColors.length], a);
				spark(x, y, 8, 'white', a);
			} else if (kind === 'halo') {
				bolt(...tail, x, y, t + j, 0.8);
				spark(x, y, 11, '#56cfff');
			} else if (kind === 'ghost') {
				spark(x, y, 17, ink, a);
				spark(x, y, 12, light, a);
			} else if (kind === 'face') {
				save(x, y, a);
				const strand = 'M-25 0 Q-11 -16 -4 0 T12 0';
				line(strand, rain(t + j, '#ff684b', '#f23d9e', '#813cf5', '#50eaff', '#ff684b'), 10);
				line(strand, '#fff', 2);
				end();
			} else if (kind === 'pod') {
				save(x, y, a);
				box(-22, -6, 16, 13, 3, light, ink, 3);
				box(3, -6, 11, 12, 3, light, ink, 3);
				end();
			} else particle(x, y, a + PI / 2, 0.5 + 0.1 * burst, t + j);
		}
	};
	const cue = (strength, fn, p, t, tool) => {
		if (strength < 0.01) return;
		save();
		g.globalAlpha *= clamp(strength);
		fn(p, t, tool);
		end();
	};
	return {
		focus,
		free: (p, t, tool) => {
			cue(p.thought, thinking, p, t);
			cue(p.ask, confused, p, t);
			cue(p.work, work, p, t, tool);
			cue(p.scan, scan, p, t);
			cue(p.fling, release, p, t);
		},
	};
};
