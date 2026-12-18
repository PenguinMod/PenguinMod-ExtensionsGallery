class Extension {
    constructor() {
        if (!Scratch.vm.jwArray) {
            Scratch.vm.extensionManager.loadExtensionIdSync("jwArray");
        }

        this.jwArray = Scratch.vm.jwArray;

        if (!this.jwArray) {
            throw new Error("PM3D requires jwArray!");
        }

        this.THREE = null;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.canvas = null;

        this.objects = new Map();

        this.initialized = false;
        this.loading = false;
        this.error = "";

        this.stageCanvas = null;
        this.stageParent = null;

        this._boundResize = () => this._resize();
        this._attachListeners();

        this._loadThree();
    }

    _attachListeners() {
        if (typeof window !== "undefined") {
            window.addEventListener("resize", this._boundResize);
        }
        if (typeof document !== "undefined") {
            document.addEventListener("fullscreenchange", this._boundResize);
            document.addEventListener("webkitfullscreenchange", this._boundResize);
        }
    }

    getInfo() {
        return {
            id: "electricfuzzball3d",
            name: "PM3D",
            color1: "#6541C8",
            color2: "#5031A5",
            color3: "#392276",

            blocks: [
                {
                    opcode: "placeObject",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "place object [SHAPE] with ID [ID] size [SIZE] radius [RADIUS] width [WIDTH] height [HEIGHT] color [COLOR]",
                    arguments: {
                        SHAPE: {
                            type: Scratch.ArgumentType.STRING,
                            menu: "shapes",
                            defaultValue: "cube"
                        },
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        SIZE: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 100
                        },
                        RADIUS: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 50
                        },
                        WIDTH: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 100
                        },
                        HEIGHT: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 100
                        },
                        COLOR: {
                            type: Scratch.ArgumentType.COLOR,
                            defaultValue: "#FF8800"
                        }
                    }
                },
                {
                    opcode: "placeCustomShape",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "place shape [POINTS] with ID [ID] color [COLOR]",
                    arguments: {
                        POINTS: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "[]"
                        },
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "shape_1"
                        },
                        COLOR: {
                            type: Scratch.ArgumentType.COLOR,
                            defaultValue: "#FF8800"
                        }
                    }
                },
                {
                    opcode: "placeTexturedShape",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "place shape [POINTS] with ID [ID] texture [COSTUME]",
                    arguments: {
                        POINTS: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "[]"
                        },
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "shape_1"
                        },
                        COSTUME: {
                            type: Scratch.ArgumentType.COSTUME
                        }
                    }
                },

                {
                    opcode: "setObjectTexture",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set texture of object [ID] to [COSTUME]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        COSTUME: {
                            type: Scratch.ArgumentType.COSTUME
                        }
                    }
                },
                {
                    opcode: "setShapeTexture",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set texture of shape [ID] to [COSTUME]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "shape_1"
                        },
                        COSTUME: {
                            type: Scratch.ArgumentType.COSTUME
                        }
                    }
                },
                {
                    opcode: "placeCostume",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "place costume [COSTUME] at x: [X] y: [Y] z: [Z]",
                    arguments: {
                        COSTUME: {
                            type: Scratch.ArgumentType.COSTUME
                        },
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        }
                    }
                },

                {
                    opcode: "deleteObject",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "delete 3D object [ID]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        }
                    }
                },
                {
                    opcode: "clearScene",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "delete all 3D objects"
                },

                {
                    opcode: "setPosition",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set object [ID] position X [X] Y [Y] Z [Z]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        }
                    }
                },
                {
                    opcode: "moveObject",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "move object [ID] by X [X] Y [Y] Z [Z]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 10
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        }
                    }
                },
                {
                    opcode: "setRotation",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set object [ID] rotation X [X] Y [Y] Z [Z]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        }
                    }
                },
                {
                    opcode: "rotateObject",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "rotate object [ID] by X [X] Y [Y] Z [Z]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 5
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        }
                    }
                },
                {
                    opcode: "setScale",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set object [ID] scale X [X] Y [Y] Z [Z]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 1
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 1
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 1
                        }
                    }
                },

                {
                    opcode: "setColor",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set object [ID] color [COLOR]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        COLOR: {
                            type: Scratch.ArgumentType.COLOR,
                            defaultValue: "#FF8800"
                        }
                    }
                },
                {
                    opcode: "setWireframe",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set object [ID] wireframe [STATE]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        STATE: {
                            type: Scratch.ArgumentType.BOOLEAN
                        }
                    }
                },
                {
                    opcode: "setVisible",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set object [ID] visible [STATE]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        STATE: {
                            type: Scratch.ArgumentType.BOOLEAN
                        }
                    }
                },

                {
                    opcode: "setCameraPosition",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set camera position X [X] Y [Y] Z [Z]",
                    arguments: {
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 520
                        }
                    }
                },
                {
                    opcode: "setCameraRotation",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set camera rotation X [X] Y [Y] Z [Z]",
                    arguments: {
                        X: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Y: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        },
                        Z: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 0
                        }
                    }
                },
                {
                    opcode: "setCameraFOV",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set camera field of view [FOV]",
                    arguments: {
                        FOV: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 50
                        }
                    }
                },
                {
                    opcode: "setLighting",
                    blockType: Scratch.BlockType.COMMAND,
                    text: "set 3D lighting intensity [INTENSITY]",
                    arguments: {
                        INTENSITY: {
                            type: Scratch.ArgumentType.NUMBER,
                            defaultValue: 1
                        }
                    }
                },

                {
                    opcode: "isTouching",
                    blockType: Scratch.BlockType.BOOLEAN,
                    text: "3D object [ID] touching object [OTHER]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        OTHER: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "2"
                        }
                    }
                },
                {
                    opcode: "touchingCount",
                    blockType: Scratch.BlockType.REPORTER,
                    text: "count of objects touching [ID]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        }
                    }
                },
                {
                    opcode: "touchingObject",
                    blockType: Scratch.BlockType.BOOLEAN,
                    text: "3D object [ID] touching anything?",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        }
                    }
                },
                {
                    opcode: "getCollidingObjects",
                    blockType: Scratch.BlockType.REPORTER,
                    text: "objects touching [ID]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        }
                    },
                    ...this.jwArray.Block
                },

                {
                    opcode: "allObjects",
                    blockType: Scratch.BlockType.REPORTER,
                    text: "all existing shapes",
                    ...this.jwArray.Block
                },

                {
                    opcode: "distance3D",
                    blockType: Scratch.BlockType.REPORTER,
                    text: "distance between [ID] and [OTHER]",
                    arguments: {
                        ID: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "1"
                        },
                        OTHER: {
                            type: Scratch.ArgumentType.STRING,
                            defaultValue: "2"
                        }
                    }
                },

                {
                    opcode: "objectCount",
                    blockType: Scratch.BlockType.REPORTER,
                    text: "number of 3D objects"
                },
                {
                    opcode: "isReady",
                    blockType: Scratch.BlockType.BOOLEAN,
                    text: "3D renderer ready?"
                },
                {
                    opcode: "getError",
                    blockType: Scratch.BlockType.REPORTER,
                    text: "3D renderer status"
                }
            ],

            menus: {
                shapes: {
                    acceptReporters: false,
                    items: ["cube", "sphere", "cylinder", "cone", "plane"]
                }
            }
        };
    }

    _number(value, fallback = 0) {
        const n = Number(value);
        return Number.isFinite(n) ? n : fallback;
    }

    _getObject(id) {
        return this.objects.get(String(id).trim());
    }

    _unpackArray(value) {
        if (value instanceof this.jwArray.Type) {
            return Array.from(value.value ?? value);
        }
        if (Array.isArray(value)) {
            return value;
        }
        if (typeof value === "string") {
            const trimmed = value.trim();
            if (!trimmed) return [];
            try {
                const parsed = JSON.parse(trimmed);
                return Array.isArray(parsed) ? parsed : [];
            } catch {
                return [];
            }
        }
        return [];
    }

    _parsePoints(rawPoints) {
        const items = this._unpackArray(rawPoints);
        const vertices = [];

        if (items.length > 0 && typeof items[0] === "number") {
            for (let i = 0; i + 2 < items.length; i += 3) {
                vertices.push(
                    this._number(items[i]),
                    this._number(items[i + 1]),
                    this._number(items[i + 2])
                );
            }
            return vertices;
        }

        for (const item of items) {
            if (item instanceof this.jwArray.Type) {
                const arr = Array.from(item.value ?? item);
                vertices.push(
                    this._number(arr[0]),
                    this._number(arr[1]),
                    this._number(arr[2])
                );
            } else if (Array.isArray(item)) {
                vertices.push(
                    this._number(item[0]),
                    this._number(item[1]),
                    this._number(item[2])
                );
            } else if (item && typeof item === "object") {
                vertices.push(
                    this._number(item.x),
                    this._number(item.y),
                    this._number(item.z)
                );
            }
        }

        return vertices;
    }

    _buildCustomGeometry(rawPoints) {
        const T = this.THREE;
        const coords = this._parsePoints(rawPoints);
        const vertexCount = Math.floor(coords.length / 3);

        if (vertexCount < 3) {
            throw new Error("Custom shape requires at least 3 points!");
        }

        const positions = [];
        const uvs = [];

        if (vertexCount === 3) {
            positions.push(...coords.slice(0, 9));
            uvs.push(0, 0, 1, 0, 0.5, 1);
        } else {
            const p0 = [coords[0], coords[1], coords[2]];
            for (let i = 1; i < vertexCount - 1; i++) {
                const i1 = i * 3;
                const i2 = (i + 1) * 3;
                positions.push(
                    p0[0], p0[1], p0[2],
                    coords[i1], coords[i1 + 1], coords[i1 + 2],
                    coords[i2], coords[i2 + 1], coords[i2 + 2]
                );
                uvs.push(0, 0, 1, 0, 0.5, 1);
            }
        }

        const geometry = new T.BufferGeometry();
        geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
        geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
        geometry.computeVertexNormals();

        const posAttr = geometry.getAttribute("position");
        geometry.boundingBox = new T.Box3();
        geometry.boundingBox.setFromBufferAttribute(posAttr);
        const size = new T.Vector3();
        geometry.boundingBox.getSize(size);
        const min = geometry.boundingBox.min;

        const boxUvs = new Float32Array(posAttr.count * 2);
        for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            const y = posAttr.getY(i);
            const z = posAttr.getZ(i);
            const u = size.x > 0.0001 ? (x - min.x) / size.x : (z - min.z) / Math.max(0.0001, size.z);
            const v = size.y > 0.0001 ? (y - min.y) / size.y : (z - min.z) / Math.max(0.0001, size.z);
            boxUvs[i * 2] = u;
            boxUvs[i * 2 + 1] = v;
        }
        geometry.setAttribute("uv", new T.BufferAttribute(boxUvs, 2));

        return geometry;
    }

    _loadThree() {
        if (this.loading || this.initialized) return;

        this.loading = true;

        const initialize = () => {
            try {
                this.THREE = window.THREE;
                this._initialize();

                this.initialized = true;
                this.error = "";

                this._startRenderLoop();
            } catch (e) {
                this.error = "ERROR: " + e.message;
                console.error("[PM3D]", e);
            }

            this.loading = false;
        };

        if (window.THREE) {
            initialize();
            return;
        }

        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
        script.onload = initialize;

        script.onerror = () => {
            this.error = "Could not load Three.js";
            this.loading = false;
        };

        document.head.appendChild(script);
    }

    _initialize() {
        const T = this.THREE;

        this.scene = new T.Scene();

        this.camera = new T.PerspectiveCamera(50, 4 / 3, 0.1, 10000);
        this.camera.position.set(0, 0, 520);

        this.renderer = new T.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: "high-performance"
        });

        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setClearColor(0x000000, 0);

        this.canvas = this.renderer.domElement;

        Object.assign(this.canvas.style, {
            position: "absolute",
            pointerEvents: "none",
            zIndex: "10",
            display: "block"
        });

        this.ambient = new T.AmbientLight(0xffffff, 1.5);
        this.scene.add(this.ambient);

        this.light = new T.DirectionalLight(0xffffff, 2);
        this.light.position.set(100, 200, 300);
        this.scene.add(this.light);

        this._attachCanvas();
        this._resize();
    }

    _getStageCanvas() {
        const renderer = Scratch.vm && Scratch.vm.runtime && Scratch.vm.runtime.renderer;
        if (!renderer) return null;

        if (renderer.canvas && renderer.canvas.isConnected) {
            return renderer.canvas;
        }

        const fullscreenEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fullscreenEl) {
            const candidate = fullscreenEl.querySelector("canvas");
            if (candidate) return candidate;
        }

        return renderer.canvas || null;
    }

    _attachCanvas() {
        if (!this.canvas) return;

        const stageCanvas = this._getStageCanvas();

        if (!stageCanvas || !stageCanvas.parentElement) {
            setTimeout(() => this._attachCanvas(), 250);
            return;
        }

        const parent = stageCanvas.parentElement;

        if (this.canvas.parentElement !== parent) {
            const style = window.getComputedStyle(parent);

            if (style.position === "static") {
                parent.style.position = "relative";
            }

            parent.appendChild(this.canvas);
        }

        this.stageCanvas = stageCanvas;
        this.stageParent = parent;

        this._resize();
    }

    _resize() {
        if (!this.renderer || !this.canvas || !this.camera) return;

        const stage = this._getStageCanvas();
        if (!stage || !stage.parentElement) return;

        if (stage !== this.stageCanvas || stage.parentElement !== this.stageParent || !this.canvas.isConnected) {
            this._attachCanvas();
            return;
        }

        const rect = stage.getBoundingClientRect();
        const parentRect = stage.parentElement.getBoundingClientRect();
        const width = rect.width || stage.clientWidth;
        const height = rect.height || stage.clientHeight;

        if (!width || !height) return;

        const offsetLeft = rect.left - parentRect.left;
        const offsetTop = rect.top - parentRect.top;

        this.canvas.style.left = offsetLeft + "px";
        this.canvas.style.top = offsetTop + "px";
        this.canvas.style.width = width + "px";
        this.canvas.style.height = height + "px";

        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(width, height, false);

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    _startRenderLoop() {
        const render = () => {
            if (!this.initialized) return;

            this._resize();
            this.renderer.render(this.scene, this.camera);

            requestAnimationFrame(render);
        };

        requestAnimationFrame(render);
    }

    placeObject(args) {
        if (!this.initialized) {
            throw new Error("3D renderer is not ready!");
        }

        const id = String(args.ID).trim();

        if (!id) throw new Error("Object ID cannot be empty!");

        if (this.objects.has(id)) {
            throw new Error(`Object ID "${id}" already exists!`);
        }

        const T = this.THREE;

        const size = Math.max(0.01, this._number(args.SIZE, 100));
        const radius = Math.max(0.01, this._number(args.RADIUS, 50));
        const width = Math.max(0.01, this._number(args.WIDTH, size));
        const height = Math.max(0.01, this._number(args.HEIGHT, 100));

        let geometry;

        switch (args.SHAPE) {
            case "cube":
                geometry = new T.BoxGeometry(width, height, size);
                break;
            case "sphere":
                geometry = new T.SphereGeometry(radius, 32, 24);
                break;
            case "cylinder":
                geometry = new T.CylinderGeometry(radius, radius, height, 32);
                break;
            case "cone":
                geometry = new T.ConeGeometry(radius, height, 32);
                break;
            case "plane":
                geometry = new T.PlaneGeometry(width, height);
                break;
            default:
                throw new Error(`Unknown shape: "${args.SHAPE}"`);
        }

        const material = new T.MeshStandardMaterial({
            color: args.COLOR || "#ffffff",
            roughness: 0.65,
            metalness: 0.05,
            side: T.DoubleSide
        });

        const mesh = new T.Mesh(geometry, material);
        mesh.userData.extensionID = id;

        this.scene.add(mesh);
        this.objects.set(id, mesh);
    }

    placeCustomShape(args) {
        if (!this.initialized) {
            throw new Error("3D renderer is not ready!");
        }

        const id = String(args.ID).trim();

        if (!id) throw new Error("Shape ID cannot be empty!");

        if (this.objects.has(id)) {
            throw new Error(`Object ID "${id}" already exists!`);
        }

        const T = this.THREE;
        const geometry = this._buildCustomGeometry(args.POINTS);

        const material = new T.MeshStandardMaterial({
            color: args.COLOR || "#ffffff",
            roughness: 0.65,
            metalness: 0.05,
            side: T.DoubleSide
        });

        const mesh = new T.Mesh(geometry, material);
        mesh.userData.extensionID = id;
        mesh.userData.isCustomShape = true;

        this.scene.add(mesh);
        this.objects.set(id, mesh);
    }

    async placeTexturedShape(args, util) {
        if (!this.initialized) {
            throw new Error("3D renderer is not ready!");
        }

        const id = String(args.ID).trim();

        if (!id) throw new Error("Shape ID cannot be empty!");

        if (this.objects.has(id)) {
            throw new Error(`Object ID "${id}" already exists!`);
        }

        const result = await this._loadCostumeTexture(args.COSTUME, util);
        if (!result) return;

        const T = this.THREE;
        const geometry = this._buildCustomGeometry(args.POINTS);

        const material = new T.MeshStandardMaterial({
            map: result.texture,
            color: 0xffffff,
            transparent: true,
            side: T.DoubleSide,
            roughness: 1,
            metalness: 0
        });

        const mesh = new T.Mesh(geometry, material);
        mesh.userData.extensionID = id;
        mesh.userData.isCustomShape = true;
        mesh.userData.texture = result.texture;

        this.scene.add(mesh);
        this.objects.set(id, mesh);
    }

    async _loadCostumeTexture(costumeName, util) {
        if (!this.initialized) return null;

        const target = util && util.target;

        if (!target || !target.sprite) {
            console.error("[PM3D] No sprite target found.");
            return null;
        }

        const costumes = target.sprite.costumes || [];
        const costumeIndex = target.getCostumeIndexByName(String(costumeName));

        if (costumeIndex < 0) {
            console.error(`[PM3D] Costume "${costumeName}" not found.`);
            return null;
        }

        const costume = costumes[costumeIndex];

        if (!costume || !costume.asset) {
            console.error("[PM3D] Costume asset unavailable.");
            return null;
        }

        const image = new Image();

        const loaded = await new Promise(resolve => {
            image.onload = () => resolve(true);
            image.onerror = () => resolve(false);

            try {
                image.src = costume.asset.encodeDataURI();
            } catch (error) {
                console.error(error);
                resolve(false);
            }
        });

        if (!loaded) {
            console.error("[PM3D] Failed to load costume.");
            return null;
        }

        const texture = new this.THREE.Texture(image);
        texture.colorSpace = this.THREE.SRGBColorSpace;
        texture.needsUpdate = true;

        const resolution = costume.bitmapResolution || 1;

        return {
            texture,
            width: image.naturalWidth / resolution,
            height: image.naturalHeight / resolution
        };
    }

    async _applyTextureToId(id, costume, util) {
        const obj = this._getObject(id);

        if (!obj) return;

        const result = await this._loadCostumeTexture(costume, util);
        if (!result) return;

        const materials = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];

        for (const material of materials) {
            if (material.map) material.map.dispose();

            material.map = result.texture;
            material.color.set("#ffffff");
            material.transparent = true;
            material.side = this.THREE.DoubleSide;
            material.needsUpdate = true;
        }

        obj.userData.texture = result.texture;
    }

    async setObjectTexture(args, util) {
        await this._applyTextureToId(args.ID, args.COSTUME, util);
    }

    async setShapeTexture(args, util) {
        await this._applyTextureToId(args.ID, args.COSTUME, util);
    }

    async placeCostume(args, util) {
        const result = await this._loadCostumeTexture(args.COSTUME, util);
        if (!result) return;

        const T = this.THREE;

        let id;
        let index = 1;

        do {
            id = `costume_${index++}`;
        } while (this.objects.has(id));

        const geometry = new T.PlaneGeometry(
            Math.max(0.01, result.width),
            Math.max(0.01, result.height)
        );

        const material = new T.MeshStandardMaterial({
            map: result.texture,
            color: 0xffffff,
            transparent: true,
            side: T.DoubleSide,
            roughness: 1,
            metalness: 0
        });

        const mesh = new T.Mesh(geometry, material);

        mesh.position.set(
            this._number(args.X),
            this._number(args.Y),
            this._number(args.Z)
        );

        mesh.userData.extensionID = id;
        mesh.userData.texture = result.texture;

        this.scene.add(mesh);
        this.objects.set(id, mesh);
    }

    deleteObject(args) {
        const id = String(args.ID).trim();
        const mesh = this._getObject(id);

        if (!mesh) return;

        this.scene.remove(mesh);
        mesh.geometry.dispose();

        const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];

        for (const material of materials) {
            if (material.map) material.map.dispose();
            material.dispose();
        }

        this.objects.delete(id);
    }

    clearScene() {
        for (const id of [...this.objects.keys()]) {
            this.deleteObject({ ID: id });
        }
    }

    setPosition(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        obj.position.set(
            this._number(args.X),
            this._number(args.Y),
            this._number(args.Z)
        );
    }

    moveObject(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        obj.position.x += this._number(args.X);
        obj.position.y += this._number(args.Y);
        obj.position.z += this._number(args.Z);
    }

    setRotation(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        obj.rotation.order = "XYZ";

        obj.rotation.set(
            this._number(args.X) * Math.PI / 180,
            this._number(args.Y) * Math.PI / 180,
            this._number(args.Z) * Math.PI / 180
        );
    }

    rotateObject(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        const rad = Math.PI / 180;

        obj.rotation.x += this._number(args.X) * rad;
        obj.rotation.y += this._number(args.Y) * rad;
        obj.rotation.z += this._number(args.Z) * rad;
    }

    setScale(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        obj.scale.set(
            this._number(args.X, 1),
            this._number(args.Y, 1),
            this._number(args.Z, 1)
        );
    }

    setColor(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        const materials = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];

        for (const material of materials) {
            material.color.set(args.COLOR);
        }
    }

    setWireframe(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        const state = args.STATE === true || args.STATE === "true";

        const materials = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];

        for (const material of materials) {
            material.wireframe = state;
        }
    }

    setVisible(args) {
        const obj = this._getObject(args.ID);
        if (!obj) return;

        obj.visible = args.STATE === true || args.STATE === "true";
    }

    setCameraPosition(args) {
        if (!this.camera) return;

        this.camera.position.set(
            this._number(args.X),
            this._number(args.Y),
            this._number(args.Z)
        );
    }

    setCameraRotation(args) {
        if (!this.camera) return;

        const rad = Math.PI / 180;

        this.camera.rotation.order = "XYZ";

        this.camera.rotation.set(
            this._number(args.X) * rad,
            this._number(args.Y) * rad,
            this._number(args.Z) * rad
        );
    }

    setCameraFOV(args) {
        if (!this.camera) return;

        this.camera.fov = Math.max(
            1,
            Math.min(179, this._number(args.FOV, 50))
        );

        this.camera.updateProjectionMatrix();
    }

    setLighting(args) {
        if (!this.ambient) return;

        this.ambient.intensity = Math.max(
            0,
            this._number(args.INTENSITY, 1)
        );
    }

    _getBounds(id) {
        const obj = this._getObject(id);

        if (!obj || !obj.visible) return null;

        obj.updateWorldMatrix(true, false);

        const bounds = new this.THREE.Box3().setFromObject(obj);

        if (bounds.isEmpty()) return null;

        return bounds;
    }

    isTouching(args) {
        const a = this._getBounds(args.ID);
        const b = this._getBounds(args.OTHER);

        if (!a || !b) return false;

        return a.intersectsBox(b);
    }

    getCollidingObjects(args) {
        const id = String(args.ID).trim();
        const a = this._getBounds(id);

        const result = [];

        if (!a) {
            return new this.jwArray.Type(result);
        }

        for (const otherID of this.objects.keys()) {
            if (otherID === id) continue;

            const b = this._getBounds(otherID);

            if (b && a.intersectsBox(b)) {
                result.push(otherID);
            }
        }

        return new this.jwArray.Type(result);
    }

    touchingCount(args) {
        const id = String(args.ID).trim();
        const a = this._getBounds(id);

        if (!a) return 0;

        let count = 0;

        for (const otherID of this.objects.keys()) {
            if (otherID === id) continue;

            const b = this._getBounds(otherID);

            if (b && a.intersectsBox(b)) {
                count++;
            }
        }

        return count;
    }

    touchingObject(args) {
        return this.touchingCount(args) > 0;
    }

    allObjects() {
        return new this.jwArray.Type(
            Array.from(this.objects.keys())
        );
    }

    distance3D(args) {
        const a = this._getObject(args.ID);
        const b = this._getObject(args.OTHER);

        if (!a || !b) return -1;

        return a.position.distanceTo(b.position);
    }

    objectCount() {
        return this.objects.size;
    }

    isReady() {
        return this.initialized;
    }

    getError() {
        if (this.error) return this.error;
        if (this.initialized) return "READY";
        if (this.loading) return "LOADING THREE.JS";

        return "WAITING";
    }
}

Scratch.extensions.register(new Extension());