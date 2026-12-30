import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDINGS,
  FUEL_STATION_ZONE,
  MOUNTAIN_INNER_RADIUS,
  PEDESTRIAN_PATHS,
  PLAYER_SPAWN,
  ROAD_SEGMENTS,
  TRAFFIC_LOOPS,
  TRIANGLE_CENTER,
  TRIANGLE_ISLAND,
} from './mapData';
import {
  createInitialVehicleState,
  formatGearLabel,
  getForwardVector,
  stepVehiclePhysics,
} from './physics';
import { createSharedTextures, SharedTextures } from './textures';
import {
  buildMotorcycleMesh,
  buildPedestrianMesh,
  buildStreetLightMesh,
  buildTrafficLightMesh,
  buildTreeMesh,
  buildUtilityPoleMesh,
  buildVehicleMesh,
  buildYemeniBuilding,
  VehicleRig,
} from './models';
import {
  CameraMode,
  ControlInput,
  GameState,
  HudSnapshot,
  TimePreset,
  TransmissionMode,
  VehicleId,
  VehiclePhysicsState,
  WeatherMode,
} from './types';
import { VEHICLE_SPECS } from './vehicles';
import { DrivingAudio } from './audio';

interface TrafficAgent {
  mesh: THREE.Group;
  rig?: VehicleRig;
  kind: VehicleId | 'motorcycle';
  loopIdx: number;
  segIdx: number;
  t: number; // 0..1 along current segment
  speed: number;
  maxSpeed: number;
  x: number;
  z: number;
  heading: number;
  radius: number;
}

interface PedestrianAgent {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  pathIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SceneEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameStateChange: (state: GameState) => void;
}

const TIME_PRESET_HOURS: Record<TimePreset, number> = {
  morning: 7.6,
  noon: 12.8,
  sunset: 17.6,
  night: 21.8,
};

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

const PARTICLE_COUNT = 80;
const RAIN_COUNT = 420;

export class YemenCityEngine {
  private container: HTMLElement;
  private callbacks: SceneEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: SharedTextures;
  private audio = new DrivingAudio();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headlightSpot: THREE.SpotLight;
  private fog: THREE.FogExp2;

  private asphaltMat!: THREE.MeshStandardMaterial;
  private skyMat!: THREE.ShaderMaterial;
  private windowMaterials: THREE.MeshStandardMaterial[] = [];
  private lampBulbMaterials: THREE.MeshStandardMaterial[] = [];
  private trafficLights: Array<{
    redMat: THREE.MeshStandardMaterial;
    amberMat: THREE.MeshStandardMaterial;
    greenMat: THREE.MeshStandardMaterial;
    axis: 'ns' | 'ew';
  }> = [];
  private flagMesh: THREE.Mesh | null = null;
  private flagBasePos: Float32Array | null = null;

  private playerId: VehicleId = 'hilux';
  private playerRig!: VehicleRig;
  private playerState!: VehiclePhysicsState;

  private trafficAgents: TrafficAgent[] = [];
  private pedestrians: PedestrianAgent[] = [];

  private rainPoints: THREE.LineSegments | null = null;
  private rainPositions!: Float32Array;
  private rainSpeeds!: Float32Array;

  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private gameState: GameState = 'title';
  private weather: WeatherMode = 'clear';
  private timeOfDayHours = 10.2; // Fresh bright highland morning-noon for Ibb!
  private autoCycleTime = false;
  private cameraMode: CameraMode = 'chase';
  private transmission: TransmissionMode = 'auto';
  private headlightsOn = false;
  private leftSignal = false;
  private rightSignal = false;
  private signalTimer = 0;
  private signalBlinkOn = false;

  private trauma = 0;
  private collisionFlash = 0;
  private trafficLightCycle = 0;
  private titleTourAngle = 0.55;
  private simTime = 0;
  private lastHudPush = 0;
  private hudStreetName = 'شارع تعز';
  private nearFuelStation = false;
  private lastFrameMs = 0;
  private frameId = 0;
  private disposed = false;

  // Live camera damping state
  private camPos = new THREE.Vector3(14, 10, 74);
  private camLook = new THREE.Vector3(0, 2, 10);

  // Input state
  private keys = new Set<string>();
  private pendingShiftUp = false;
  private pendingShiftDown = false;
  private touchInput = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    honk: false,
    refuel: false,
  };
  private isTouchDevice = false;

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SceneEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820;

    // Detect software WebGL (SwiftShader / llvmpipe / WARP) strictly for rendering cost
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xbad4df, 0.0028);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xbad4df);

    // Zero-dependency procedural studio environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.15, 700);
    this.camera.position.copy(this.camPos);

    // Warm key sun + cool sky/ground hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x9fd0ee, 0x526341, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(85, 115, 72);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      const d = 115;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 320;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);

    // Player headlights SpotLight (visible strongly at night/rain/fog)
    this.headlightSpot = new THREE.SpotLight(0xfff2c2, 0, 52, Math.PI / 5, 0.48, 1.3);
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    this.textures = createSharedTextures(this.renderer);

    // Build world
    this.buildTerrainAndMountains();
    this.buildRoadsAndTriangle();
    this.buildBuildingsAndLandmarks();
    this.buildStreetFurniture();
    this.initParticles();
    this.initRain();
    this.spawnPlayerVehicle(this.playerId);
    this.spawnTraffic();
    this.spawnPedestrians();
    this.applyAtmosphere();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event wiring
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Honor ?autostart=1 for automated testing (skip autoplay AudioContext until first gesture)
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.setGameState('playing', false);
    } else {
      this.setGameState('title', false);
    }

    this.pushHudSnapshot(true);
    this.lastFrameMs = performance.now();
    this.tick();
  }

  // === WORLD BUILDERS ===

  private buildTerrainAndMountains(): void {
    // Lush highland ground plane extending far beyond playable perimeter
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.grassMap,
      roughness: 0.94,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(420, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ground);

    // Urban concrete district apron under the road network so blocks read naturally
    const urbanMat = new THREE.MeshStandardMaterial({
      color: 0x9b9282,
      roughness: 0.92,
    });
    const urbanPad = new THREE.Mesh(new THREE.CircleGeometry(142, 36), urbanMat);
    urbanPad.rotation.x = -Math.PI / 2;
    urbanPad.position.y = -0.03;
    urbanPad.receiveShadow = !this.isSoftwareGl;
    this.scene.add(urbanPad);

    // Procedural atmospheric Sky Dome (horizon haze -> highland azure zenith)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x5b9cd4) },
        horizonColor: { value: new THREE.Color(0xc5dce8) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = smoothstep(-0.02, 0.55, max(0.0, h));
          gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(540, 24, 16), this.skyMat);
    this.scene.add(skyDome);

    // Surrounding terraced emerald-green mountains of Ibb (جبل بعدان east, جبل ربي west)
    const hillMats = [
      new THREE.MeshStandardMaterial({ color: 0x37522e, roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ color: 0x456336, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: 0x4f6d3c, roughness: 0.94 }),
    ];
    const terraceWallMat = new THREE.MeshStandardMaterial({ color: 0x6f685c, roughness: 0.95 });
    const ridgeCount = 22;
    for (let i = 0; i < ridgeCount; i++) {
      const angle = (i / ridgeCount) * Math.PI * 2;
      const dist = MOUNTAIN_INNER_RADIUS + 108 + (i % 3) * 32;
      const height = 42 + ((i * 17) % 36);
      const radius = 84 + ((i * 23) % 36);
      const hillGroup = new THREE.Group();
      hillGroup.position.set(Math.cos(angle) * dist, -6, Math.sin(angle) * dist);
      hillGroup.rotation.y = -angle;

      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hillMats[i % hillMats.length],
      );
      hill.scale.set(0.92, height / radius, 1.38);
      hillGroup.add(hill);

      // Subtle Yemeni agricultural stone terrace rings hugging lower-mid slopes
      if (i % 2 === 0) {
        for (let lv = 1; lv <= 3; lv++) {
          const theta = 0.28 + lv * 0.18;
          const rUnit = radius * Math.cos(theta) * 0.996;
          const yRing = Math.sin(theta) * height;
          const wall = new THREE.Mesh(
            new THREE.TorusGeometry(rUnit, 0.72, 5, 28),
            terraceWallMat,
          );
          wall.rotation.x = Math.PI / 2;
          wall.scale.set(0.92, 1.38, 1.1);
          wall.position.y = yRing;
          hillGroup.add(wall);
        }
      }
      this.scene.add(hillGroup);
    }
    // Outer soft distant highland silhouette ring for panoramic depth
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + 0.2;
      const dist = 335 + (i % 2) * 38;
      const h = 66 + ((i * 13) % 36);
      const r = 138;
      const farHill = new THREE.Mesh(
        new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hillMats[(i + 1) % hillMats.length],
      );
      farHill.position.set(Math.cos(angle) * dist, -10, Math.sin(angle) * dist);
      farHill.scale.set(0.88, h / r, 1.45);
      farHill.rotation.y = -angle;
      this.scene.add(farHill);
    }
  }

  private buildRoadsAndTriangle(): void {
    this.asphaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.sidewalkMap,
      roughness: 0.9,
      metalness: 0.02,
    });

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.curbMap,
      roughness: 0.82,
    });

    const whiteLineMat = new THREE.MeshStandardMaterial({
      color: 0xede8dc,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const yellowLineMat = new THREE.MeshStandardMaterial({
      color: 0xe6ad33,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    // Paved central junction plaza under the triangle so intersections merge seamlessly
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(31, 31, 0.04, 24), this.asphaltMat);
    plaza.position.set(0, 0.0, 2);
    plaza.receiveShadow = !this.isSoftwareGl;
    this.scene.add(plaza);

    // Each road segment
    for (const seg of ROAD_SEGMENTS) {
      const dx = seg.to.x - seg.from.x;
      const dz = seg.to.z - seg.from.z;
      const len = Math.hypot(dx, dz);
      const midX = (seg.from.x + seg.to.x) * 0.5;
      const midZ = (seg.from.z + seg.to.z) * 0.5;
      const angle = Math.atan2(dx, dz);

      const segGroup = new THREE.Group();
      segGroup.position.set(midX, 0, midZ);
      segGroup.rotation.y = angle;

      // Asphalt surface
      const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(seg.width, 0.06, len + 10), this.asphaltMat);
      roadMesh.position.y = 0.0;
      roadMesh.receiveShadow = !this.isSoftwareGl;
      segGroup.add(roadMesh);

      // Raised concrete sidewalks flanking both sides of cardinal avenues
      if (seg.width >= 15) {
        const swW = 3.2;
        for (const sx of [-1, 1]) {
          const sw = new THREE.Mesh(new THREE.BoxGeometry(swW, 0.24, Math.max(10, len - 18)), sidewalkMat);
          sw.position.set(sx * (seg.width * 0.5 + swW * 0.5), 0.12, 0);
          sw.receiveShadow = !this.isSoftwareGl;
          segGroup.add(sw);

          const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, Math.max(10, len - 18)), curbMat);
          curb.position.set(sx * (seg.width * 0.5 + 0.14), 0.14, 0);
          segGroup.add(curb);
        }
      }

      // Dashed white lane dividers
      const dashLen = 3.2;
      const step = 7.4;
      for (let z = -len * 0.44; z <= len * 0.44; z += step) {
        if (seg.hasMedian) {
          for (const lx of [-seg.width * 0.25, seg.width * 0.25]) {
            const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, dashLen), whiteLineMat);
            dash.position.set(lx, 0.045, z);
            segGroup.add(dash);
          }
        } else {
          const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, dashLen), yellowLineMat);
          dash.position.set(0, 0.045, z);
          segGroup.add(dash);
        }
      }

      // Low central painted median line on wide avenues
      if (seg.hasMedian) {
        const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, Math.max(8, len - 22)), yellowLineMat);
        centerLine.position.set(0, 0.05, 0);
        segGroup.add(centerLine);
      }

      // Pedestrian zebra crosswalk stripes near the triangle
      if (seg.hasCrosswalks) {
        const crossZ = -len * 0.36;
        for (let cx = -seg.width * 0.42; cx <= seg.width * 0.42; cx += 1.45) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.02, 2.8), whiteLineMat);
          stripe.position.set(cx, 0.05, crossZ);
          segGroup.add(stripe);
        }
      }

      this.scene.add(segGroup);
    }

    // === ICONIC CENTRAL TRIANGLE ISLAND (جزيرة مثلث المواصلات) ===
    const triShape = new THREE.Shape();
    triShape.moveTo(TRIANGLE_ISLAND[0].x, -TRIANGLE_ISLAND[0].z);
    triShape.lineTo(TRIANGLE_ISLAND[1].x, -TRIANGLE_ISLAND[1].z);
    triShape.lineTo(TRIANGLE_ISLAND[2].x, -TRIANGLE_ISLAND[2].z);
    triShape.closePath();

    const curbGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.2,
      bevelSegments: 2,
    });
    curbGeo.rotateX(-Math.PI / 2);
    const islandMesh = new THREE.Mesh(curbGeo, curbMat);
    islandMesh.position.y = 0.04;
    islandMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(islandMesh);

    const greenTopGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.14,
      bevelEnabled: false,
    });
    greenTopGeo.rotateX(-Math.PI / 2);
    const greenTop = new THREE.Mesh(
      greenTopGeo,
      new THREE.MeshStandardMaterial({ color: 0x3b6e32, roughness: 0.9 }),
    );
    greenTop.scale.set(0.86, 1, 0.86);
    greenTop.position.set(0, 0.45, 0.6);
    this.scene.add(greenTop);

    // Central Flag Monument Plinth + Yemeni Flag
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.2, 1.3, 8),
      new THREE.MeshStandardMaterial({ color: 0xdbd3c2, roughness: 0.72 }),
    );
    plinth.position.set(TRIANGLE_CENTER.x, 1.0, TRIANGLE_CENTER.z);
    plinth.castShadow = !this.isSoftwareGl;
    this.scene.add(plinth);

    const capRing = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.75, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e5c45, roughness: 0.5 }),
    );
    capRing.position.set(TRIANGLE_CENTER.x, 1.72, TRIANGLE_CENTER.z);
    this.scene.add(capRing);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 15.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.85, roughness: 0.25 }),
    );
    pole.position.set(TRIANGLE_CENTER.x, 9.2, TRIANGLE_CENTER.z);
    this.scene.add(pole);

    const flagGeo = new THREE.PlaneGeometry(5.6, 3.4, 12, 4);
    const flagMat = new THREE.MeshStandardMaterial({
      map: this.textures.flagMap,
      side: THREE.DoubleSide,
      roughness: 0.82,
    });
    this.flagMesh = new THREE.Mesh(flagGeo, flagMat);
    this.flagMesh.position.set(TRIANGLE_CENTER.x + 2.85, 15.1, TRIANGLE_CENTER.z);
    this.flagBasePos = new Float32Array(flagGeo.attributes.position.array);
    this.scene.add(this.flagMesh);

    // Lush highland trees framing the triangle corners
    const triTrees: Array<[number, number, number]> = [
      [-7.2, 9.8, 1.05],
      [7.2, 9.8, 1.15],
      [0, -10.8, 1.25],
      [-2.8, 0.5, 0.9],
      [3.2, 1.2, 0.95],
    ];
    for (const [tx, tz, sc] of triTrees) {
      const tree = buildTreeMesh(sc);
      tree.position.set(tx, 0.48, tz);
      this.scene.add(tree);
    }

    // Overhead Highway Directional Gantry Sign facing player spawn on شارع تعز
    this.buildHighwayGantry(0, 32, 0);
  }

  private buildHighwayGantry(x: number, z: number, rotY: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b5156, metalness: 0.72, roughness: 0.4 });
    for (const sx of [-10.2, 10.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 8.2, 8), steelMat);
      leg.position.set(sx, 4.1, 0);
      g.add(leg);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.55, 0.45), steelMat);
    truss.position.set(0, 7.6, -0.35);
    g.add(truss);

    const signMat = new THREE.MeshStandardMaterial({
      map: this.textures.highwaySignMap,
      emissive: 0xdff2e2,
      emissiveMap: this.textures.highwaySignMap,
      emissiveIntensity: 0.04,
      roughness: 0.55,
    });
    this.windowMaterials.push(signMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(12.4, 2.9, 0.25), [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      signMat,
      signMat,
    ]);
    board.position.set(0, 7.6, 0.22);
    g.add(board);
    this.scene.add(g);
  }

  private buildBuildingsAndLandmarks(): void {
    for (const b of BUILDINGS) {
      const { group, windowMaterials } = buildYemeniBuilding(b, this.textures, this.isSoftwareGl);
      this.scene.add(group);
      this.windowMaterials.push(...windowMaterials);
    }

    // Subtle glowing marker ring on the asphalt beneath the fuel station canopy
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.1, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf6c445,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(FUEL_STATION_ZONE.x + 2, 0.15, FUEL_STATION_ZONE.z);
    this.scene.add(ring);
  }

  private buildStreetFurniture(): void {
    // Streetlamps lining the main avenues
    const lampSpots: Array<[number, number, number]> = [
      [11, 46, 0],
      [-11, 46, 0],
      [11, 78, 0],
      [-11, 78, 0],
      [11, -42, 0],
      [-11, -42, 0],
      [48, 12, Math.PI / 2],
      [78, 32, Math.PI / 2],
      [-50, 12, Math.PI / 2],
      [-80, 32, Math.PI / 2],
    ];
    for (const [x, z, rot] of lampSpots) {
      const { group, bulbMat } = buildStreetLightMesh();
      group.position.set(x, 0, z);
      group.rotation.y = rot;
      this.scene.add(group);
      this.lampBulbMaterials.push(bulbMat);
    }

    // Active Traffic Lights framing مثلث المواصلات
    const tlCoords: Array<{ x: number; z: number; rot: number; axis: 'ns' | 'ew' }> = [
      { x: 10.5, z: 29, rot: 0, axis: 'ns' },
      { x: -10.5, z: -26, rot: Math.PI, axis: 'ns' },
      { x: 25, z: 13.5, rot: -Math.PI / 2, axis: 'ew' },
      { x: -25, z: 29.5, rot: Math.PI / 2, axis: 'ew' },
    ];
    for (const tl of tlCoords) {
      const built = buildTrafficLightMesh();
      built.group.position.set(tl.x, 0, tl.z);
      built.group.rotation.y = tl.rot;
      this.scene.add(built.group);
      this.trafficLights.push({ ...built, axis: tl.axis });
    }

    // Instanced greenery along the avenues and outer boulevard perimeter (high density, minimal draw calls)
    const outerTreeSpots: Array<[number, number, number]> = [];
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const r = 132 + (i % 3) * 11;
      outerTreeSpots.push([Math.cos(ang) * r, Math.sin(ang) * r, 1.0 + (i % 4) * 0.25]);
    }
    for (let z = -98; z <= 98; z += 26) {
      if (Math.abs(z) < 34) continue;
      outerTreeSpots.push([12.4, z, 0.78]);
      outerTreeSpots.push([-12.4, z, 0.82]);
    }
    for (const [tx, tz, sc] of outerTreeSpots) {
      const tree = buildTreeMesh(sc);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
    }

    // Authentic Yemeni electrical utility poles + overhead sagging catenary cables
    const cableMat = new THREE.LineBasicMaterial({ color: 0x1a1c1d });
    const poleRows: Array<{ points: Array<[number, number]>; rotY: number }> = [
      {
        points: [
          [11.8, 36],
          [11.8, 62],
          [11.8, 88],
          [11.8, 112],
        ],
        rotY: Math.PI / 2,
      },
      {
        points: [
          [-11.8, 36],
          [-11.8, 64],
          [-11.8, 92],
        ],
        rotY: Math.PI / 2,
      },
      {
        points: [
          [32, 32.2],
          [60, 32.2],
          [88, 32.2],
        ],
        rotY: 0,
      },
      {
        points: [
          [-32, 32.2],
          [-60, 32.2],
          [-88, 32.2],
        ],
        rotY: 0,
      },
    ];
    for (const row of poleRows) {
      for (const [px, pz] of row.points) {
        const pole = buildUtilityPoleMesh();
        pole.position.set(px, 0, pz);
        pole.rotation.y = row.rotY;
        this.scene.add(pole);
      }
      for (let i = 0; i < row.points.length - 1; i++) {
        const [x1, z1] = row.points[i];
        const [x2, z2] = row.points[i + 1];
        for (const offset of [-0.85, 0.85]) {
          const pts: THREE.Vector3[] = [];
          const ox = row.rotY === 0 ? 0 : offset;
          const oz = row.rotY === 0 ? offset : 0;
          for (let s = 0; s <= 10; s++) {
            const t = s / 10;
            const sag = Math.sin(t * Math.PI) * 1.15;
            pts.push(new THREE.Vector3(x1 + (x2 - x1) * t + ox, 8.55 - sag, z1 + (z2 - z1) * t + oz));
          }
          const cableGeo = new THREE.BufferGeometry().setFromPoints(pts);
          this.scene.add(new THREE.Line(cableGeo, cableMat));
        }
      }
    }

    // Roadside stormwater drainage grates along Taiz Street curbs (Ibb rainy highland drainage)
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x26292b, roughness: 0.7, metalness: 0.65 });
    const grateGeo = new THREE.BoxGeometry(0.62, 0.04, 1.3);
    for (let z = 34; z <= 98; z += 16) {
      for (const gx of [-8.4, 8.4]) {
        const grate = new THREE.Mesh(grateGeo, grateMat);
        grate.position.set(gx, 0.03, z);
        this.scene.add(grate);
      }
    }

    // Concrete roadside bollards framing the pedestrian crossing corners
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.88 });
    const bollardCap = new THREE.MeshStandardMaterial({ color: 0xa63a30, roughness: 0.65 });
    const bollardSpots: Array<[number, number]> = [
      [10.2, 34.5],
      [10.2, 36.8],
      [-10.2, 34.5],
      [-10.2, 36.8],
      [25.5, 31.2],
      [-25.5, 31.2],
    ];
    for (const [bx, bz] of bollardSpots) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.82, 8), bollardMat);
      b.position.set(bx, 0.56, bz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 8), bollardCap);
      cap.position.set(bx, 0.92, bz);
      this.scene.add(b, cap);
    }

    // Concrete roadside Jersey barriers lining the outer Ring Road embankments
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0xa6a197, roughness: 0.92 });
    const barrierGeo = new THREE.BoxGeometry(0.65, 0.95, 5.2);
    const outerSegs = ROAD_SEGMENTS.filter((s) => s.id.startsWith('outer-'));
    for (const seg of outerSegs) {
      const dx = seg.to.x - seg.from.x;
      const dz = seg.to.z - seg.from.z;
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const nx = -dz / len;
      const nz = dx / len;
      for (let dist = 16; dist < len - 16; dist += 12) {
        const bx = seg.from.x + (dx * dist) / len + nx * (seg.width * 0.5 + 1.0);
        const bz = seg.from.z + (dz * dist) / len + nz * (seg.width * 0.5 + 1.0);
        const b = new THREE.Mesh(barrierGeo, barrierMat);
        b.position.set(bx, 0.45, bz);
        b.rotation.y = ang;
        this.scene.add(b);
      }
    }

    // Parked Yemeni vehicles outside commercial shops (parking realism)
    const parkedCars: Array<{ kind: VehicleId; x: number; z: number; rotY: number }> = [
      { kind: 'camry', x: 14.5, z: 54, rotY: 0 },
      { kind: 'corolla', x: -14.5, z: 72, rotY: Math.PI },
      { kind: 'hilux', x: 52, z: 33, rotY: Math.PI / 2 },
      { kind: 'taxi', x: -64, z: 33, rotY: -Math.PI / 2 },
    ];
    for (const pc of parkedCars) {
      const pRig = buildVehicleMesh(VEHICLE_SPECS[pc.kind], this.textures, this.isSoftwareGl, false);
      pRig.root.position.set(pc.x, 0, pc.z);
      pRig.root.rotation.y = pc.rotY;
      this.scene.add(pRig.root);
    }
  }

  private initParticles(): void {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd275 });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, scale: 0 });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private emitParticles(x: number, y: number, z: number, count: number, colorHex: number): void {
    (this.particleMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      p.x = x + (Math.random() - 0.5) * 0.6;
      p.y = y + Math.random() * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.6;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 5.2;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.0 + Math.random() * 4.5;
      p.vz = Math.sin(a) * spd;
      p.life = 0.45 + Math.random() * 0.3;
      p.maxLife = p.life;
      p.scale = 0.7 + Math.random() * 0.9;
    }
  }

  private initRain(): void {
    const geo = new THREE.BufferGeometry();
    this.rainPositions = new Float32Array(RAIN_COUNT * 6);
    this.rainSpeeds = new Float32Array(RAIN_COUNT);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 76;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 76;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx;
      this.rainPositions[i * 6 + 4] = ry - 1.4;
      this.rainPositions[i * 6 + 5] = rz;
      this.rainSpeeds[i] = 28 + Math.random() * 14;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe0f0,
      transparent: true,
      opacity: 0.55,
    });
    this.rainPoints = new THREE.LineSegments(geo, mat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  // === VEHICLES, TRAFFIC & PEDESTRIANS ===

  public spawnPlayerVehicle(id: VehicleId): void {
    const prevX = this.playerState?.x ?? PLAYER_SPAWN.x;
    const prevZ = this.playerState?.z ?? PLAYER_SPAWN.z;
    const prevHeading = this.playerState?.heading ?? PLAYER_SPAWN.heading;
    const keepPos = Boolean(this.playerRig);

    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig.dispose();
    }

    this.playerId = id;
    const spec = VEHICLE_SPECS[id];
    this.playerRig = buildVehicleMesh(spec, this.textures, this.isSoftwareGl, true);
    this.playerState = createInitialVehicleState(spec);
    if (keepPos) {
      this.playerState.x = prevX;
      this.playerState.z = prevZ;
      this.playerState.heading = prevHeading;
    }
    this.playerRig.root.position.set(this.playerState.x, 0, this.playerState.z);
    this.playerRig.root.rotation.y = this.playerState.heading;
    this.scene.add(this.playerRig.root);

    this.audio.setBasePitch(spec.enginePitchBase);
    this.pushHudSnapshot(true);
  }

  private spawnTraffic(): void {
    const roster: Array<{ kind: VehicleId | 'motorcycle'; loopIdx: number; segIdx: number; t: number }> = [
      { kind: 'taxi', loopIdx: 0, segIdx: 0, t: 0.2 },
      { kind: 'dabbab', loopIdx: 0, segIdx: 2, t: 0.45 },
      { kind: 'hilux', loopIdx: 0, segIdx: 4, t: 0.1 },
      { kind: 'corolla', loopIdx: 1, segIdx: 0, t: 0.3 },
      { kind: 'landcruiser', loopIdx: 1, segIdx: 2, t: 0.2 },
      { kind: 'dabbab', loopIdx: 2, segIdx: 1, t: 0.4 },
      { kind: 'taxi', loopIdx: 2, segIdx: 3, t: 0.15 },
      { kind: 'saloon', loopIdx: 3, segIdx: 1, t: 0.6 },
      { kind: 'camry', loopIdx: 1, segIdx: 1, t: 0.55 },
      { kind: 'hilux', loopIdx: 3, segIdx: 4, t: 0.35 },
      { kind: 'corolla', loopIdx: 4, segIdx: 1, t: 0.25 },
      { kind: 'taxi', loopIdx: 4, segIdx: 5, t: 0.5 },
      // Iconic Yemeni street motorcycles (positioned safely away from player spawn!)
      { kind: 'motorcycle', loopIdx: 0, segIdx: 1, t: 0.65 },
      { kind: 'motorcycle', loopIdx: 4, segIdx: 2, t: 0.72 },
      { kind: 'motorcycle', loopIdx: 3, segIdx: 0, t: 0.08 },
    ];

    for (const item of roster) {
      const loop = TRAFFIC_LOOPS[item.loopIdx];
      let mesh: THREE.Group;
      let rig: VehicleRig | undefined;
      let radius = 1.6;
      if (item.kind === 'motorcycle') {
        mesh = buildMotorcycleMesh();
        radius = 0.85;
      } else {
        rig = buildVehicleMesh(VEHICLE_SPECS[item.kind], this.textures, this.isSoftwareGl, false);
        mesh = rig.root;
        radius = VEHICLE_SPECS[item.kind].width * 0.68;
      }

      const a = loop.points[item.segIdx];
      const b = loop.points[(item.segIdx + 1) % loop.points.length];
      const x = a.x + (b.x - a.x) * item.t;
      const z = a.z + (b.z - a.z) * item.t;
      const heading = Math.atan2(-(b.x - a.x), -(b.z - a.z));
      mesh.position.set(x, 0, z);
      mesh.rotation.y = heading;
      this.scene.add(mesh);

      this.trafficAgents.push({
        mesh,
        rig,
        kind: item.kind,
        loopIdx: item.loopIdx,
        segIdx: item.segIdx,
        t: item.t,
        speed: loop.speedMs,
        maxSpeed: loop.speedMs * (item.kind === 'motorcycle' ? 1.15 : 0.92 + Math.random() * 0.2),
        x,
        z,
        heading,
        radius,
      });
    }
  }

  private spawnPedestrians(): void {
    for (let i = 0; i < PEDESTRIAN_PATHS.length * 2; i++) {
      const pathIdx = i % PEDESTRIAN_PATHS.length;
      const built = buildPedestrianMesh(i);
      const t = (i * 0.37) % 1;
      const path = PEDESTRIAN_PATHS[pathIdx];
      const x = path[0].x + (path[1].x - path[0].x) * t;
      const z = path[0].z + (path[1].z - path[0].z) * t;
      built.group.position.set(x, 0.24, z);
      this.scene.add(built.group);
      this.pedestrians.push({
        ...built,
        pathIdx,
        t,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 1.35 + (i % 3) * 0.22,
        phase: i * 1.4,
      });
    }
  }

  // === ATMOSPHERE, DAY/NIGHT & WEATHER ===

  private applyAtmosphere(): void {
    const h = ((this.timeOfDayHours % 24) + 24) % 24;
    // Solar elevation curve: rises ~6:00, peaks 12:30, sets ~18:30
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const elev = Math.sin(sunAngle); // -1..1
    const isNight = elev < -0.08;
    const isSunset = elev >= -0.08 && elev < 0.28;

    const sunX = Math.cos(sunAngle) * 120;
    const sunY = Math.max(12, elev * 135);
    const sunZ = 65;
    this.sunLight.position.set(sunX, sunY, sunZ);

    let skyColor = 0x87b8d4;
    let fogColor = 0xb8d1da;
    let fogDensity = 0.0024;
    let sunIntensity = 2.35;
    let sunColor = 0xfff0d0;
    let hemiIntensity = 0.85;
    let windowGlow = 0.0;
    let lampGlow = 0.0;

    if (isNight) {
      skyColor = 0x101824;
      fogColor = 0x141f2b;
      fogDensity = 0.0046;
      sunIntensity = 0.32;
      sunColor = 0x8ca6d6;
      hemiIntensity = 0.38;
      windowGlow = 0.92;
      lampGlow = 1.65;
      this.headlightsOn = true;
    } else if (isSunset) {
      skyColor = 0xc98c66;
      fogColor = 0xd29c78;
      fogDensity = 0.0032;
      sunIntensity = 1.55;
      sunColor = 0xffb36c;
      hemiIntensity = 0.62;
      windowGlow = 0.45;
      lampGlow = 0.85;
    }

    if (this.weather === 'fog') {
      fogColor = isNight ? 0x202b36 : 0xbac7c6;
      skyColor = fogColor;
      fogDensity = 0.0115; // Thick iconic Ibb highland fog!
      sunIntensity *= 0.55;
    } else if (this.weather === 'rain') {
      fogColor = isNight ? 0x16202a : 0x7f939c;
      skyColor = fogColor;
      fogDensity = 0.0072;
      sunIntensity *= 0.48;
      lampGlow = Math.max(lampGlow, 0.9);
      this.asphaltMat.roughness = 0.24;
      this.asphaltMat.metalness = 0.32;
    } else {
      this.asphaltMat.roughness = 0.84;
      this.asphaltMat.metalness = 0.08;
    }

    (this.scene.background as THREE.Color).setHex(skyColor);
    if (this.skyMat) {
      this.skyMat.uniforms.horizonColor.value.setHex(fogColor);
      const topHex = isNight
        ? 0x0b1628
        : isSunset
          ? 0x4b5c82
          : this.weather === 'rain'
            ? 0x5c707d
            : this.weather === 'fog'
              ? 0x99aeb5
              : 0x5b9cd4;
      this.skyMat.uniforms.topColor.value.setHex(topHex);
    }
    this.fog.color.setHex(fogColor);
    this.fog.density = fogDensity;
    this.sunLight.intensity = sunIntensity;
    this.sunLight.color.setHex(sunColor);
    this.hemiLight.intensity = hemiIntensity;

    for (const mat of this.windowMaterials) {
      mat.emissiveIntensity = Math.max(0.03, windowGlow);
    }
    for (const bm of this.lampBulbMaterials) {
      bm.emissiveIntensity = lampGlow;
    }

    if (this.rainPoints) {
      this.rainPoints.visible = this.weather === 'rain';
    }
  }

  // === PUBLIC CONTROLS ===

  public setGameState(next: GameState, unlockAudio = true): void {
    this.gameState = next;
    document.body.dataset.state = next;
    if (next === 'playing') {
      if (unlockAudio) this.audio.unlock();
      this.keys.clear();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
    this.callbacks.onGameStateChange(next);
    this.pushHudSnapshot(true);
  }

  public startGame(): void {
    this.setGameState('playing');
  }

  public togglePause(): void {
    if (this.gameState === 'playing') this.setGameState('paused');
    else if (this.gameState === 'paused') this.setGameState('playing');
  }

  public resetVehicle(): void {
    const spec = VEHICLE_SPECS[this.playerId];
    this.playerState = createInitialVehicleState(spec);
    this.collisionFlash = 0;
    this.trauma = 0;
    this.playerRig.root.position.set(this.playerState.x, 0, this.playerState.z);
    this.playerRig.root.rotation.y = this.playerState.heading;
    this.pushHudSnapshot(true);
  }

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.applyAtmosphere();
    this.pushHudSnapshot(true);
  }

  public setTimePreset(preset: TimePreset): void {
    this.autoCycleTime = false;
    this.timeOfDayHours = TIME_PRESET_HOURS[preset];
    this.headlightsOn = preset === 'night' || preset === 'sunset';
    this.applyAtmosphere();
    this.pushHudSnapshot(true);
  }

  public toggleAutoCycleTime(): void {
    this.autoCycleTime = !this.autoCycleTime;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.pushHudSnapshot(true);
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'cockpit', 'hood', 'overview'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.pushHudSnapshot(true);
  }

  public toggleTransmission(): void {
    this.transmission = this.transmission === 'auto' ? 'manual' : 'auto';
    if (this.transmission === 'manual' && this.playerState.gear <= 0) {
      this.playerState.gear = 1;
    }
    this.audio.playShift();
    this.pushHudSnapshot(true);
  }

  public shiftUp(): void {
    if (this.transmission === 'manual') this.pendingShiftUp = true;
  }

  public shiftDown(): void {
    if (this.transmission === 'manual') this.pendingShiftDown = true;
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.pushHudSnapshot(true);
  }

  public toggleLeftSignal(): void {
    this.leftSignal = !this.leftSignal;
    if (this.leftSignal) this.rightSignal = false;
    this.pushHudSnapshot(true);
  }

  public toggleRightSignal(): void {
    this.rightSignal = !this.rightSignal;
    if (this.rightSignal) this.leftSignal = false;
    this.pushHudSnapshot(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudSnapshot(true);
  }

  public setTouchControl(key: keyof typeof this.touchInput, value: number | boolean): void {
    (this.touchInput as Record<string, number | boolean>)[key] = value;
  }

  // === EVENTS ===

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      this.togglePause();
      return;
    }

    if (this.gameState !== 'playing') return;

    if (!e.repeat) {
      if (code === 'KeyC') this.cycleCamera();
      else if (code === 'KeyG') this.toggleTransmission();
      else if (code === 'KeyL') this.toggleHeadlights();
      else if (code === 'KeyQ') this.toggleLeftSignal();
      else if (code === 'KeyE') this.toggleRightSignal();
      else if (code === 'KeyM') this.toggleMute();
      else if (code === 'KeyR') this.resetVehicle();
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Equal' || code === 'BracketRight') {
        this.pendingShiftUp = true;
      } else if (code === 'KeyZ' || code === 'Minus' || code === 'BracketLeft') {
        this.pendingShiftDown = true;
      }
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.touchInput.throttle = 0;
    this.touchInput.brake = 0;
    this.touchInput.steer = 0;
    this.touchInput.handbrake = false;
    this.touchInput.honk = false;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // === SIMULATION LOOP ===

  private buildControlInput(): ControlInput {
    const throttle = Math.max(
      this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0,
      this.touchInput.throttle,
    );
    const brake = Math.max(
      this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0,
      this.touchInput.brake,
    );
    let steer = this.touchInput.steer;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    steer = Math.max(-1, Math.min(1, steer));

    const input: ControlInput = {
      throttle,
      brake,
      steer,
      handbrake: this.keys.has('Space') || this.touchInput.handbrake,
      shiftUp: this.pendingShiftUp,
      shiftDown: this.pendingShiftDown,
      honk: this.keys.has('KeyH') || this.touchInput.honk,
      refuel: this.keys.has('KeyF') || this.touchInput.refuel,
    };
    this.pendingShiftUp = false;
    this.pendingShiftDown = false;
    return input;
  }

  private updateTraffic(dt: number): void {
    this.trafficLightCycle = (this.trafficLightCycle + dt) % 18;
    const nsGreen = this.trafficLightCycle < 7.5;
    const nsAmber = this.trafficLightCycle >= 7.5 && this.trafficLightCycle < 9;
    const ewGreen = this.trafficLightCycle >= 9 && this.trafficLightCycle < 16.5;
    const ewAmber = this.trafficLightCycle >= 16.5;

    for (const tl of this.trafficLights) {
      const isNs = tl.axis === 'ns';
      const isG = isNs ? nsGreen : ewGreen;
      const isA = isNs ? nsAmber : ewAmber;
      const isR = !isG && !isA;
      tl.greenMat.emissiveIntensity = isG ? 1.8 : 0.05;
      tl.amberMat.emissiveIntensity = isA ? 1.8 : 0.05;
      tl.redMat.emissiveIntensity = isR ? 1.8 : 0.05;
    }

    for (const ag of this.trafficAgents) {
      const loop = TRAFFIC_LOOPS[ag.loopIdx];
      const a = loop.points[ag.segIdx];
      const b = loop.points[(ag.segIdx + 1) % loop.points.length];
      const segLen = Math.max(1, Math.hypot(b.x - a.x, b.z - a.z));

      // Check obstacle distance ahead (player or another AI vehicle)
      const fwdX = (b.x - a.x) / segLen;
      const fwdZ = (b.z - a.z) / segLen;
      let shouldYield = false;

      // Player yield check
      const pdx = this.playerState.x - ag.x;
      const pdz = this.playerState.z - ag.z;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 9.5 && pdx * fwdX + pdz * fwdZ > 2.0) {
        shouldYield = true;
      }

      // Other AI yield check
      if (!shouldYield) {
        for (const other of this.trafficAgents) {
          if (other === ag) continue;
          const odx = other.x - ag.x;
          const odz = other.z - ag.z;
          const oDist = Math.hypot(odx, odz);
          if (oDist < 8.5 && odx * fwdX + odz * fwdZ > 2.5) {
            shouldYield = true;
            break;
          }
        }
      }

      const targetSpd = shouldYield ? 0 : ag.maxSpeed;
      ag.speed += (targetSpd - ag.speed) * (1 - Math.exp(-3.5 * dt));
      ag.t += (ag.speed * dt) / segLen;

      if (ag.t >= 1) {
        ag.t -= 1;
        ag.segIdx = (ag.segIdx + 1) % loop.points.length;
      }

      const na = loop.points[ag.segIdx];
      const nb = loop.points[(ag.segIdx + 1) % loop.points.length];
      ag.x = na.x + (nb.x - na.x) * ag.t;
      ag.z = na.z + (nb.z - na.z) * ag.t;
      ag.heading = Math.atan2(-(nb.x - na.x), -(nb.z - na.z));

      ag.mesh.position.set(ag.x, 0, ag.z);
      ag.mesh.rotation.y = ag.heading;

      if (ag.rig) {
        const spin = ag.speed * dt * 2.5;
        for (const w of ag.rig.wheels) w.rotation.x -= spin;
        ag.rig.headlightMat.emissiveIntensity = this.headlightsOn || this.weather === 'rain' ? 1.8 : 0.3;
        ag.rig.brakeLightMat.emissiveIntensity = shouldYield ? 1.9 : 0.25;
      }
    }
  }

  private updatePedestrians(dt: number): void {
    for (const ped of this.pedestrians) {
      const path = PEDESTRIAN_PATHS[ped.pathIdx];
      const len = Math.max(1, Math.hypot(path[1].x - path[0].x, path[1].z - path[0].z));
      ped.t += ((ped.speed * dt) / len) * ped.dir;
      if (ped.t >= 1) {
        ped.t = 1;
        ped.dir = -1;
      } else if (ped.t <= 0) {
        ped.t = 0;
        ped.dir = 1;
      }
      const x = path[0].x + (path[1].x - path[0].x) * ped.t;
      const z = path[0].z + (path[1].z - path[0].z) * ped.t;
      const dirX = (path[1].x - path[0].x) * ped.dir;
      const dirZ = (path[1].z - path[0].z) * ped.dir;
      ped.group.position.set(x, 0.24, z);
      ped.group.rotation.y = Math.atan2(dirX, dirZ);

      ped.phase += ped.speed * dt * 5.2;
      const swing = Math.sin(ped.phase) * 0.42;
      ped.leftLeg.rotation.x = swing;
      ped.rightLeg.rotation.x = -swing;
    }
  }

  private updateParticlesAndFlag(dt: number): void {
    // Flag ripple
    if (this.flagMesh && this.flagBasePos) {
      const posAttr = this.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = this.flagBasePos;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const waveFactor = (bx + 2.8) / 5.6;
        arr[i * 3 + 2] = Math.sin(this.simTime * 5.2 - bx * 1.4) * 0.28 * waveFactor;
        arr[i * 3 + 1] = by + Math.sin(this.simTime * 3.1 - bx) * 0.05 * waveFactor;
      }
      posAttr.needsUpdate = true;
    }

    // Spark / Dust pool
    let dirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      dirty = true;
      p.life -= dt;
      p.vy -= 11.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.3;
      }
      const frac = Math.max(0, p.life / p.maxLife);
      _scale.setScalar(p.scale * frac);
      _mat4.compose(_v3A.set(p.x, p.y, p.z), _quat.identity(), _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (dirty) this.particleMesh.instanceMatrix.needsUpdate = true;

    // Rain falling near player/camera
    if (this.rainPoints && this.weather === 'rain') {
      const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx = i * 6;
        let ry = arr[idx + 1] - this.rainSpeeds[i] * dt;
        if (ry < 0) {
          ry = 28 + Math.random() * 10;
          arr[idx] = cx + (Math.random() - 0.5) * 68;
          arr[idx + 2] = cz + (Math.random() - 0.5) * 68;
          arr[idx + 3] = arr[idx] - 0.16;
          arr[idx + 5] = arr[idx + 2] + 0.12;
        }
        arr[idx + 1] = ry;
        arr[idx + 4] = ry - 1.5;
      }
      pos.needsUpdate = true;
    }
  }

  private updateCamera(dt: number, speedMs: number): void {
    if (this.gameState === 'title') {
      // Smooth unobstructed Live World Camera Tour gliding above open Taiz Street & مثلث المواصلات plaza
      this.titleTourAngle += dt * 0.22;
      const targetX = Math.sin(this.titleTourAngle) * 10.5;
      const targetZ = 56 + Math.cos(this.titleTourAngle * 0.7) * 6.5;
      this.camera.position.set(targetX, 12.2, targetZ);
      this.camera.lookAt(0, 4.4, -2);
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      return;
    }

    const fwd = getForwardVector(this.playerState.heading);
    const spec = VEHICLE_SPECS[this.playerId];
    const shake = this.trauma * this.trauma * 0.55;
    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;

    if (this.cameraMode === 'chase') {
      const dist = 7.4 + Math.min(2.2, Math.abs(speedMs) * 0.08);
      const height = 3.15 + spec.height * 0.28;
      _v3A.set(
        this.playerState.x - fwd.x * dist,
        height,
        this.playerState.z - fwd.z * dist,
      );
      _v3B.set(
        this.playerState.x + fwd.x * 6.5,
        1.45,
        this.playerState.z + fwd.z * 6.5,
      );
      const damp = 1 - Math.exp(-8.0 * dt);
      this.camPos.lerp(_v3A, damp);
      this.camLook.lerp(_v3B, 1 - Math.exp(-12.0 * dt));
      this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
      this.camera.lookAt(this.camLook);
      this.camera.fov += (56 + Math.min(11, Math.abs(speedMs) * 0.3) - this.camera.fov) * damp;
    } else if (this.cameraMode === 'cockpit') {
      // Interior driver eye position looking cleanly forward over dashboard & steering wheel
      const rightX = Math.cos(this.playerState.heading);
      const rightZ = -Math.sin(this.playerState.heading);
      _v3C.set(
        this.playerState.x - rightX * 0.34 + fwd.x * 0.08,
        spec.height - 0.34,
        this.playerState.z - rightZ * 0.34 + fwd.z * 0.08,
      );
      this.camera.position.set(_v3C.x + shakeX * 0.3, _v3C.y + shakeY * 0.3, _v3C.z);
      this.camera.lookAt(
        _v3C.x + fwd.x * 26,
        _v3C.y - 0.32 + this.playerState.bodyPitch * 4,
        _v3C.z + fwd.z * 26,
      );
      this.camera.fov = 66;
    } else if (this.cameraMode === 'hood') {
      _v3C.set(
        this.playerState.x + fwd.x * 1.65,
        spec.height * 0.78,
        this.playerState.z + fwd.z * 1.65,
      );
      this.camera.position.set(_v3C.x + shakeX * 0.4, _v3C.y + shakeY * 0.4, _v3C.z);
      this.camera.lookAt(_v3C.x + fwd.x * 28, _v3C.y - 0.25, _v3C.z + fwd.z * 28);
      this.camera.fov = 62;
    } else {
      // Overview tactical aerial camera
      _v3A.set(this.playerState.x, 42, this.playerState.z + 24);
      const damp = 1 - Math.exp(-5.0 * dt);
      this.camPos.lerp(_v3A, damp);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.playerState.x, 0, this.playerState.z);
      this.camera.fov = 52;
    }
    this.camera.updateProjectionMatrix();
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    if (this.gameState !== 'paused') {
      this.simTime += rawDt;

      // Turn signal blinker relay
      this.signalTimer += rawDt;
      if (this.signalTimer >= 0.45) {
        this.signalTimer = 0;
        if (this.leftSignal || this.rightSignal) {
          this.signalBlinkOn = !this.signalBlinkOn;
          this.audio.playSignalTick(this.signalBlinkOn);
        } else {
          this.signalBlinkOn = false;
        }
      }

      if (this.autoCycleTime && this.gameState === 'playing') {
        this.timeOfDayHours = (this.timeOfDayHours + rawDt * 0.22) % 24;
        this.applyAtmosphere();
      }

      const input = this.gameState === 'playing'
        ? this.buildControlInput()
        : { throttle: 0, brake: 0, steer: 0, handbrake: true, shiftUp: false, shiftDown: false, honk: false, refuel: false };

      this.updateTraffic(rawDt);
      this.updatePedestrians(rawDt);

      // Step player vehicle physics
      const spec = VEHICLE_SPECS[this.playerId];
      const obs = this.trafficAgents.map((a) => ({ x: a.x, z: a.z, radius: a.radius }));
      const res = stepVehiclePhysics(
        this.playerState,
        spec,
        input,
        this.transmission,
        this.weather,
        rawDt,
        obs,
      );
      this.hudStreetName = res.streetNameAr;
      this.nearFuelStation = res.nearFuelStation;

      if (res.shifted) {
        this.audio.playShift();
      }

      if (res.impactMagnitude > 0) {
        this.trauma = Math.min(1, this.trauma + res.impactMagnitude * 0.85);
        this.collisionFlash = Math.min(1, res.impactMagnitude * 1.1);
        this.audio.playImpact(res.impactMagnitude);
        this.emitParticles(res.impactX, 0.7, res.impactZ, 12, 0xffc663);
      }

      // Tire drift smoke when handbraking fast
      const speedKmh = Math.abs(this.playerState.speed) * 3.6;
      if (input.handbrake && speedKmh > 22 && Math.random() < 0.45) {
        this.emitParticles(this.playerState.x, 0.2, this.playerState.z, 2, 0xd8d5ce);
      }

      this.trauma = Math.max(0, this.trauma - rawDt * 1.9);
      this.collisionFlash = Math.max(0, this.collisionFlash - rawDt * 3.4);

      // Sync player 3D rig
      this.playerRig.root.position.set(this.playerState.x, 0, this.playerState.z);
      this.playerRig.root.rotation.y = this.playerState.heading;
      _euler.set(this.playerState.bodyPitch, 0, this.playerState.bodyRoll);
      this.playerRig.bodyTilt.rotation.copy(_euler);

      for (const w of this.playerRig.wheels) {
        w.rotation.x = -this.playerState.wheelSpin;
      }
      for (const pivot of this.playerRig.frontSteerPivots) {
        pivot.rotation.y = -this.playerState.steerAngle;
      }
      if (this.playerRig.steeringWheel) {
        this.playerRig.steeringWheel.rotation.z = -this.playerState.steerAngle * 2.8;
      }

      // Lights
      this.playerRig.headlightMat.emissiveIntensity = this.headlightsOn ? 2.6 : 0.25;
      this.playerRig.brakeLightMat.emissiveIntensity = input.brake > 0.1 || input.handbrake ? 2.8 : 0.28;
      this.playerRig.leftSignalMat.emissiveIntensity = this.leftSignal && this.signalBlinkOn ? 2.6 : 0;
      this.playerRig.rightSignalMat.emissiveIntensity = this.rightSignal && this.signalBlinkOn ? 2.6 : 0;

      // Headlight beam spot
      const fwd = getForwardVector(this.playerState.heading);
      this.headlightSpot.intensity = this.headlightsOn ? 11 : 0;
      this.headlightSpot.position.set(
        this.playerState.x + fwd.x * 2.1,
        1.05,
        this.playerState.z + fwd.z * 2.1,
      );
      this.headlightSpot.target.position.set(
        this.playerState.x + fwd.x * 24,
        0.1,
        this.playerState.z + fwd.z * 24,
      );

      this.updateParticlesAndFlag(rawDt);
      this.updateCamera(rawDt, this.playerState.speed);

      this.audio.update({
        rpm: this.playerState.rpm,
        throttle: input.throttle,
        speedKmh,
        isPaused: this.gameState !== 'playing',
        isRaining: this.weather === 'rain',
        screeching: input.handbrake && speedKmh > 18,
        honking: input.honk,
      });

      if (now - this.lastHudPush >= 90) {
        this.pushHudSnapshot(false);
        this.lastHudPush = now;
      }
    } else {
      this.audio.update({
        rpm: 800,
        throttle: 0,
        speedKmh: 0,
        isPaused: true,
        isRaining: false,
        screeching: false,
        honking: false,
      });
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private pushHudSnapshot(force: boolean): void {
    if (!force && this.disposed) return;
    const spec = VEHICLE_SPECS[this.playerId];
    const headingDeg = (((-this.playerState.heading * 180) / Math.PI) % 360 + 360) % 360;
    this.callbacks.onHudUpdate({
      speedKmh: Math.round(Math.abs(this.playerState.speed) * 3.6),
      rpm: Math.round(this.playerState.rpm),
      gear: this.playerState.gear,
      gearLabel: formatGearLabel(this.playerState.gear, this.transmission),
      transmission: this.transmission,
      fuelPct: Math.round((this.playerState.fuel / spec.fuelCapacity) * 100),
      tempC: Math.round(this.playerState.tempC),
      healthPct: Math.round(this.playerState.health),
      headlightsOn: this.headlightsOn,
      leftSignal: this.leftSignal,
      rightSignal: this.rightSignal,
      handbrakeOn: this.keys.has('Space') || this.touchInput.handbrake,
      nearFuelStation: this.nearFuelStation,
      isRefueling: this.playerState.isRefueling,
      collisionFlash: this.collisionFlash,
      streetNameAr: this.hudStreetName,
      headingDeg,
      distanceKm: this.playerState.distanceMeters / 1000,
      playerX: this.playerState.x,
      playerZ: this.playerState.z,
      cameraMode: this.cameraMode,
      timeOfDayHours: this.timeOfDayHours,
      weather: this.weather,
      muted: this.audio.isMuted(),
      trafficPositions: this.trafficAgents.map((a) => ({
        x: a.x,
        z: a.z,
        heading: a.heading,
        kind: a.kind,
      })),
      isTouchDevice: this.isTouchDevice,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver.disconnect();
    this.playerRig?.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
