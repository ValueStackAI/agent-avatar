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
	const think = {
		glass: (p, t) => {
			const refraction = sin(t * 3) * 0.16;
			const color = ice(t * 0.35);
			for (let j = 0; j < 3; j++) {
				const x = 57 + 22 * j,
					y = -130 + 14 * j;
				poly(
					[
						[x, y],
						[158, -115],
					],
					irisColors[j],
					5,
				);
				dot(x, y, 5, '#fff', color, 3);
			}
			save(158, -115, refraction);
			for (let j = -2; j <= 2; j++) {
				const spread = 0.58 + 0.24 * sin(t * 5) + 0.52 * p.lit;
				const x = 26 + j * 10 * spread,
					y = -41 + j * 11 * spread;
				poly(
					[
						[0, 0],
						[x, y],
					],
					irisColors[j + 2],
					6,
				);
				spark(x, y, 5 + 10 * p.lit, irisColors[j + 2]);
			}
			scale(1.53 + p.lit * 0.2);
			prism(t * 2);
			end();
		},
		halo: (p, t) => {
			const x = 151 + 6 * sin(t * 3),
				y = -119 - 6 * cos(t * 4);
			for (let j = 0; j < 3; j++) {
				const a = -1.2 + j * 0.5 + 0.09 * sin(t * 4 + j);
				const start = [130 * cos(a), 130 * sin(a)];
				gleam(...start, 31, '#5cebff');
				bolt(...start, x, y, t + j, j === 1 ? 1.2 : 0.72);
			}
			for (let j = 0; j < 2; j++) {
				save(x, y, t * 3 + j * PI);
				const ring = new Path2D();
				ring.arc(0, 0, 48 + 6 * sin(t * 6), 0, 1.45);
				draw(ring, null, '#1264ff', 6);
				draw(ring, null, '#8ffaff', 2);
				end();
			}
			particle(x, y, 0.08 * sin(t * 8), 1.54 + 0.22 * p.lit, t);
		},
		liquid: (p, t) => {
			const a = 0.5 + 0.5 * sin(t * 4);
			save(89, -89, 0.63);
			shape(
				'M-43 3 Q-18 11 -9 -26 Q-6 -44 0 -46 Q10 -40 10 -24 Q18 3 47 3 Q0 23 -43 3',
				lin(0, 7, 0, -40, '#33ede8', '#0a94b1', '#9affff'),
				'#83ffed',
				3,
			);
			oval(0, 5, 46 - 13 * a, 10 - 3 * a, null, '#ecfffe', 3);
			end();
			particle(157 + 5 * a, -123 - 25 * a, 0.52, 1.19 + 0.26 * p.lit, t);
			particle(111, -160 - 10 * a, 0.14, 0.52, t);
			particle(187, -75 + 10 * a, 1.1, 0.46, t);
		},
		face: (p, t) => {
			const cord =
				'M40 -122 C136 -143 145 -46 196 -87 C246 -127 148 -157 145 -99 S81 -52 85 -94 S133 -137 177 -86';
			save(0, -7 * sin(3 * t));
			line(cord, '#54124c', 23);
			line(cord, rain(t * 1.3, '#ff775b', '#fe378c', '#aa33ed', '#65f4ff', '#ff775b'), 18);
			line(cord, '#ffffffa8', 3);
			g.setLineDash([13, 300]);
			g.lineDashOffset = -t * 140;
			line(cord, '#fff', 6);
			end();
		},
		core: (p, t) => {
			save(130, -107, 0.35 * sin(t * 2));
			for (const side of [-1, 1]) {
				save(0, 0, side * 0.73);
				oval(0, 0, 75, 20, null, '#663b25', 10);
				oval(0, 0, 75, 20, null, brass(), 6);
				const a = side * t * 3;
				dot(75 * cos(a), 20 * sin(a), 9, '#ffe8a6', '#553027', 3);
				end();
			}
			particle(0, 0, 0, 1.1, t * 1.3);
			particle(-43, 31, 0, 0.69, -t * 2 + 0.28);
			end();
		},
		mesh: (p, t) => {
			const vertices = [
				[40, -117],
				[94, -74],
				[129, -23],
				[103, -162],
				[155, -111],
				[187, -49],
				[181, -142],
			];
			const points = vertices.map(([x, y], j) => {
				if (j < 3) return [x, y];
				const rise = clamp((p.thought - 0.55) * 2.3) * clamp((t - 0.53 - (j - 3) * 0.15) * 3.2);
				const [ax, ay] = vertices[(j - 3) % 3];
				return [ax + rise * (x - ax + 9 * sin(t * 2 + j)), ay + rise * (y - ay + 11 * cos(t * 2 + j))];
			});
			const faces = [
				[0, 1, 3],
				[3, 1, 4],
				[1, 2, 4],
				[2, 5, 4],
				[3, 4, 6],
				[4, 5, 6],
			];
			for (let j = 0; j < faces.length; j++) {
				const pts = faces[j].map((k) => points[k]);
				const fired = cos(t * 4 - j * 1.1) > 0.53 || p.lit > 0.55;
				poly(pts, '#392586', 8, fired ? '#9786fb' : '#4435a6c9');
				poly([...pts, pts[0]], '#cbd2ff', 3);
			}
			for (let j = 0; j < points.length; j++) node(...points[j], cos(t * 4 - j) > 0 || p.lit > 0.5);
			const u = (t * 1.32) % 1;
			const a = points[1],
				b = points[4];
			dot(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 6, '#fff');
		},
		pod: (p, t) => {
			const cord = 'M0 -155H38Q54 -155 54 -139V-130Q54 -114 72 -114H128';
			line(cord, '#293358', 10);
			line(cord, '#96faff', 4);
			save();
			g.setLineDash([12, 28]);
			g.lineDashOffset = -t * 76;
			line(cord, '#00b4e4', 6);
			end();
			for (let j = 0; j < 3; j++) box(104 + j * 18, -78, 10, 22 + 4 * sin(t * 6 - j), 3, '#6287af');
			particle(138, -118, 0, 1.58, t);
			for (let j = 0; j < 3; j++) {
				const h = 20 + 11 * sin(t * 5 - j * 1.5) + 12 * p.lit;
				box(182 + j * 11, -109 - h, 9, h, 3, '#1a729a', '#90faff', 1.5);
			}
		},
		ghost: (p, t) => {
			save(0, 8 * sin(t * 3));
			const tail = 'M72 -82Q145 -44 137 -81T146 -113';
			line(tail, '#7054c6', 23);
			line(tail, lin(75, -60, 142, -110, '#cbc4ff', '#8c74f1', '#fff'), 18);
			particle(153, -128, 0.14, 1.39 + 0.23 * p.lit, t);
			spark(98, -142, 13 + 6 * sin(t * 4), '#947afa');
			spark(196, -64, 9 + 5 * cos(t * 4), '#61bdfd');
			end();
		},
	}[kind];

	const beam = (points, t, amount = 1) => {
		const [a, b] = [points[0], points.at(-1)];
		if (kind === 'halo') {
			bolt(...a, ...b, t, 0.66 * amount);
			return;
		}
		const colour =
			kind === 'glass'
				? ice(t)
				: kind === 'face'
					? rain(t, '#ff7359', '#ff36a2', '#834ded', '#66fff4', '#ff7359')
					: kind === 'core'
						? brass()
						: light;
		const l = new Path2D();
		l.moveTo(...a);
		if (kind === 'liquid' || kind === 'ghost' || kind === 'face') {
			const mx = (a[0] + b[0]) / 2,
				my = (a[1] + b[1]) / 2;
			const drift = 26 * sin(t * 4);
			l.bezierCurveTo(mx - drift, my - 29, mx + drift, my + 29, ...b);
		} else if (kind === 'pod') {
			l.lineTo(a[0], b[1]);
			l.lineTo(...b);
		} else for (const v of points.slice(1)) l.lineTo(...v);
		const width = kind === 'mesh' ? 7 : kind === 'face' ? 17 : 11;
		draw(l, null, ink, width * amount);
		draw(l, null, colour, (width - 4) * amount);
		if (kind === 'mesh') for (const v of points) node(...v, false);
	};
	const work = (p, t, tool) => {
		const f = (t / 0.975) % 1;
		const index = Math.floor(t / 0.975);
		const port = [
			p.x + p.gx * 53,
			p.y + (kind === 'core' ? 50 : kind === 'ghost' ? 76 : kind === 'pod' ? 89 : 93),
		];
		const reach = (x, y) => beam([port, [x * 0.72, 113], [x, y]], t);
		if (tool === 'cards') {
			const x = 98 - 196 * (f * f * (3 - 2 * f)),
				y = 142 - 41 * sin(f * PI);
			for (let side of [-1, 1]) {
				save(92 * side, 143, 0.27 * side);
				if (kind === 'liquid' || kind === 'halo') {
					for (let j = 0; j < 3; j++) oval(0, 10 * j, 36, 11, ink, light, 3);
				} else if (kind === 'core') {
					oval(0, 9, 37, 19, brass(), ink, 4);
					oval(0, 6, 26, 12, ink, light, 3);
				} else if (kind === 'mesh' || kind === 'glass') {
					poly(
						[
							[-38, 0],
							[-22, 23],
							[22, 23],
							[38, 0],
						],
						light,
						3,
						ink,
					);
					poly(
						[
							[-22, 23],
							[0, 6],
							[22, 23],
						],
						light,
						2,
					);
				} else if (kind === 'face' || kind === 'ghost') {
					beam(
						[
							[-32, 8],
							[32, 8],
						],
						t * side,
					);
				} else
					for (let j = 0; j < 3; j++) {
						const y = 13 * j;
						box(-37, y - 17, 74, 25, 10, ink, light, 3);
					}
				end();
			}
			reach(x, y);
			particle(x, y, -0.26 + 0.52 * f, 1 + 0.32 * p.lit, t);
		} else if (tool === 'steps') {
			const n = t / 1.3;
			for (let j = 0; j < 3; j++) {
				const x = (j - 1) * 92,
					y = 144;
				const amount = clamp((n - j) * 2.1);
				if (j > 0)
					beam(
						[
							[x - 92, y],
							[x, y],
						],
						t,
					);
				if (j === Math.floor(n)) reach(x, y);
				save();
				g.globalAlpha *= 0.4 + 0.6 * amount;
				particle(x, y, 0, 0.86, t * amount);
				end();
				if (amount === 1) spark(x + 17, y - 20, 12, light);
			}
		} else if (tool === 'window') {
			save(0, 136);
			const panel = new Path2D();
			if (kind === 'glass' || kind === 'mesh') {
				panel.moveTo(-98, -50);
				panel.lineTo(98, -50);
				panel.lineTo(128, -19);
				panel.lineTo(128, 19);
				panel.lineTo(98, 50);
				panel.lineTo(-98, 50);
				panel.lineTo(-128, 19);
				panel.lineTo(-128, -19);
				panel.closePath();
			} else panel.roundRect(-124, -50, 248, 100, kind === 'pod' ? 16 : 50);
			draw(panel, lin(0, -50, 0, 50, ink, '#10132cf5'), light, 4);
			end();
			for (let j = 0; j < 2; j++) {
				const y = 115 + 43 * j,
					x = 85 * sin(t * 4 + j * 0.86);
				beam(
					[
						[-104, y],
						[104, y],
					],
					t + j,
					0.86,
				);
				if (j === 0) reach(x, y);
				particle(x, y, 0.18 * cos(t * 4 + j), 0.8, t);
			}
		} else if (tool === 'tray') {
			for (let index = 0; index < 4; index++) {
				save((index - 1.5) * 71, 152);
				line('M-29 -6 V1 Q-29 21 -14 21 H14 Q29 21 29 1V-6', ink, 11);
				line('M-29 -6 V1 Q-29 21 -14 21 H14 Q29 21 29 1V-6', light, 5);
				end();
			}
			for (let j = 0; j < 4; j++) {
				const up = j === index ? sin(PI * f) ** 2 : 0,
					x = (j - 1.5) * 71,
					y = 146 - up * 49;
				if (j === index) reach(x, y);
				particle(x, y, up * 0.43, 0.72 + 0.45 * up, t);
			}
		} else {
			const turn = Math.sin(t * 6.2);
			save(73, 109, turn * 0.76);
			for (let j = 0; j < 6; j++) {
				save(0, 0, (j * full) / 6);
				box(-11, -64, 22, 26, 4, ink, light, 3);
				end();
			}
			dot(0, 0, 52, ink, light, 5);
			dot(0, 0, 42, null, '#ffffff74', 2);
			particle(0, 0, 0, 1.13, t);
			end();
			beam(
				[
					[-42, 91],
					[8, 127],
					[46, 121],
				],
				t,
			);
		}
	};
	const scan = (p, t) => {
		const angle = p.gx * 1.42 - PI / 2;
		save(p.x, p.y, angle + 0.28 * p.gy);
		scale(0.87);
		const width = 32 - 19 * p.lit;
		if (kind === 'glass') {
			const x = 177;
			poly(
				[
					[95, -47],
					[x, -width],
					[x, width],
					[95, 47],
				],
				null,
				0,
				lin(95, 0, x, 0, '#8afaff00', irisColors[0] + '77'),
			);
			for (const side of [-1, 1]) {
				save(x, side * width);
				scale(1, side);
				line('M-16 10H10V-11', ink, 11);
				line('M-16 10H10V-11', irisColors[0], 6);
				end();
			}
			spark(x, 0, 7 + 10 * p.lit, '#fff');
		} else if (kind === 'pod') {
			for (let j = -2; j <= 2; j++) {
				const h = 12 + 22 * (0.5 + 0.5 * sin(t * 7 + j));
				box(153, -j * 15 - 4, h, 9, 3, ink, light, 2);
			}
		} else if (kind === 'mesh') {
			for (let j = -1; j <= 1; j++)
				beam(
					[
						[109, j * 61],
						[158, 12 * j],
						[179, 0],
					],
					t,
					0.7,
				);
			node(179, 0, true);
		} else if (kind === 'halo' || kind === 'liquid') {
			for (let j = 0; j < 3; j++) {
				const wave = (t * 1.75 + j / 3) % 1;
				save(143 + wave * 47, 0);
				g.globalAlpha *= 1 - wave;
				scale(0.7 + wave * 0.6);
				if (kind === 'halo') bolt(0, -41, 0, 41, t + j, 0.76);
				else {
					line('M0 -44Q25 0 0 44', ink, 10);
					line('M0 -44Q25 0 0 44', light, 5);
				}
				end();
			}
		} else {
			const reach = 170 + 8 * sin(3 * t);
			beam(
				[
					[92, 0],
					[reach, 0],
				],
				t,
			);
			particle(reach, 0, -angle, 0.86, t);
		}
		end();
	};
	const thinking = (p, t) => {
		save();

		const turn = (1 - p.thought) * 0.16;
		g.rotate(turn);
		scale(0.82 + 0.18 * p.thought);
		think(p, t);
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
		attached: (p, t) => cue(p.thought, thinking, p, t),
		free: (p, t, tool) => {
			cue(p.ask, confused, p, t);
			cue(p.work, work, p, t, tool);
			cue(p.scan, scan, p, t);
			cue(p.fling, release, p, t);
		},
	};
};
