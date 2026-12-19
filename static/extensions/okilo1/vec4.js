
(async function(Scratch) {
	class vec4 {
		getInfo() {
			return {
				"id": "okilo1_Vec4",
				"name": "Vec4",
				"color1": "#7f00ff",
				"color2": "#2a00aa",
				"color3": "#060066",
				"blocks": [
					{
						opcode: "newvec4",
						blockType: "reporter",
						blockShape: Scratch.BlockShape.LEAF,
						text: "new vec4 x: [x] y: [y] z: [z] w: [w]",
						arguments: {
							x: {type: "number", defaultValue: 0},
							y: {type: "number", defaultValue: 0},
							z: {type: "number", defaultValue: 0},
							w: {type: "number", defaultValue: 0}
						}
					},
					{
						opcode: "getvec4",
						blockType: "reporter",
						text: "component [component] of [vec] ",
						arguments: {
							component: {type: "string", menu: "components", defaultValue: "x"},
							vec: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}}
						}
					},
					{
						opcode: "addvec4",
						blockType: "reporter",
						blockShape: Scratch.BlockShape.LEAF,
						text: "[vec1] + [vec2]",
						arguments: {
							vec1: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}},
							vec2: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}}
						}
					},
					{
						opcode: "dotvec4",
						blockType: "reporter",
						text: "[vec1] ⋅ [vec2]",
						arguments: {
							vec1: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}},
							vec2: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}}
						}
					},
					{
						opcode: "distvec4",
						blockType: "reporter",
						text: "distance between [vec1] and [vec2]",
						arguments: {
							vec1: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}},
							vec2: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}}
						}
					},
					{
						opcode: "rotatevec4",
						blockType: "reporter",
						blockShape: Scratch.BlockShape.LEAF,
						text: "rotate [vec] around [pivot] by [angle] degrees in [plane]",
						arguments: {
							vec: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}},
							pivot: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}},
							angle: {type: "number", defaultValue: 0},
							plane: {type: "string", menu: "planes", defaultValue: "xy"}
						}
					},
					{
						opcode: "magvec4",
						blockType: "reporter",
						text: "magnitude of [vec]",
						arguments: {
							vec: {type: "vec4", shape: Scratch.BlockShape.LEAF, defaultValue: {x: 0, y: 0, z: 0, w: 0}}
						}
					},
					
				],
				menus: {
					components: {
						acceptReporters: true,
						items: ["x", "y", "z", "w"]
					},
					planes: {
						acceptReporters: true,
						items: ['xy', 'xz', 'xw', 'yz', 'yw', 'zw']
					}
				}
			}
		}
		_parse(vec) {
			try {
				const arr = JSON.parse(vec);
				return Array.isArray(arr) && arr.length === 4 ? arr.map(Number) : [0, 0, 0, 0];
			} catch {
				return [0, 0, 0, 0];
			}
		}
		newvec4(args) {
			return JSON.stringify([
				Number(args.x) || 0,
				Number(args.y) || 0,
				Number(args.z) || 0,
				Number(args.w) || 0
			]);
		}
		getvec4(args) {
			const v = this._parse(args.vec);
			const indexMap = { x: 0, y: 1, z: 2, w: 3 };
			const idx = indexMap[String(args.component).toLowerCase()];
			return idx !== undefined ? v[idx] : 0;
		}
		addvec4(args) {
			const a = this._parse(args.vec1);
			const b = this._parse(args.vec2);
			return JSON.stringify([a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]]);
		}
		dotvec4(args) {
			const a = this._parse(args.vec1);
			const b = this._parse(args.vec2);
			return (a[0] * b[0]) + (a[1] * b[1]) + (a[2] * b[2]) + (a[3] * b[3]);
		}
		distvec4(args) {
			const a = this._parse(args.vec1);
			const b = this._parse(args.vec2);
			return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);
		}
		rotatevec4(args) {
			const v = this._parse(args.vec);
			const p = this._parse(args.pivot);
			const rad = (Number(args.angle) || 0) * (Math.PI / 180);
			const cos = Math.cos(rad);
			const sin = Math.sin(rad);
			const d = [v[0] - p[0], v[1] - p[1], v[2] - p[2], v[3] - p[3]];

			const planeMap = {
				xy: [0, 1],
				xz: [0, 2],
				xw: [0, 3],
				yz: [1, 2],
				yw: [1, 3],
				zw: [2, 3]
			};

			const axes = planeMap[String(args.plane).toLowerCase()];
			if (axes) {
				const [i, j] = axes;
				const di = d[i];
				const dj = d[j];
				d[i] = di * cos - dj * sin;
				d[j] = di * sin + dj * cos;
			}
			return JSON.stringify([d[0] + p[0], d[1] + p[1], d[2] + p[2], d[3] + p[3]]);
		}
		magvec4(args) {
			const v = this._parse(args.vec);
			return Math.hypot(v[0], v[1], v[2], v[3]);
		}
	}

	let extension = new(vec4);
	Scratch.extensions.register(extension);
})(Scratch);
