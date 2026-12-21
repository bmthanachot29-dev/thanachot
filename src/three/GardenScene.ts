import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FarmState, InspectTarget, ZoneId } from '../types/farm';
import { ZONE_ORDER } from '../data/seedData';
import { getMoistureMeta, getZoneAverageMoisture } from '../utils/farmHelpers';
import {
  createBackdropTree,
  createControlBoxModel,
  createMoistureSensorModel,
  createPerimeterFence,
  createPlantModel,
  createSolenoidValve,
  createSprinklerModel,
  createWaterPumpModel,
  createWaterTankModel,
  createWeatherStationModel,
  getZoneColorHex,
} from './models';
import {
  createGrassTexture,
  createSoilTexture,
  createStoneTexture,
  createTankGaugeTexture,
  createWaterFlowTexture,
  createWoodTexture,
} from './textures';

export type CameraPreset = 'isometric' | 'top' | 'pump' | 'reset';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  moisture: number;
  name: string;
  zoneId: ZoneId;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  isometric: { pos: [14.5, 11.5, 15.2], target: [0, 0.8, 0] },
  top: { pos: [0.1, 21.5, 3.2], target: [0, 0, 0] },
  pump: { pos: [5.4, 4.4, -1.8], target: [0, 1.5, -6.5] },
  reset: { pos: [14.5, 11.5, 15.2], target: [0, 0.8, 0] },
};

const _vec3 = new THREE.Vector3();
const _targetColor = new THREE.Color();
const _drySoilColor = new THREE.Color(0xc59a72);
const _wetSoilColor = new THREE.Color(0x523925);

interface SprayParticleSystem {
  points: THREE.Points;
  velocities: Float32Array;
  origin: THREE.Vector3;
  ages: Float32Array;
  maxAges: Float32Array;
  zoneId: ZoneId;
}

interface PipeFlowMesh {
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  zoneId: ZoneId | 'MAIN';
}

export class GardenSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private clickableObjects: THREE.Object3D[] = [];
  private pointerDownPos = { x: 0, y: 0 };

  // Dynamic references
  private tankWaterMesh!: THREE.Mesh;
  private pumpImpeller!: THREE.Group;
  private pumpLedMat!: THREE.MeshStandardMaterial;
  private espScreenMat!: THREE.MeshBasicMaterial;
  private soilMaterials = new Map<ZoneId, THREE.MeshStandardMaterial>();
  private valveCapMats = new Map<ZoneId, THREE.MeshStandardMaterial>();
  private sensorLedMats = new Map<ZoneId, THREE.MeshStandardMaterial>();
  private sprinklers: { zoneId: ZoneId; head: THREE.Group }[] = [];
  private spraySystems: SprayParticleSystem[] = [];
  private pipeFlows: PipeFlowMesh[] = [];
  private plantGroups = new Map<string, { group: THREE.Group; basePhase: number; worldPos: THREE.Vector3 }>();
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private selectionRing!: THREE.Mesh;
  private mainPipeMat!: THREE.MeshStandardMaterial;

  // Transition state
  private transitionGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private latestState: FarmState;
  private onSelect: (target: InspectTarget | null) => void;
  private onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  private showXrayPipes = false;
  private labelEmitAccumulator = 0;
  private selectedTarget: InspectTarget | null = null;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialState: FarmState,
    onSelect: (target: InspectTarget | null) => void,
    onLabelsUpdate: (labels: ProjectedLabel[]) => void
  ) {
    this.container = container;
    this.latestState = initialState;
    this.onSelect = onSelect;
    this.onLabelsUpdate = onLabelsUpdate;

    // Detect software WebGL safely via GPU renderer string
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

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    // Scene & atmospheric sky horizon
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xddeee8);
    this.scene.fog = new THREE.Fog(0xddeee8, 28, 72);

    // Procedural RoomEnvironment reflections for metals/water
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 120);
    this.camera.position.set(...CAMERA_PRESETS.isometric.pos);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.isometric.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 36;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.addEventListener('start', () => {
      this.transitionGoal = null;
    });
    this.controls.update();

    this.setupLights();
    this.buildGardenWorld(initialState);
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  private setupLights() {
    // Cool sky / warm earth hemisphere fill
    const hemi = new THREE.HemisphereLight(0xd9f2ff, 0x5c6e46, 0.92);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    // Warm sunlight key light
    const sun = new THREE.DirectionalLight(0xfff4d6, 1.85);
    sun.position.set(14, 22, 12);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 55;
    sun.shadow.camera.left = -15;
    sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 15;
    sun.shadow.camera.bottom = -15;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    // Soft cool rim backlight
    const rim = new THREE.DirectionalLight(0xa5d8ff, 0.45);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);
  }

  private registerClickable(obj: THREE.Object3D, info: InspectTarget) {
    obj.traverse((child) => {
      child.userData.inspectTarget = info;
    });
    this.clickableObjects.push(obj);
  }

  private buildGardenWorld(state: FarmState) {
    const grassTex = createGrassTexture();
    const soilTex = createSoilTexture();
    const woodTex = createWoodTexture();
    const stoneTex = createStoneTexture();
    const gaugeTex = createTankGaugeTexture();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    grassTex.anisotropy = maxAniso;
    soilTex.anisotropy = maxAniso;
    woodTex.anisotropy = maxAniso;
    gaugeTex.anisotropy = maxAniso;

    // 1. Extended outdoor lawn terrain (no floating box void)
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(56, 48),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Slight manicured farm terrace base under the 4 beds
    const terrace = new THREE.Mesh(
      new THREE.BoxGeometry(20.5, 0.08, 15.8),
      new THREE.MeshStandardMaterial({ color: 0x6ea05b, roughness: 0.92 })
    );
    terrace.position.set(0, 0.04, -0.35);
    terrace.receiveShadow = true;
    this.scene.add(terrace);

    // Stepping stone pathways between zones
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.85 });
    for (let z = -6.8; z <= 6.2; z += 1.25) {
      const paver = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.85), stoneMat);
      paver.position.set(0, 0.06, z);
      paver.receiveShadow = true;
      this.scene.add(paver);
    }
    for (let x = -8.2; x <= 8.2; x += 1.3) {
      if (Math.abs(x) < 1.0) continue;
      const paver = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.3), stoneMat);
      paver.position.set(x, 0.06, -0.05);
      paver.receiveShadow = true;
      this.scene.add(paver);
    }

    // Perimeter fence & horizon trees
    const fence = createPerimeterFence(woodTex);
    this.scene.add(fence);

    const treeCoords = [
      [-14.5, -10.5],
      [-7.5, -13.5],
      [2.5, -14.2],
      [12.5, -11.8],
      [-15.2, 2.5],
      [14.8, 3.8],
      [-13.5, 11.2],
    ];
    treeCoords.forEach(([tx, tz], i) => {
      const tree = createBackdropTree(i + 1);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
    });

    // Selection highlight ring
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 28),
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.position.y = 0.42;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // 2. Build the 4 Raised Garden Beds (Zones A–D)
    const timberMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 });
    const bedHeight = 0.36;

    for (const zid of ZONE_ORDER) {
      const zConf = state.zones[zid];
      const { x, z, width, depth } = zConf.bounds;
      const bedGroup = new THREE.Group();
      bedGroup.position.set(x, 0, z);

      // Raised timber border walls
      const wallThick = 0.24;
      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(width + wallThick * 2, bedHeight, wallThick), timberMat);
      frontWall.position.set(0, bedHeight / 2 + 0.04, depth / 2 + wallThick / 2);
      frontWall.castShadow = true;
      frontWall.receiveShadow = true;
      bedGroup.add(frontWall);

      const backWall = frontWall.clone();
      backWall.position.z = -(depth / 2 + wallThick / 2);
      bedGroup.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, bedHeight, depth), timberMat);
      leftWall.position.set(-(width / 2 + wallThick / 2), bedHeight / 2 + 0.04, 0);
      leftWall.castShadow = true;
      leftWall.receiveShadow = true;
      bedGroup.add(leftWall);

      const rightWall = leftWall.clone();
      rightWall.position.x = width / 2 + wallThick / 2;
      bedGroup.add(rightWall);

      // Dynamic zone color accent cap strip along front corner
      const zoneAccent = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.45, 0.06, 0.14),
        new THREE.MeshStandardMaterial({ color: getZoneColorHex(zid), roughness: 0.35 })
      );
      zoneAccent.position.set(0, bedHeight + 0.07, depth / 2 + wallThick / 2);
      bedGroup.add(zoneAccent);

      // Soil bed surface (changes darkness with moisture!)
      const soilMat = new THREE.MeshStandardMaterial({
        map: soilTex.clone(),
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0,
      });
      if (soilMat.map) {
        soilMat.map.needsUpdate = true;
        soilMat.map.colorSpace = THREE.SRGBColorSpace;
      }
      this.soilMaterials.set(zid, soilMat);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(width, bedHeight - 0.06, depth), soilMat);
      soil.position.set(0, (bedHeight - 0.06) / 2 + 0.04, 0);
      soil.receiveShadow = true;
      bedGroup.add(soil);

      this.registerClickable(bedGroup, { type: 'zone', id: zid, zoneId: zid });
      this.scene.add(bedGroup);

      // Soil moisture sensor planted near inner corner of each bed
      const sensorObj = createMoistureSensorModel();
      const sx = x + (x < 0 ? width / 2 - 0.48 : -(width / 2 - 0.48));
      const sz = z + (z < 0 ? depth / 2 - 0.48 : -(depth / 2 - 0.48));
      sensorObj.group.position.set(sx, bedHeight - 0.02, sz);
      this.sensorLedMats.set(zid, sensorObj.ledMat);
      this.registerClickable(sensorObj.group, { type: 'sensor', id: `sensor-${zid}`, zoneId: zid });
      this.scene.add(sensorObj.group);

      // 2 Rotating Sprinkler Heads per zone
      const sprOffsets = [
        { dx: -0.05, dz: -0.95 },
        { dx: -0.05, dz: 0.95 },
      ];
      sprOffsets.forEach((off, idx) => {
        const spr = createSprinklerModel();
        spr.group.position.set(x + off.dx, bedHeight - 0.02, z + off.dz);
        this.sprinklers.push({ zoneId: zid, head: spr.head });
        this.registerClickable(spr.group, { type: 'sprinkler', id: `spr-${zid}-${idx}`, zoneId: zid });
        this.scene.add(spr.group);

        // Spray particle arc & mist system anchored at nozzle height
        const sys = this.createSpraySystem(new THREE.Vector3(x + off.dx, bedHeight + 0.68, z + off.dz), zid);
        this.spraySystems.push(sys);
        this.scene.add(sys.points);
      });
    }

    // 3. Build 16 Individual Clickable Plants
    for (const plant of state.plants) {
      const model = createPlantModel(plant.kind);
      model.position.set(plant.position.x, bedHeight - 0.02, plant.position.z);
      this.registerClickable(model, { type: 'plant', id: plant.id, zoneId: plant.zoneId });
      this.scene.add(model);
      this.plantGroups.set(plant.id, {
        group: model,
        basePhase: Math.random() * Math.PI * 2,
        worldPos: new THREE.Vector3(plant.position.x, bedHeight + 1.05, plant.position.z),
      });
    }

    // 4. Water Tank, Pump, Weather Station & ESP32 Controller along back utility strip
    const tank = createWaterTankModel(gaugeTex);
    tank.group.position.set(-2.9, 0.04, -6.7);
    this.tankWaterMesh = tank.waterMesh;
    this.registerClickable(tank.group, { type: 'tank', id: 'main-tank' });
    this.scene.add(tank.group);

    const pump = createWaterPumpModel();
    pump.group.position.set(0.0, 0.04, -6.7);
    this.pumpImpeller = pump.impeller;
    this.pumpLedMat = pump.ledMat;
    this.registerClickable(pump.group, { type: 'pump', id: 'main-pump' });
    this.scene.add(pump.group);

    const controlBox = createControlBoxModel();
    controlBox.group.position.set(2.45, 0.04, -6.7);
    this.espScreenMat = controlBox.screenMat;
    this.registerClickable(controlBox.group, { type: 'esp32', id: 'esp32-controller' });
    this.scene.add(controlBox.group);

    const weather = createWeatherStationModel();
    weather.position.set(4.8, 0.04, -6.7);
    this.registerClickable(weather, { type: 'weather', id: 'weather-dht22' });
    this.scene.add(weather);

    // 5. PVC Pipe Network with Animated Flowing Water Overlays
    this.mainPipeMat = new THREE.MeshStandardMaterial({
      color: 0xe2eef5,
      roughness: 0.32,
      metalness: 0.08,
      transparent: true,
      opacity: 1,
    });

    // Tank to Pump intake
    this.addPipeSegment(new THREE.Vector3(-1.7, 1.56, -6.7), new THREE.Vector3(-0.7, 0.6, -6.7), 0.1, 'MAIN');
    // Pump discharge up to central manifold
    this.addPipeSegment(new THREE.Vector3(0.32, 0.96, -6.7), new THREE.Vector3(0.32, 0.25, -5.65), 0.095, 'MAIN');
    // Central main header running down garden walkway between beds
    this.addPipeSegment(new THREE.Vector3(0.0, 0.24, -5.65), new THREE.Vector3(0.0, 0.24, 4.15), 0.085, 'MAIN');
    this.addPipeSegment(new THREE.Vector3(0.32, 0.24, -5.65), new THREE.Vector3(0.0, 0.24, -5.65), 0.085, 'MAIN');

    // Zone branch pipes + Solenoid valves
    const branches: { zoneId: ZoneId; z: number; targetX: number }[] = [
      { zoneId: 'A', z: -3.2, targetX: -4.45 },
      { zoneId: 'B', z: -3.2, targetX: 4.35 },
      { zoneId: 'C', z: 3.1, targetX: -4.45 },
      { zoneId: 'D', z: 3.1, targetX: 4.35 },
    ];

    for (const br of branches) {
      // Tee manifold to bed edge
      this.addPipeSegment(new THREE.Vector3(0, 0.24, br.z), new THREE.Vector3(br.targetX, 0.36, br.z), 0.068, br.zoneId);
      // Intra-bed riser feed connecting the 2 sprinklers
      this.addPipeSegment(new THREE.Vector3(br.targetX, 0.38, br.z - 0.95), new THREE.Vector3(br.targetX, 0.38, br.z + 0.95), 0.052, br.zoneId);

      // Solenoid valve placed along branch pipe right outside bed edge
      const valve = createSolenoidValve(getZoneColorHex(br.zoneId));
      valve.group.position.set(br.targetX < 0 ? -0.92 : 0.92, 0.34, br.z);
      this.valveCapMats.set(br.zoneId, valve.capMat);
      this.registerClickable(valve.group, { type: 'zone', id: br.zoneId, zoneId: br.zoneId });
      this.scene.add(valve.group);
    }

    // 6. Rain particle overlay for Rainy scenario simulation
    this.buildRainSystem();
  }

  private addPipeSegment(start: THREE.Vector3, end: THREE.Vector3, radius: number, zoneId: ZoneId | 'MAIN') {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);

    const pipeGeo = new THREE.CylinderGeometry(radius, radius, len, 12);
    const pipe = new THREE.Mesh(pipeGeo, this.mainPipeMat);
    pipe.position.copy(mid);
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    pipe.castShadow = true;
    this.scene.add(pipe);

    // Inner animated water flow ribbon/cylinder (visible when active)
    const flowTex = createWaterFlowTexture();
    const flowMat = new THREE.MeshBasicMaterial({
      map: flowTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const flowMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.12, len * 0.99, 10, 1, true),
      flowMat
    );
    flowMesh.position.copy(mid);
    flowMesh.quaternion.copy(pipe.quaternion);
    flowMesh.renderOrder = 3;
    this.scene.add(flowMesh);

    this.pipeFlows.push({ material: flowMat, texture: flowTex, zoneId });
  }

  private createSpraySystem(origin: THREE.Vector3, zoneId: ZoneId): SprayParticleSystem {
    const count = 130;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const ages = new Float32Array(count);
    const maxAges = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;
      ages[i] = Math.random();
      maxAges[i] = 0.55 + Math.random() * 0.45;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 1.6;
      velocities[i * 3] = Math.cos(angle) * speed;
      velocities[i * 3 + 1] = 1.7 + Math.random() * 1.4;
      velocities[i * 3 + 2] = Math.sin(angle) * speed;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    points.visible = false;
    points.frustumCulled = false;

    return { points, velocities, origin, ages, maxAges, zoneId };
  }

  private buildRainSystem() {
    const count = 420;
    this.rainPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 26;
      this.rainPositions[i * 3 + 1] = Math.random() * 14;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.12,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, true);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 6) return; // Was dragging orbit camera

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, true);
    if (hits.length > 0) {
      const target = hits[0].object.userData.inspectTarget as InspectTarget | undefined;
      if (target) {
        this.selectedTarget = target;
        this.onSelect(target);
        return;
      }
    }
    this.selectedTarget = null;
    this.selectionRing.visible = false;
    this.onSelect(null);
  };

  public updateState(state: FarmState) {
    this.latestState = state;
  }

  public setSelectedTarget(target: InspectTarget | null) {
    this.selectedTarget = target;
    if (!target) {
      this.selectionRing.visible = false;
    }
  }

  public setXrayPipes(enabled: boolean) {
    this.showXrayPipes = enabled;
    this.mainPipeMat.opacity = enabled ? 0.32 : 1;
  }

  public setCameraPreset(preset: CameraPreset) {
    const cfg = CAMERA_PRESETS[preset];
    this.transitionGoal = {
      pos: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  }

  public zoomBy(factor: number) {
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(nextLen);
    this.transitionGoal = {
      pos: new THREE.Vector3().copy(this.controls.target).add(offset),
      target: this.controls.target.clone(),
    };
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    const st = this.latestState;

    // 1. Smooth damped camera preset transitions
    if (this.transitionGoal) {
      const k = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.transitionGoal.pos, k);
      this.controls.target.lerp(this.transitionGoal.target, k);
      if (this.camera.position.distanceTo(this.transitionGoal.pos) < 0.08) {
        this.transitionGoal = null;
      }
    }
    this.controls.update();

    // 2. Dynamic tank water level
    const tankRatio = Math.max(0.02, Math.min(1, st.tankWaterL / Math.max(1, st.settings.tankCapacityL)));
    this.tankWaterMesh.scale.y = THREE.MathUtils.lerp(this.tankWaterMesh.scale.y, tankRatio * 2.26, 0.12);
    const wMat = this.tankWaterMesh.material as THREE.MeshStandardMaterial;
    if (tankRatio <= st.settings.tankMinProtectPct / 100) {
      wMat.color.setHex(0xef4444);
    } else if (tankRatio <= 0.35) {
      wMat.color.setHex(0xf59e0b);
    } else {
      wMat.color.setHex(0x0ea5e9);
    }

    // 3. Pump impeller & LED
    if (st.pumpOn && !st.emergencyLocked) {
      this.pumpImpeller.rotation.x += dt * 11;
      this.pumpLedMat.color.setHex(0x22c55e);
      this.pumpLedMat.emissive.setHex(0x16a34a);
      this.pumpLedMat.emissiveIntensity = 1.2;
      this.espScreenMat.color.setHex(0x0284c7);
    } else if (st.emergencyLocked) {
      this.pumpLedMat.color.setHex(0xef4444);
      this.pumpLedMat.emissive.setHex(0xdc2626);
      this.pumpLedMat.emissiveIntensity = 1.1;
      this.espScreenMat.color.setHex(0x7f1d1d);
    } else {
      this.pumpLedMat.color.setHex(0x64748b);
      this.pumpLedMat.emissiveIntensity = 0;
      this.espScreenMat.color.setHex(0x0f172a);
    }

    // 4. Soil moisture darkening, valve indicator & sensor LEDs
    for (const zid of ZONE_ORDER) {
      const zConf = st.zones[zid];
      const avg = getZoneAverageMoisture(st.plants, zid);
      const soilMat = this.soilMaterials.get(zid);
      if (soilMat) {
        _targetColor.copy(_drySoilColor).lerp(_wetSoilColor, THREE.MathUtils.clamp(avg / 100, 0, 1));
        soilMat.color.lerp(_targetColor, 0.08);
      }
      const capMat = this.valveCapMats.get(zid);
      if (capMat) {
        capMat.emissiveIntensity = zConf.valveOpen && st.pumpOn ? 0.85 : 0;
      }
      const sLed = this.sensorLedMats.get(zid);
      if (sLed) {
        const meta = getMoistureMeta(avg);
        sLed.color.setHex(meta.hexInt);
        sLed.emissive.setHex(meta.hexInt);
        sLed.emissiveIntensity = 0.85;
      }
    }

    // 5. Pipe flow animation
    for (const pf of this.pipeFlows) {
      const active =
        st.pumpOn &&
        !st.emergencyLocked &&
        (pf.zoneId === 'MAIN' || st.zones[pf.zoneId].valveOpen);
      if (active) {
        pf.material.opacity = this.showXrayPipes ? 0.92 : 0.62;
        pf.texture.offset.x -= dt * 2.2;
      } else {
        pf.material.opacity = 0;
      }
    }

    // 6. Rotating sprinklers & spray droplet arcs
    for (const spr of this.sprinklers) {
      if (st.pumpOn && !st.emergencyLocked && st.zones[spr.zoneId].valveOpen) {
        spr.head.rotation.y += dt * 4.8;
      }
    }
    for (const sys of this.spraySystems) {
      const active = st.pumpOn && !st.emergencyLocked && st.zones[sys.zoneId].valveOpen;
      sys.points.visible = active;
      if (active) {
        const attr = sys.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const count = sys.ages.length;
        for (let i = 0; i < count; i++) {
          sys.ages[i] += dt;
          if (sys.ages[i] >= sys.maxAges[i]) {
            sys.ages[i] = 0;
            const ang = elapsed * 4.8 + (i % 2 === 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.45;
            const spd = 1.9 + Math.random() * 1.1;
            sys.velocities[i * 3] = Math.cos(ang) * spd;
            sys.velocities[i * 3 + 1] = 1.45 + Math.random() * 0.95;
            sys.velocities[i * 3 + 2] = Math.sin(ang) * spd;
            arr[i * 3] = sys.origin.x;
            arr[i * 3 + 1] = sys.origin.y;
            arr[i * 3 + 2] = sys.origin.z;
          } else {
            const t = sys.ages[i];
            arr[i * 3] = sys.origin.x + sys.velocities[i * 3] * t;
            arr[i * 3 + 1] = sys.origin.y + sys.velocities[i * 3 + 1] * t - 3.6 * t * t;
            arr[i * 3 + 2] = sys.origin.z + sys.velocities[i * 3 + 2] * t;
          }
        }
        attr.needsUpdate = true;
      }
    }

    // 7. Gentle foliage sway in breeze & rain droplets
    const windStrength = st.settings.rainActive ? 0.045 : 0.016;
    this.plantGroups.forEach(({ group, basePhase }) => {
      group.rotation.z = Math.sin(elapsed * 1.6 + basePhase) * windStrength;
    });

    this.rainPoints.visible = st.settings.rainActive;
    if (st.settings.rainActive) {
      const attr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= dt * 16;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 13 + Math.random() * 3;
        }
      }
      attr.needsUpdate = true;
    }

    // 8. Selection ring placement
    if (this.selectedTarget?.type === 'plant') {
      const pg = this.plantGroups.get(this.selectedTarget.id);
      if (pg) {
        this.selectionRing.visible = true;
        this.selectionRing.position.set(pg.group.position.x, 0.42, pg.group.position.z);
        this.selectionRing.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.06);
      }
    } else {
      this.selectionRing.visible = false;
    }

    this.renderer.render(this.scene, this.camera);

    // 9. Throttled projection of plant moisture labels to DOM (~15fps)
    this.labelEmitAccumulator += dt;
    if (this.labelEmitAccumulator >= 0.065) {
      this.labelEmitAccumulator = 0;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      const labels: ProjectedLabel[] = [];
      for (const p of st.plants) {
        const pg = this.plantGroups.get(p.id);
        if (!pg) continue;
        _vec3.copy(pg.worldPos).project(this.camera);
        const visible = _vec3.z < 1 && _vec3.x >= -1.05 && _vec3.x <= 1.05 && _vec3.y >= -1.05 && _vec3.y <= 1.05;
        labels.push({
          id: p.id,
          x: (_vec3.x * 0.5 + 0.5) * w,
          y: (-_vec3.y * 0.5 + 0.5) * h,
          visible,
          moisture: Math.round(p.moisture),
          name: p.name,
          zoneId: p.zoneId,
        });
      }
      this.onLabelsUpdate(labels);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
