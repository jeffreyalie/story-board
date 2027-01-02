import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AnimationStatus,
  CameraPresetId,
  PlayerHudState,
  PlayerMode,
  RecordedClipInfo,
  RecordingQuality,
  RecordingSettings,
  RecordingStatus,
  SceneConfig,
  SceneMode,
  TimelineState,
} from '../types/scene';
import { StreetAmbientAudio } from './audio';
import {
  buildCafeInteriorScene,
  CAFE_DEPTH,
  CAFE_LENGTH,
  CAFE_WORLD_ORIGIN,
  CafeInteriorResult,
} from './cafeInterior/CafeInteriorScene';
import { createSceneMaterials, SceneMaterials } from './materials';
import { buildMetropolitanBuildings, BuildingsResult } from './models/buildings';
import {
  buildHeroCharacter,
  buildPedestrians,
  HeroCharacterController,
  PedestriansController,
} from './models/character';
import { buildHeroCar, HeroCarResult } from './models/heroCar';
import { buildStreetAndProps, StreetPropsResult } from './models/streetProps';
import { buildActiveTraffic, TrafficController } from './models/traffic';
import { createSkyAndWeather, SkyWeatherSystem } from './skyWeather';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

interface RelativeCameraPreset {
  posOffset: THREE.Vector3;
  targetOffset: THREE.Vector3;
  followHeading?: boolean;
}

// Every preset angle is defined relative to the active follow subject (character on foot or car while driving)
const RELATIVE_PRESETS: Record<Exclude<CameraPresetId, 'custom'>, RelativeCameraPreset> = {
  // Signature establishing 3/4 view framing subject, car, café, and avenue
  hero: {
    posOffset: new THREE.Vector3(6.6, 2.55, 8.8),
    targetOffset: new THREE.Vector3(-0.4, 1.35, -0.4),
  },
  // Flattering close portrait angle centered on character or driver cabin
  portrait: {
    posOffset: new THREE.Vector3(0.95, 1.62, 2.85),
    targetOffset: new THREE.Vector3(0, 1.15, 0),
  },
  // Low automotive chase / side-detail view
  car: {
    posOffset: new THREE.Vector3(4.0, 1.25, 4.9),
    targetOffset: new THREE.Vector3(0, 0.85, 0),
  },
  // Chase / low street perspective down the avenue behind the subject
  street: {
    posOffset: new THREE.Vector3(0.35, 2.55, -7.8),
    targetOffset: new THREE.Vector3(0, 1.35, 5.5),
    followHeading: true,
  },
  // Cozy sidewalk/terrace view looking across at the subject
  cafe: {
    posOffset: new THREE.Vector3(-4.8, 1.85, 6.8),
    targetOffset: new THREE.Vector3(0.4, 1.25, -0.5),
  },
  // Elevated architectural overview tracking the subject down the block
  aerial: {
    posOffset: new THREE.Vector3(18.0, 18.0, 22.0),
    targetOffset: new THREE.Vector3(0, 1.0, 0),
  },
};

const QUALITY_BITRATES: Record<RecordingQuality, number> = {
  standard: 4_000_000,
  high: 8_000_000,
  cinema: 14_000_000,
};

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function pickBestMimeType(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  const candidates: { mimeType: string; ext: string }[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function groundHeightAt(x: number): number {
  return Math.abs(x) > 7.45 ? 0.16 : 0.0;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

interface AnimationKeyframe {
  t: number;
  sceneMode: SceneMode;
  playerMode: PlayerMode;
  charPos: [number, number, number];
  charRotY: number;
  charWalkSpeed: number;
  charSeated: boolean;
  charSteerInput: number;
  charAnimTime: number;
  carPos: [number, number, number];
  carRotY: number;
  carSteerAngle: number;
  carWheelSpin: number;
  carBraking: boolean;
  leftDoorAmount: number;
  rightDoorAmount: number;
  cafeDoorAmount: number;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  camFov: number;
}

export interface EngineCallbacks {
  onTimeTick?: (hour: number) => void;
  onRecordingTick?: (elapsedSec: number) => void;
  onRecordingStatus?: (status: RecordingStatus) => void;
  onRecordingComplete?: (clip: RecordedClipInfo | null) => void;
  onTimelineTick?: (state: TimelineState) => void;
  onPlayerHud?: (state: PlayerHudState) => void;
  onContextLost?: (lost: boolean) => void;
  onOrbitCancelled?: () => void;
  onCustomAngle?: () => void;
}

export class MetropolitanScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private textures: ProceduralTextureSet;
  private materials: SceneMaterials;
  private skyWeather: SkyWeatherSystem;
  private buildings: BuildingsResult;
  private cafeInterior: CafeInteriorResult;
  private street: StreetPropsResult;
  private heroCar: HeroCarResult;
  private heroChar: HeroCharacterController;
  private pedestrians: PedestriansController;
  private traffic: TrafficController;
  private audio: StreetAmbientAudio;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private cafeWarmLight: THREE.PointLight;
  private streetWarmLight: THREE.PointLight;
  private fog: THREE.FogExp2;

  private config: SceneConfig;
  private callbacks: EngineCallbacks;

  // Player & Vehicle State Machine
  private sceneMode: SceneMode = 'outside';
  private playerMode: PlayerMode = 'walking';
  private activeDoorSide: 'left' | 'right' = 'right';
  private leftDoorAmount = 0;
  private rightDoorAmount = 0;
  private leftDoorPinnedOpen = false;
  private rightDoorPinnedOpen = false;
  private cafeDoorTargetOpen = false;
  private cafeDoorAmount = 0;
  private nearCafeDoor = false;
  private transitionTimer = 0;
  private charWalkSpeed = 0;
  private carSpeed = 0; // signed m/s (+forward, -reverse)
  private carSteerAngle = 0;
  private carWheelSpin = 0;
  private carIsBraking = false;
  private nearCar = true;
  private virtualInput = { forward: 0, turn: 0 };

  // Animation-Only Recording & Timeline State
  private keyframes: AnimationKeyframe[] = [];
  private timelineStatus: AnimationStatus = 'idle';
  private timelineTime = 0;
  private timelineDuration = 10;
  private trimStart = 0;
  private trimEnd = 10;
  private timelineRecordedDuration = 0;
  private isExportingTimeline = false;
  private lastTimelineEmitTime = 0;
  private lastSampleTime = -1;
  private freeOverrideChar = false;
  private freeOverrideCam = false;

  // Camera & Follow State
  private activePreset: CameraPresetId = 'hero';
  private presetTransitionAlpha = 0; // >0 while lerping into a newly selected preset
  private orbitProgressRad = 0;
  private orbitPingPongDir: 1 | -1 = 1;
  private handheldPhase = 0;
  private lastFollowPos = new THREE.Vector3(-7.95, 0.16, 1.55);
  private userOrbitedSincePreset = false;
  private customPosOffset = new THREE.Vector3(6.6, 2.55, 8.8);
  private customTargetOffset = new THREE.Vector3(-0.4, 1.35, -0.4);
  private isUserDraggingControls = false;
  private pendingCustomSwitch = false;
  private didMoveDuringControls = false;
  private orbitSettleTimer = 0;
  private readonly _controlsStartCamPos = new THREE.Vector3();
  private readonly _controlsStartTarget = new THREE.Vector3();
  private readonly _customArm = new THREE.Vector3();

  private keys = new Set<string>();
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastReportedHour = -1;
  private lastHudReportTime = 0;

  // Pre-allocated scratch math helpers (zero GC inside animation loop)
  private readonly _subjectPos = new THREE.Vector3();
  private readonly _subjectDelta = new THREE.Vector3();
  private readonly _goalCamPos = new THREE.Vector3();
  private readonly _goalTarget = new THREE.Vector3();
  private readonly _rotOffset = new THREE.Vector3();
  private readonly _rotTarget = new THREE.Vector3();
  private readonly _seatWorld = new THREE.Vector3();
  private readonly _entryWorld = new THREE.Vector3();
  private readonly _entryStart = new THREE.Vector3();
  private readonly _upAxis = new THREE.Vector3(0, 1, 0);
  private readonly _baseCamOffset = new THREE.Vector3();
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  // MediaRecorder video capture state
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private recordStream: MediaStream | null = null;
  private recordStatus: RecordingStatus = 'idle';
  private recordStartMs = 0;
  private recordAccumulatedMs = 0;
  private recordTimerId = 0;
  private recordMime = { mimeType: 'video/webm', ext: 'webm' };
  private stopResolver: ((clip: RecordedClipInfo | null) => void) | null = null;

  constructor(container: HTMLElement, initialConfig: SceneConfig, callbacks: EngineCallbacks = {}) {
    this.container = container;
    this.config = structuredClone(initialConfig);
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xbdd8ee, 0.0052);
    this.scene.fog = this.fog;

    // Studio PBR environment reflections via RoomEnvironment (zero external HDR 404s)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(initialConfig.camera.fov, width / height, 0.15, 320);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.minPolarAngle = 0.12;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 68;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.addEventListener('start', this.onControlsStart);
    this.controls.addEventListener('change', this.onControlsChange);
    this.controls.addEventListener('end', this.onControlsEnd);

    // Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xa8d0f5, 0x5e554a, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 2.2);
    this.sunLight.position.set(22, 26, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    // Focused practical night lights near Café Lumière
    this.cafeWarmLight = new THREE.PointLight(0xffb963, 4.0, 24, 1.5);
    this.cafeWarmLight.position.set(-11.8, 3.8, 1.5);
    this.scene.add(this.cafeWarmLight);

    this.streetWarmLight = new THREE.PointLight(0xffcc88, 2.8, 22, 1.5);
    this.streetWarmLight.position.set(-6.5, 5.2, 13.5);
    this.scene.add(this.streetWarmLight);

    // Build Procedural Assets & World
    this.textures = createProceduralTextures(this.renderer);
    this.materials = createSceneMaterials(this.textures, this.isSoftwareGl);
    this.skyWeather = createSkyAndWeather(this.textures);
    this.scene.add(this.skyWeather.group);

    this.street = buildStreetAndProps(this.textures, this.materials);
    this.scene.add(this.street.group);

    this.buildings = buildMetropolitanBuildings(this.textures, this.materials);
    this.scene.add(this.buildings.group);

    // Modular Café Lumière Interior Scene (order counter, barista, furniture, hinged door)
    this.cafeInterior = buildCafeInteriorScene(this.renderer, this.materials);
    this.scene.add(this.cafeInterior.group);

    // Hero Car parked cleanly beside West curb outside Café Lumière
    this.heroCar = buildHeroCar(this.textures, this.materials, initialConfig.character.carColor);
    this.heroCar.group.position.set(-5.85, 0, 1.2);
    this.heroCar.group.rotation.y = 0; // Facing +Z along southbound curb lane
    this.scene.add(this.heroCar.group);

    // Main Character standing on the raised West sidewalk right beside their car
    this.heroChar = buildHeroCharacter(this.materials, initialConfig.character);
    this.heroChar.group.position.set(-7.95, 0.16, 1.55);
    this.heroChar.group.rotation.y = 1.25; // Facing slightly toward avenue & camera
    this.scene.add(this.heroChar.group);

    this.getActiveSubjectPosition(this.lastFollowPos);

    // Position initial Hero camera right behind establishing shot framing character, car, and café
    this.camera.position.copy(this.lastFollowPos).add(RELATIVE_PRESETS.hero.posOffset);
    this.controls.target.copy(this.lastFollowPos).add(RELATIVE_PRESETS.hero.targetOffset);
    this.controls.update();
    this.captureCustomAngle();

    // Pedestrians & Active Traffic
    this.pedestrians = buildPedestrians(this.materials);
    this.pedestrians.setCount(initialConfig.pedestrianCount);
    this.scene.add(this.pedestrians.group);

    this.traffic = buildActiveTraffic(this.materials);
    this.traffic.setCount(initialConfig.trafficCount);
    this.scene.add(this.traffic.group);

    // Optional procedural city ambient audio
    this.audio = new StreetAmbientAudio();
    this.audio.setEnabled(initialConfig.ambientAudio, initialConfig.weather);

    // Event Listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.stepSimulation(0.016);
    this.lastTime = performance.now();
    this.tick();
  }

  private captureCustomAngle() {
    this.getActiveSubjectPosition(this._subjectPos);
    this.customPosOffset.subVectors(this.camera.position, this._subjectPos);
    this.customTargetOffset.subVectors(this.controls.target, this._subjectPos);
  }

  private switchToCustomAngle() {
    if (!this.isExportingTimeline && (this.timelineStatus === 'paused' || this.timelineStatus === 'record_paused')) {
      this.freeOverrideCam = true;
    }
    this.presetTransitionAlpha = 0;
    this.userOrbitedSincePreset = true;
    this.orbitProgressRad = 0;
    this.orbitPingPongDir = 1;
    this.captureCustomAngle();
    if (this.activePreset !== 'custom') {
      this.activePreset = 'custom';
      this.callbacks.onCustomAngle?.();
    }
  }

  private onControlsStart = () => {
    this.isUserDraggingControls = true;
    this.pendingCustomSwitch = true;
    this.didMoveDuringControls = false;
    this._controlsStartCamPos.copy(this.camera.position);
    this._controlsStartTarget.copy(this.controls.target);
  };

  private onControlsChange = () => {
    if (!this.isUserDraggingControls || !this.pendingCustomSwitch) return;
    const camMoved = this.camera.position.distanceTo(this._controlsStartCamPos);
    const tgtMoved = this.controls.target.distanceTo(this._controlsStartTarget);
    if (camMoved > 0.025 || tgtMoved > 0.025) {
      this.didMoveDuringControls = true;
      this.pendingCustomSwitch = false;
      this.switchToCustomAngle();
    }
  };

  private onControlsEnd = () => {
    this.isUserDraggingControls = false;
    this.pendingCustomSwitch = false;
    if (this.didMoveDuringControls) {
      this.captureCustomAngle();
      this.orbitProgressRad = 0;
      this.orbitPingPongDir = 1;
      this.orbitSettleTimer = 0.22;
      this.didMoveDuringControls = false;
    }
  };

  private handleWheel = () => {
    if (!this.isExportingTimeline && (this.timelineStatus === 'paused' || this.timelineStatus === 'record_paused')) {
      this.freeOverrideCam = true;
    }
    this.switchToCustomAngle();
    this.orbitSettleTimer = 0.28;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && !this.isExportingTimeline && this.timelineStatus !== 'playing') {
        this.unlockLiveCharOverride();
        this.triggerInteract();
      }
      return;
    }

    if (
      !this.isExportingTimeline &&
      this.timelineStatus !== 'playing' &&
      (e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight')
    ) {
      this.unlockLiveCharOverride();
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent) => {
    // Ignore drags (camera orbit) — only treat crisp clicks as door interactions
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointerNdc, this.camera);

    const doorHits = this._raycaster.intersectObjects(
      [this.heroCar.leftDoorPivot, this.heroCar.rightDoorPivot],
      true
    );
    if (doorHits.length > 0) {
      const side = doorHits[0].object.userData.carDoorSide as 'left' | 'right' | undefined;
      if (side) {
        this.toggleDoor(side);
      }
    }
  };

  private unlockLiveCharOverride() {
    if (!this.isExportingTimeline && (this.timelineStatus === 'paused' || this.timelineStatus === 'record_paused')) {
      this.freeOverrideChar = true;
    }
  }

  public setVirtualInput(input: { forward: number; turn: number }) {
    if (input.forward !== 0 || input.turn !== 0) {
      this.unlockLiveCharOverride();
    }
    this.virtualInput.forward = input.forward;
    this.virtualInput.turn = input.turn;
  }

  public triggerInteract() {
    this.unlockLiveCharOverride();
    if (this.playerMode === 'walking') {
      // Check Café Lumière entrance door first if character is close to it
      const doorDist = this.heroChar.group.position.distanceTo(this.cafeInterior.doorWorldPos);
      if (doorDist <= 3.1) {
        this.toggleCafeDoor();
        return;
      }
      const carDist = this.heroChar.group.position.distanceTo(this.heroCar.group.position);
      if (carDist <= 4.35) {
        this.startEnteringCar();
      }
    } else if (this.playerMode === 'driving') {
      this.startExitingCar();
    }
  }

  public toggleCafeDoor() {
    this.unlockLiveCharOverride();
    this.cafeDoorTargetOpen = !this.cafeDoorTargetOpen;
    this.emitHud(true);
  }

  public setSceneMode(mode: SceneMode) {
    if (this.sceneMode === mode) return;
    this.sceneMode = mode;
    this.userOrbitedSincePreset = false;
    this.presetTransitionAlpha = 1.0;
    this.activePreset = 'hero';

    if (mode === 'cafe') {
      // Exit car cleanly if currently driving
      if (this.playerMode !== 'walking') {
        this.playerMode = 'walking';
        this.carSpeed = 0;
        this.carSteerAngle = 0;
        this.heroCar.setBraking(false);
      }
      // Position hero character inside Café Lumière facing the barista at the order counter
      this.heroChar.group.position.set(CAFE_WORLD_ORIGIN.x - 2.6, CAFE_WORLD_ORIGIN.y, CAFE_WORLD_ORIGIN.z);
      this.heroChar.group.rotation.y = -Math.PI / 2;
      this.charWalkSpeed = 0;
      this.lastFollowPos.copy(this.heroChar.group.position);

      // Tighten OrbitControls comfortably inside Café Lumière walls & ceiling
      this.controls.minDistance = 1.4;
      this.controls.maxDistance = 8.2;

      // Immediately place camera near doorway looking past character toward barista & order counter
      this.camera.position.set(CAFE_WORLD_ORIGIN.x - 0.85, 2.25, CAFE_WORLD_ORIGIN.z + 2.85);
      this.controls.target.set(CAFE_WORLD_ORIGIN.x - 6.8, 1.45, CAFE_WORLD_ORIGIN.z - 0.2);
      this.controls.update();
    } else {
      // Restore full outdoor street camera range
      this.controls.minDistance = 2.0;
      this.controls.maxDistance = 68;

      // If character was inside Café Lumière, place them right on the sidewalk outside the door
      if (this.heroChar.group.position.x < CAFE_WORLD_ORIGIN.x + 0.4) {
        this.heroChar.group.position.set(-12.6, 0.16, CAFE_WORLD_ORIGIN.z);
        this.heroChar.group.rotation.y = Math.PI / 2;
        this.charWalkSpeed = 0;
        this.lastFollowPos.copy(this.heroChar.group.position);
      }
      this.camera.position.copy(this.heroChar.group.position).add(RELATIVE_PRESETS.hero.posOffset);
      this.controls.target.copy(this.heroChar.group.position).add(RELATIVE_PRESETS.hero.targetOffset);
      this.controls.update();
    }
    this.captureCustomAngle();
    this.orbitProgressRad = 0;
    this.orbitPingPongDir = 1;
    this.orbitSettleTimer = 0;
    this.emitHud(true);
  }

  public toggleDoor(side?: 'left' | 'right') {
    this.unlockLiveCharOverride();
    const targetSide = side ?? this.pickNearestDoorSide();
    this.activeDoorSide = targetSide;
    if (targetSide === 'left') {
      this.leftDoorPinnedOpen = !this.leftDoorPinnedOpen;
    } else {
      this.rightDoorPinnedOpen = !this.rightDoorPinnedOpen;
    }
    this.emitHud(true);
  }

  private pickNearestDoorSide(): 'left' | 'right' {
    const lPos = this.heroCar.getDoorEntryWorldPos('left', this._goalCamPos);
    const rPos = this.heroCar.getDoorEntryWorldPos('right', this._goalTarget);
    const dL = this.heroChar.group.position.distanceToSquared(lPos);
    const dR = this.heroChar.group.position.distanceToSquared(rPos);
    return dL < dR ? 'left' : 'right';
  }

  private startEnteringCar() {
    this.activeDoorSide = this.pickNearestDoorSide();
    if (this.activeDoorSide === 'left') this.leftDoorPinnedOpen = false;
    else this.rightDoorPinnedOpen = false;
    this.playerMode = 'entering';
    this.transitionTimer = 0;
    this.charWalkSpeed = 0;
    this._entryStart.copy(this.heroChar.group.position);
    this.emitHud(true);
  }

  private startExitingCar() {
    // Driver exits from the right-hand drive (-X) door onto the sidewalk
    this.activeDoorSide = 'right';
    this.rightDoorPinnedOpen = false;
    this.playerMode = 'exiting';
    this.transitionTimer = 0;
    this.carSpeed = 0;
    this.carSteerAngle = 0;
    this.heroCar.setBraking(false);
    this.emitHud(true);
  }

  public updateConfig(next: SceneConfig) {
    const prevWeather = this.config.weather;
    const prevAudio = this.config.ambientAudio;
    const prevFov = this.config.camera.fov;
    const prevOrbitEnabled = this.config.camera.orbitEnabled;
    const prevOrbitSpan = this.config.camera.orbitSpan;
    const prevOrbitDir = this.config.camera.orbitDirection;
    const prevOrbitLoop = this.config.camera.orbitLoop;
    this.config = structuredClone(next);

    this.heroChar.applyConfig(this.config.character, this.config.weather);
    this.heroCar.setPaintColor(this.config.character.carColor);
    this.pedestrians.setCount(this.config.pedestrianCount);
    this.traffic.setCount(this.config.trafficCount);

    // Reset orbit sweep when turning Orbit Tour On or modifying arc/direction/loop settings
    if (
      (this.config.camera.orbitEnabled && !prevOrbitEnabled) ||
      (this.config.camera.orbitEnabled &&
        (prevOrbitSpan !== this.config.camera.orbitSpan ||
          prevOrbitDir !== this.config.camera.orbitDirection ||
          prevOrbitLoop !== this.config.camera.orbitLoop))
    ) {
      if (this.config.camera.orbitEnabled && !prevOrbitEnabled && this.activePreset === 'custom') {
        this.captureCustomAngle();
      }
      this.orbitProgressRad = 0;
      this.orbitPingPongDir = 1;
      this.orbitSettleTimer = 0;
      if (this.activePreset !== 'custom') {
        this.userOrbitedSincePreset = false;
      }
    }

    if (prevAudio !== this.config.ambientAudio || prevWeather !== this.config.weather) {
      this.audio.setEnabled(this.config.ambientAudio, this.config.weather);
    }
    if (Math.abs(prevFov - this.config.camera.fov) > 0.05) {
      this.camera.fov = this.config.camera.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  public setCameraPreset(preset: CameraPresetId) {
    if (!this.isExportingTimeline && (this.timelineStatus === 'paused' || this.timelineStatus === 'record_paused')) {
      this.freeOverrideCam = true;
    }
    this.activePreset = preset;
    this.userOrbitedSincePreset = false;
    this.presetTransitionAlpha = 1.0;
    this.orbitSettleTimer = 0;
    // Start a fresh sweep from the selected angle (including Custom Angle) if Orbit Tour is active
    this.orbitProgressRad = 0;
    this.orbitPingPongDir = 1;
  }

  private advanceOrbitDelta(dt: number, speedScale: number): number {
    if (!this.config.camera.orbitEnabled) return 0;
    const step = dt * this.config.camera.orbitSpeed * speedScale;
    const baseDir = this.config.camera.orbitDirection === 'cw' ? -1 : 1;
    if (this.config.camera.orbitSpan === 180) {
      if (this.config.camera.orbitLoop) {
        this.orbitProgressRad += step * this.orbitPingPongDir;
        if (this.orbitProgressRad >= Math.PI) {
          this.orbitProgressRad = Math.PI;
          this.orbitPingPongDir = -1;
        } else if (this.orbitProgressRad <= 0) {
          this.orbitProgressRad = 0;
          this.orbitPingPongDir = 1;
        }
      } else {
        this.orbitProgressRad = Math.min(Math.PI, this.orbitProgressRad + step);
      }
    } else {
      this.orbitProgressRad = this.config.camera.orbitLoop
        ? (this.orbitProgressRad + step) % (Math.PI * 2)
        : Math.min(Math.PI * 2, this.orbitProgressRad + step);
    }
    return baseDir * this.orbitProgressRad;
  }

  public resetCamera() {
    this.setCameraPreset('hero');
  }

  public captureSnapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public startRecording(settings: RecordingSettings): boolean {
    if (this.recordStatus !== 'idle') return false;
    const canvas = this.renderer.domElement;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      return false;
    }

    const isTimelineExport = this.keyframes.length > 0;
    this.isExportingTimeline = isTimelineExport;
    if (isTimelineExport) {
      this.freeOverrideChar = false;
      this.freeOverrideCam = false;
      this.timelineTime = this.trimStart;
      this.timelineStatus = 'playing';
      this.applyTimelineFrame(this.trimStart, 0.016, true, true);
      this.emitTimeline(true);
    }

    const stream = canvas.captureStream(settings.fps);
    if (settings.includeAudio) {
      if (!this.config.ambientAudio) {
        this.audio.setEnabled(true, this.config.weather);
      }
      const audioTrack = this.audio.getAudioTrack();
      if (audioTrack) stream.addTrack(audioTrack);
    }

    const chosen = pickBestMimeType();
    this.recordMime = chosen;
    this.recordedChunks = [];
    this.recordStream = stream;

    const options: MediaRecorderOptions = {
      videoBitsPerSecond: QUALITY_BITRATES[settings.quality],
    };
    if (chosen.mimeType) options.mimeType = chosen.mimeType;

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch {
      recorder = new MediaRecorder(stream);
      this.recordMime = { mimeType: recorder.mimeType || 'video/webm', ext: 'webm' };
    }

    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) {
        this.recordedChunks.push(ev.data);
      }
    };

    recorder.onstop = () => {
      const durationSec = Math.max(0.1, this.getElapsedRecordMs() / 1000);
      const mimeType = this.recordMime.mimeType || 'video/webm';
      const blob = new Blob(this.recordedChunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `meridian-street-${stamp}.${this.recordMime.ext}`;

      if (this.recordStream) {
        for (const t of this.recordStream.getTracks()) {
          if (t.kind === 'video') t.stop();
        }
        this.recordStream = null;
      }

      const wasTimelineExport = this.isExportingTimeline;
      this.isExportingTimeline = false;
      if (wasTimelineExport && this.keyframes.length > 0) {
        this.timelineStatus = 'paused';
        this.timelineTime = Math.min(this.timelineTime, this.trimEnd);
        this.emitTimeline(true);
      }

      this.recorder = null;
      this.recordStatus = 'idle';
      this.clearRecordTimer();
      this.callbacks.onRecordingStatus?.('idle');
      this.callbacks.onRecordingTick?.(0);

      const clip =
        blob.size > 0 ? { url, filename, mimeType, durationSec, sizeBytes: blob.size } : null;

      if (this.stopResolver) {
        const resolve = this.stopResolver;
        this.stopResolver = null;
        resolve(clip);
      } else {
        this.callbacks.onRecordingComplete?.(clip);
      }
    };

    recorder.start(250);
    this.recorder = recorder;
    this.recordStatus = 'recording';
    this.recordAccumulatedMs = 0;
    this.recordStartMs = performance.now();
    this.callbacks.onRecordingStatus?.('recording');
    this.startRecordTimer();
    return true;
  }

  public startAnimationRecording() {
    if (this.recordStatus !== 'idle') return;
    const startAt =
      this.timelineTime >= this.timelineDuration - 0.05 ? 0 : this.timelineTime;
    this.timelineTime = startAt;
    // Preserve earlier keyframes if starting mid-timeline; start fresh at 0
    this.keyframes = startAt <= 0.01 ? [] : this.keyframes.filter((k) => k.t < startAt - 0.001);
    this.lastSampleTime = -1;
    this.freeOverrideChar = false;
    this.freeOverrideCam = false;
    this.timelineStatus = 'recording';
    this.recordKeyframe(startAt);
    this.timelineRecordedDuration =
      this.keyframes.length > 0 ? this.keyframes[this.keyframes.length - 1].t : 0;
    this.emitTimeline(true);
  }

  public pauseAnimationRecording() {
    if (this.timelineStatus !== 'recording') return;
    this.timelineRecordedDuration =
      this.keyframes.length > 0 ? this.keyframes[this.keyframes.length - 1].t : 0;
    this.timelineStatus = 'record_paused';
    this.emitTimeline(true);
  }

  public resumeAnimationRecording() {
    if (this.recordStatus !== 'idle') return;
    // Always resume recording from wherever the timeline playhead currently sits!
    const startAt = THREE.MathUtils.clamp(
      this.timelineTime,
      0,
      Math.max(0, this.timelineDuration - 0.05)
    );
    this.timelineTime = startAt;
    this.keyframes = startAt <= 0.01 ? [] : this.keyframes.filter((k) => k.t < startAt - 0.001);
    this.lastSampleTime = -1;
    this.freeOverrideChar = false;
    this.freeOverrideCam = false;
    this.timelineStatus = 'recording';
    this.recordKeyframe(startAt);
    this.timelineRecordedDuration =
      this.keyframes.length > 0 ? this.keyframes[this.keyframes.length - 1].t : 0;
    this.emitTimeline(true);
  }

  public stopAnimationRecording() {
    if (this.timelineStatus !== 'recording' && this.timelineStatus !== 'record_paused') return;
    this.recordKeyframe(this.timelineTime);
    this.timelineRecordedDuration =
      this.keyframes.length > 0 ? this.keyframes[this.keyframes.length - 1].t : 0;
    this.freeOverrideChar = false;
    this.freeOverrideCam = false;
    const hasAny = this.keyframes.length > 0;
    this.timelineStatus = hasAny ? 'paused' : 'idle';
    if (hasAny) {
      this.timelineTime = this.trimStart;
      this.applyTimelineFrame(this.trimStart, 0.016, true, true);
    }
    this.emitTimeline(true);
  }

  public playTimeline() {
    if (this.keyframes.length === 0) return;
    this.freeOverrideChar = false;
    this.freeOverrideCam = false;
    if (this.timelineTime < this.trimStart || this.timelineTime >= this.trimEnd - 0.02) {
      this.timelineTime = this.trimStart;
    }
    this.timelineStatus = 'playing';
    this.emitTimeline(true);
  }

  public pauseTimeline() {
    if (this.timelineStatus === 'playing') {
      this.timelineStatus = 'paused';
      this.emitTimeline(true);
    }
  }

  public seekTimeline(timeSec: number) {
    const clamped = THREE.MathUtils.clamp(timeSec, 0, this.timelineDuration);
    this.timelineTime = clamped;
    this.freeOverrideChar = false;
    this.freeOverrideCam = false;
    if (this.timelineStatus === 'recording') {
      // Moving the timeline manually while recording pauses so Resume starts right from here!
      this.timelineStatus = 'record_paused';
    } else if (this.timelineStatus === 'idle' && this.keyframes.length > 0) {
      this.timelineStatus = 'paused';
    }
    if (this.keyframes.length > 0) {
      this.applyTimelineFrame(clamped, 0.016, true, true);
    }
    this.emitTimeline(true);
  }

  public setTimelineDuration(seconds: number) {
    const prevDuration = this.timelineDuration;
    const clamped = THREE.MathUtils.clamp(Math.round(seconds * 10) / 10, 2, 120);
    this.timelineDuration = clamped;
    if (Math.abs(this.trimEnd - prevDuration) < 0.05 || this.trimEnd > clamped) {
      this.trimEnd = clamped;
    }
    this.trimStart = THREE.MathUtils.clamp(this.trimStart, 0, Math.max(0, this.trimEnd - 0.5));
    if (this.timelineTime > clamped) {
      this.timelineTime = clamped;
      if (this.keyframes.length > 0) {
        this.applyTimelineFrame(clamped, 0.016, true, true);
      }
    }
    this.emitTimeline(true);
  }

  public setTimelineTrim(startSec: number, endSec: number) {
    const safeStart = THREE.MathUtils.clamp(
      Math.round(startSec * 10) / 10,
      0,
      this.timelineDuration - 0.5
    );
    const safeEnd = THREE.MathUtils.clamp(
      Math.round(endSec * 10) / 10,
      safeStart + 0.5,
      this.timelineDuration
    );
    this.trimStart = safeStart;
    this.trimEnd = safeEnd;
    if (this.timelineTime < safeStart) {
      this.timelineTime = safeStart;
      if (this.keyframes.length > 0) {
        this.applyTimelineFrame(safeStart, 0.016, true, true);
      }
    } else if (this.timelineTime > safeEnd) {
      this.timelineTime = safeEnd;
      if (this.keyframes.length > 0) {
        this.applyTimelineFrame(safeEnd, 0.016, true, true);
      }
    }
    this.emitTimeline(true);
  }

  public clearAnimation() {
    if (this.isExportingTimeline) return;
    this.keyframes = [];
    this.timelineStatus = 'idle';
    this.timelineTime = 0;
    this.timelineRecordedDuration = 0;
    this.lastSampleTime = -1;
    this.freeOverrideChar = false;
    this.freeOverrideCam = false;
    this.trimStart = 0;
    this.trimEnd = this.timelineDuration;
    this.getActiveSubjectPosition(this.lastFollowPos);
    this.captureCustomAngle();
    this.emitTimeline(true);
  }

  private emitTimeline(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastTimelineEmitTime < 65) return;
    this.lastTimelineEmitTime = now;
    this.callbacks.onTimelineTick?.({
      status: this.timelineStatus,
      currentTime: this.timelineTime,
      duration: this.timelineDuration,
      recordedDuration: this.timelineRecordedDuration,
      trimStart: this.trimStart,
      trimEnd: this.trimEnd,
      hasAnimation: this.keyframes.length > 0,
    });
  }

  private recordKeyframe(t: number) {
    if (this.lastSampleTime >= 0 && t - this.lastSampleTime < 0.016 && t < this.timelineDuration) {
      return;
    }
    this.lastSampleTime = t;
    const isSeated =
      this.playerMode === 'driving' ||
      (this.playerMode === 'entering' && this.transitionTimer > 0.6) ||
      (this.playerMode === 'exiting' && this.transitionTimer < 0.6);

    const cp = this.heroChar.group.position;
    const vp = this.heroCar.group.position;
    const camP = this.camera.position;
    const camT = this.controls.target;

    this.keyframes.push({
      t,
      sceneMode: this.sceneMode,
      playerMode: this.playerMode,
      charPos: [cp.x, cp.y, cp.z],
      charRotY: this.heroChar.group.rotation.y,
      charWalkSpeed: this.charWalkSpeed,
      charSeated: isSeated,
      charSteerInput: this.carSteerAngle / 0.42,
      charAnimTime: this.elapsed,
      carPos: [vp.x, vp.y, vp.z],
      carRotY: this.heroCar.group.rotation.y,
      carSteerAngle: this.carSteerAngle,
      carWheelSpin: this.carWheelSpin,
      carBraking: this.carIsBraking,
      leftDoorAmount: this.leftDoorAmount,
      rightDoorAmount: this.rightDoorAmount,
      cafeDoorAmount: this.cafeDoorAmount,
      camPos: [camP.x, camP.y, camP.z],
      camTarget: [camT.x, camT.y, camT.z],
      camFov: this.camera.fov,
    });
  }

  private applyTimelineFrame(timeSec: number, dt: number, applyChar: boolean, applyCam: boolean) {
    const frames = this.keyframes;
    if (frames.length === 0) return;

    let a = frames[0];
    let b = frames[0];
    let alpha = 0;

    if (timeSec <= frames[0].t) {
      a = b = frames[0];
    } else if (timeSec >= frames[frames.length - 1].t) {
      a = b = frames[frames.length - 1];
    } else {
      let lo = 0;
      let hi = frames.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (frames[mid].t <= timeSec) lo = mid;
        else hi = mid;
      }
      a = frames[lo];
      b = frames[hi];
      const span = b.t - a.t;
      alpha = span > 1e-5 ? (timeSec - a.t) / span : 0;
    }

    const lerp = THREE.MathUtils.lerp;

    if (applyChar) {
      if (a.sceneMode !== this.sceneMode) {
        this.sceneMode = a.sceneMode;
        this.emitHud(true);
      }
      this.playerMode = a.playerMode;

      this.heroChar.group.position.set(
        lerp(a.charPos[0], b.charPos[0], alpha),
        lerp(a.charPos[1], b.charPos[1], alpha),
        lerp(a.charPos[2], b.charPos[2], alpha)
      );
      this.heroChar.group.rotation.y = lerpAngle(a.charRotY, b.charRotY, alpha);
      this.charWalkSpeed = lerp(a.charWalkSpeed, b.charWalkSpeed, alpha);

      this.heroCar.group.position.set(
        lerp(a.carPos[0], b.carPos[0], alpha),
        lerp(a.carPos[1], b.carPos[1], alpha),
        lerp(a.carPos[2], b.carPos[2], alpha)
      );
      this.heroCar.group.rotation.y = lerpAngle(a.carRotY, b.carRotY, alpha);
      this.carSteerAngle = lerp(a.carSteerAngle, b.carSteerAngle, alpha);
      const wheelSpin = lerp(a.carWheelSpin, b.carWheelSpin, alpha);
      this.heroCar.setWheelKinematics(this.carSteerAngle, wheelSpin - this.carWheelSpin);
      this.carWheelSpin = wheelSpin;
      this.carIsBraking = a.carBraking;
      this.heroCar.setBraking(a.carBraking);

      this.leftDoorAmount = lerp(a.leftDoorAmount, b.leftDoorAmount, alpha);
      this.rightDoorAmount = lerp(a.rightDoorAmount, b.rightDoorAmount, alpha);
      this.cafeDoorAmount = lerp(a.cafeDoorAmount, b.cafeDoorAmount, alpha);
      this.heroCar.setDoorOpen('left', this.leftDoorAmount);
      this.heroCar.setDoorOpen('right', this.rightDoorAmount);
      this.cafeInterior.door.setOpen(this.cafeDoorAmount);

      const effectiveWeather =
        this.heroChar.group.position.x < CAFE_WORLD_ORIGIN.x - 0.1
          ? 'clear'
          : this.config.weather;
      const animTime = lerp(a.charAnimTime, b.charAnimTime, alpha);
      this.heroChar.update(dt, animTime, effectiveWeather, {
        walkSpeed: this.charWalkSpeed,
        seated: a.charSeated,
        steerInput: lerp(a.charSteerInput, b.charSteerInput, alpha),
      });

      this.getActiveSubjectPosition(this.lastFollowPos);
      this.emitHud(false);
    }

    if (applyCam) {
      this.camera.position.set(
        lerp(a.camPos[0], b.camPos[0], alpha),
        lerp(a.camPos[1], b.camPos[1], alpha),
        lerp(a.camPos[2], b.camPos[2], alpha)
      );
      this.controls.target.set(
        lerp(a.camTarget[0], b.camTarget[0], alpha),
        lerp(a.camTarget[1], b.camTarget[1], alpha),
        lerp(a.camTarget[2], b.camTarget[2], alpha)
      );
      const fov = lerp(a.camFov, b.camFov, alpha);
      if (Math.abs(this.camera.fov - fov) > 0.05) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.controls.target);
      this.captureCustomAngle();
    }
  }

  public pauseRecording() {
    if (this.recorder && this.recordStatus === 'recording' && this.recorder.state === 'recording') {
      this.recorder.pause();
      this.recordAccumulatedMs += performance.now() - this.recordStartMs;
      this.recordStatus = 'paused';
      if (this.isExportingTimeline && this.timelineStatus === 'playing') {
        this.timelineStatus = 'paused';
        this.emitTimeline(true);
      }
      this.callbacks.onRecordingStatus?.('paused');
    }
  }

  public resumeRecording() {
    if (this.recorder && this.recordStatus === 'paused' && this.recorder.state === 'paused') {
      this.recorder.resume();
      this.recordStartMs = performance.now();
      this.recordStatus = 'recording';
      if (this.isExportingTimeline && this.timelineStatus === 'paused') {
        this.timelineStatus = 'playing';
        this.emitTimeline(true);
      }
      this.callbacks.onRecordingStatus?.('recording');
    }
  }

  public stopRecording(): Promise<RecordedClipInfo | null> {
    if (!this.recorder || this.recordStatus === 'idle') {
      return Promise.resolve(null);
    }
    if (this.recordStatus === 'recording') {
      this.recordAccumulatedMs += performance.now() - this.recordStartMs;
      this.recordStatus = 'paused';
    }
    return new Promise((resolve) => {
      this.stopResolver = resolve;
      try {
        this.recorder?.stop();
      } catch {
        this.stopResolver = null;
        resolve(null);
      }
    });
  }

  private getElapsedRecordMs(): number {
    if (this.recordStatus === 'recording') {
      return this.recordAccumulatedMs + (performance.now() - this.recordStartMs);
    }
    return this.recordAccumulatedMs;
  }

  private startRecordTimer() {
    this.clearRecordTimer();
    this.recordTimerId = window.setInterval(() => {
      if (this.recordStatus === 'recording') {
        this.callbacks.onRecordingTick?.(this.getElapsedRecordMs() / 1000);
      }
    }, 200);
  }

  private clearRecordTimer() {
    if (this.recordTimerId) {
      window.clearInterval(this.recordTimerId);
      this.recordTimerId = 0;
    }
  }

  private getActiveSubjectPosition(out: THREE.Vector3): THREE.Vector3 {
    if (this.playerMode === 'driving' || this.playerMode === 'exiting') {
      return out.copy(this.heroCar.group.position);
    }
    return out.copy(this.heroChar.group.position);
  }

  private getActiveSubjectHeading(): number {
    if (this.playerMode === 'driving' || this.playerMode === 'exiting') {
      return this.heroCar.group.rotation.y;
    }
    return this.heroChar.group.rotation.y;
  }

  private getMovementInput(): { forward: number; turn: number; sprint: boolean } {
    let forward = this.virtualInput.forward;
    let turn = this.virtualInput.turn;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn -= 1;

    return {
      forward: THREE.MathUtils.clamp(forward, -1, 1),
      turn: THREE.MathUtils.clamp(turn, -1, 1),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
    };
  }

  private stepPlayerAndCar(dt: number) {
    const input = this.getMovementInput();
    let targetLeftDoor = this.leftDoorPinnedOpen ? 1 : 0;
    let targetRightDoor = this.rightDoorPinnedOpen ? 1 : 0;

    if (this.playerMode === 'walking') {
      // Smooth turn left / right
      this.heroChar.group.rotation.y += input.turn * 2.55 * dt;

      // Move forward / backward along character's facing vector
      const maxWalk = input.sprint ? 5.0 : 2.95;
      const desiredSpeed = input.forward * maxWalk;
      this.charWalkSpeed = THREE.MathUtils.damp(this.charWalkSpeed, desiredSpeed, 10, dt);

      if (Math.abs(this.charWalkSpeed) > 0.02) {
        const prevX = this.heroChar.group.position.x;
        const yaw = this.heroChar.group.rotation.y;
        let nx = prevX + Math.sin(yaw) * this.charWalkSpeed * dt;
        let nz = this.heroChar.group.position.z + Math.cos(yaw) * this.charWalkSpeed * dt;

        // Keep character within avenue bounds (east buildings to back of Café Lumière)
        nx = THREE.MathUtils.clamp(nx, CAFE_WORLD_ORIGIN.x - 6.0, 13.2);
        nz = THREE.MathUtils.clamp(nz, -70, 70);

        // Enforce storefront wall outside Café Lumière footprint & interactive Café Lumière door
        const clampedCafe = this.cafeInterior.clampPlayerPosition(
          nx,
          nz,
          prevX,
          this.cafeDoorAmount
        );
        nx = clampedCafe.x;
        nz = clampedCafe.z;

        // Soft wall along other west storefronts outside Café Lumière Z span
        const cafeZMin = CAFE_WORLD_ORIGIN.z - CAFE_LENGTH / 2;
        const cafeZMax = CAFE_WORLD_ORIGIN.z + CAFE_LENGTH / 2;
        if (nz < cafeZMin || nz > cafeZMax) {
          nx = Math.max(-13.2, nx);
        }

        // Soft collision envelope around parked hero car so character doesn't walk inside hood/trunk
        const carPos = this.heroCar.group.position;
        const dx = nx - carPos.x;
        const dz = nz - carPos.z;
        const cy = Math.cos(-this.heroCar.group.rotation.y);
        const sy = Math.sin(-this.heroCar.group.rotation.y);
        const localX = dx * cy - dz * sy;
        const localZ = dx * sy + dz * cy;
        if (Math.abs(localX) < 1.46 && Math.abs(localZ) < 2.9) {
          const pushX = localX >= 0 ? 1.48 : -1.48;
          const invC = Math.cos(this.heroCar.group.rotation.y);
          const invS = Math.sin(this.heroCar.group.rotation.y);
          nx = carPos.x + (pushX * invC - localZ * invS);
          nz = carPos.z + (pushX * invS + localZ * invC);
        }

        this.heroChar.group.position.x = nx;
        this.heroChar.group.position.z = nz;
      }

      // Match exact ground height (sidewalk y=0.16, cafe floor y=0.165, asphalt y=0)
      const targetY =
        this.heroChar.group.position.x < CAFE_WORLD_ORIGIN.x
          ? CAFE_WORLD_ORIGIN.y
          : groundHeightAt(this.heroChar.group.position.x);
      this.heroChar.group.position.y = THREE.MathUtils.damp(this.heroChar.group.position.y, targetY, 16, dt);

      this.nearCar = this.heroChar.group.position.distanceTo(this.heroCar.group.position) <= 4.35;
      this.nearCafeDoor = this.heroChar.group.position.distanceTo(this.cafeInterior.doorWorldPos) <= 3.1;

      // Also gently decay car speed to 0 when unoccupied
      this.carSpeed = THREE.MathUtils.damp(this.carSpeed, 0, 6, dt);
      this.heroCar.setBraking(false);
    } else if (this.playerMode === 'entering') {
      this.transitionTimer += dt;
      if (this.activeDoorSide === 'left') targetLeftDoor = 1;
      else targetRightDoor = 1;

      this.heroCar.getDoorEntryWorldPos(this.activeDoorSide, this._entryWorld);
      this.heroCar.getSeatWorldPos(this._seatWorld);

      if (this.transitionTimer < 0.42) {
        // Stage 1: Swing door open while stepping to door edge
        const t = this.transitionTimer / 0.42;
        this.heroChar.group.position.lerpVectors(this._entryStart, this._entryWorld, t);
        this.heroChar.group.position.y = THREE.MathUtils.lerp(
          this._entryStart.y,
          groundHeightAt(this._entryWorld.x),
          t
        );
        this.charWalkSpeed = 1.6;
      } else if (this.transitionTimer < 0.98) {
        // Stage 2: Sit smoothly inside the driver leather seat
        const t = (this.transitionTimer - 0.42) / 0.56;
        const ease = t * t * (3 - 2 * t);
        this.heroChar.group.position.lerpVectors(this._entryWorld, this._seatWorld, ease);
        this.heroChar.group.rotation.y = this.heroCar.group.rotation.y;
        this.charWalkSpeed = 0;
      } else {
        // Stage 3: Close door behind driver
        targetLeftDoor = 0;
        targetRightDoor = 0;
        this.heroChar.group.position.copy(this._seatWorld);
        this.heroChar.group.rotation.y = this.heroCar.group.rotation.y;
        if (this.transitionTimer >= 1.38) {
          this.playerMode = 'driving';
          this.emitHud(true);
        }
      }
    } else if (this.playerMode === 'driving') {
      // Acceleration, braking & reverse physics
      const accel = input.forward > 0 ? 11.5 : input.forward < 0 ? 14.0 : 0;
      const isBraking = (input.forward < 0 && this.carSpeed > 0.4) || (input.forward === 0 && Math.abs(this.carSpeed) < 0.2);

      if (input.forward > 0) {
        this.carSpeed = Math.min(18.5, this.carSpeed + accel * input.forward * dt);
      } else if (input.forward < 0) {
        this.carSpeed = Math.max(-6.8, this.carSpeed + accel * input.forward * dt);
      } else {
        this.carSpeed = THREE.MathUtils.damp(this.carSpeed, 0, 2.6, dt);
      }

      // Smooth front wheel steering
      const desiredSteer = input.turn * 0.42;
      this.carSteerAngle = THREE.MathUtils.damp(this.carSteerAngle, desiredSteer, 8.0, dt);

      // Rotate vehicle proportional to speed (bicycle steering approximation)
      if (Math.abs(this.carSpeed) > 0.15) {
        const turnRate = (this.carSpeed / 3.1) * Math.tan(this.carSteerAngle) * 1.15;
        this.heroCar.group.rotation.y += turnRate * dt;
      }

      // Move vehicle along its heading
      const yaw = this.heroCar.group.rotation.y;
      let cx = this.heroCar.group.position.x + Math.sin(yaw) * this.carSpeed * dt;
      let cz = this.heroCar.group.position.z + Math.cos(yaw) * this.carSpeed * dt;

      // Keep car cleanly inside asphalt avenue between curbs
      if (cx < -6.35 || cx > 6.35) {
        cx = THREE.MathUtils.clamp(cx, -6.35, 6.35);
        this.carSpeed *= 0.65;
      }
      if (cz < -70 || cz > 70) {
        cz = THREE.MathUtils.clamp(cz, -70, 70);
        this.carSpeed *= 0.3;
      }

      this.heroCar.group.position.x = cx;
      this.heroCar.group.position.z = cz;

      // Wheel spin + steering visuals + brake lights
      const wheelSpinDelta = (this.carSpeed * dt) / 0.414;
      this.carWheelSpin += wheelSpinDelta;
      this.heroCar.setWheelKinematics(this.carSteerAngle, wheelSpinDelta);
      this.carIsBraking = isBraking && Math.abs(this.carSpeed) > 0.1;
      this.heroCar.setBraking(this.carIsBraking);

      // Keep seated character glued to driver seat inside moving car
      this.heroCar.getSeatWorldPos(this._seatWorld);
      this.heroChar.group.position.copy(this._seatWorld);
      this.heroChar.group.rotation.y = this.heroCar.group.rotation.y;
    } else if (this.playerMode === 'exiting') {
      this.transitionTimer += dt;
      this.heroCar.getSeatWorldPos(this._seatWorld);
      this.heroCar.getDoorEntryWorldPos(this.activeDoorSide, this._entryWorld);

      if (this.transitionTimer < 0.42) {
        targetLeftDoor = this.activeDoorSide === 'left' ? 1 : 0;
        targetRightDoor = this.activeDoorSide === 'right' ? 1 : 0;
        this.heroChar.group.position.copy(this._seatWorld);
        this.heroChar.group.rotation.y = this.heroCar.group.rotation.y;
      } else if (this.transitionTimer < 0.96) {
        targetLeftDoor = this.activeDoorSide === 'left' ? 1 : 0;
        targetRightDoor = this.activeDoorSide === 'right' ? 1 : 0;
        const t = (this.transitionTimer - 0.42) / 0.54;
        const ease = t * t * (3 - 2 * t);
        this.heroChar.group.position.lerpVectors(this._seatWorld, this._entryWorld, ease);
        this.heroChar.group.position.y = THREE.MathUtils.lerp(
          this._seatWorld.y,
          groundHeightAt(this._entryWorld.x),
          ease
        );
        this.heroChar.group.rotation.y = this.heroCar.group.rotation.y + (this.activeDoorSide === 'right' ? -1.1 : 1.1) * ease;
      } else {
        targetLeftDoor = 0;
        targetRightDoor = 0;
        this.heroChar.group.position.x = THREE.MathUtils.clamp(this._entryWorld.x, -13.0, 13.0);
        this.heroChar.group.position.y = groundHeightAt(this.heroChar.group.position.x);
        this.heroChar.group.position.z = this._entryWorld.z;
        if (this.transitionTimer >= 1.32) {
          this.playerMode = 'walking';
          this.nearCar = true;
          this.emitHud(true);
        }
      }
    }

    // Smoothly animate hinged car doors and Café Lumière entrance door
    this.leftDoorAmount = THREE.MathUtils.damp(this.leftDoorAmount, targetLeftDoor, 7.5, dt);
    this.rightDoorAmount = THREE.MathUtils.damp(this.rightDoorAmount, targetRightDoor, 7.5, dt);
    this.heroCar.setDoorOpen('left', this.leftDoorAmount);
    this.heroCar.setDoorOpen('right', this.rightDoorAmount);

    this.cafeDoorAmount = THREE.MathUtils.damp(
      this.cafeDoorAmount,
      this.cafeDoorTargetOpen ? 1 : 0,
      7.0,
      dt
    );
    this.cafeInterior.door.setOpen(this.cafeDoorAmount);

    // Animate character rig with exact walk/seat/steer state
    const isSeated =
      this.playerMode === 'driving' ||
      (this.playerMode === 'entering' && this.transitionTimer > 0.6) ||
      (this.playerMode === 'exiting' && this.transitionTimer < 0.6);

    // Lower umbrella automatically when stepping inside Café Lumière
    const effectiveWeather =
      this.heroChar.group.position.x < CAFE_WORLD_ORIGIN.x - 0.1
        ? 'clear'
        : this.config.weather;

    this.heroChar.update(dt, this.elapsed, effectiveWeather, {
      walkSpeed: this.charWalkSpeed,
      seated: isSeated,
      steerInput: this.carSteerAngle / 0.42,
    });

    this.emitHud(false);
  }

  private emitHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudReportTime < 120) return;
    this.lastHudReportTime = now;
    this.callbacks.onPlayerHud?.({
      mode: this.playerMode,
      sceneMode: this.sceneMode,
      nearCar: this.nearCar,
      doorOpen: this.leftDoorAmount > 0.25 || this.rightDoorAmount > 0.25,
      leftDoorOpen: this.leftDoorAmount > 0.25,
      rightDoorOpen: this.rightDoorAmount > 0.25,
      nearCafeDoor: this.nearCafeDoor,
      cafeDoorOpen: this.cafeDoorAmount > 0.25,
      speedKmh: Math.round(Math.abs(this.carSpeed) * 3.6),
    });
  }

  private stepCamera(dt: number) {
    this.getActiveSubjectPosition(this._subjectPos);
    const subjectHeading = this.getActiveSubjectHeading();

    // Exact displacement of follow subject this frame
    this._subjectDelta.subVectors(this._subjectPos, this.lastFollowPos);
    this.lastFollowPos.copy(this._subjectPos);

    // Countdown short damping settle window after user finishes dragging or scrolling
    if (this.orbitSettleTimer > 0 && !this.isUserDraggingControls) {
      this.orbitSettleTimer = Math.max(0, this.orbitSettleTimer - dt);
    }

    const userControlling = this.isUserDraggingControls || this.orbitSettleTimer > 0;

    // Keep camera tracking the moving character/car & drive orbit tour on all angles (including Custom Angle)
    if (userControlling) {
      if (this.config.camera.followTarget) {
        this.camera.position.add(this._subjectDelta);
        this.controls.target.add(this._subjectDelta);
      }
      this.controls.update();
      if (this.activePreset === 'custom') {
        this.captureCustomAngle();
      }
    } else if (this.config.camera.followTarget || this.config.camera.orbitEnabled) {
      if (this.activePreset === 'custom') {
        if (this.config.camera.orbitEnabled) {
          const speedScale = this.sceneMode === 'cafe' ? 0.5 : 0.65;
          const orbitDelta = this.advanceOrbitDelta(dt, speedScale);
          // Rotate camera arm around the user's exact framed target point
          this._customArm.subVectors(this.customPosOffset, this.customTargetOffset);
          this._customArm.applyAxisAngle(this._upAxis, orbitDelta);
          this._goalTarget.copy(this._subjectPos).add(this.customTargetOffset);
          this._goalCamPos.copy(this._goalTarget).add(this._customArm);
          if (this.sceneMode === 'cafe') {
            this._goalCamPos.x = THREE.MathUtils.clamp(
              this._goalCamPos.x,
              CAFE_WORLD_ORIGIN.x - CAFE_DEPTH + 0.9,
              CAFE_WORLD_ORIGIN.x - 0.5
            );
            this._goalCamPos.z = THREE.MathUtils.clamp(
              this._goalCamPos.z,
              CAFE_WORLD_ORIGIN.z - CAFE_LENGTH / 2 + 0.85,
              CAFE_WORLD_ORIGIN.z + CAFE_LENGTH / 2 - 0.85
            );
            this._goalCamPos.y = THREE.MathUtils.clamp(this._goalCamPos.y, 0.9, 3.75);
          } else {
            this._goalCamPos.y = Math.max(0.85, this._goalCamPos.y);
          }
          const k = 1 - Math.exp(-6.0 * dt);
          this.camera.position.lerp(this._goalCamPos, k);
          this.controls.target.lerp(this._goalTarget, k);
        } else if (this.presetTransitionAlpha > 0) {
          // Returning smoothly to saved Custom Angle when clicking the Custom Angle button
          this._goalTarget.copy(this._subjectPos).add(this.customTargetOffset);
          this._goalCamPos.copy(this._subjectPos).add(this.customPosOffset);
          const k = 1 - Math.exp(-4.8 * dt);
          this.camera.position.lerp(this._goalCamPos, k);
          this.controls.target.lerp(this._goalTarget, k);
          if (this.camera.position.distanceTo(this._goalCamPos) < 0.08) {
            this.presetTransitionAlpha = 0;
          }
        } else {
          // Keep user's custom angle locked onto the moving subject when follow is active
          if (this.config.camera.followTarget) {
            this.camera.position.add(this._subjectDelta);
            this.controls.target.add(this._subjectDelta);
          }
          this.captureCustomAngle();
        }
      } else if (this.sceneMode === 'cafe') {
        // Dedicated interior camera framing inside Café Lumière (keeps clear of walls & ceiling)
        if (!this.userOrbitedSincePreset || this.config.camera.orbitEnabled) {
          const orbitDelta = this.advanceOrbitDelta(dt, 0.5);
          if (this.activePreset === 'portrait') {
            this._rotOffset.set(1.5, 1.55, 1.6);
            this._goalTarget.set(this._subjectPos.x, 1.25, this._subjectPos.z);
          } else if (this.activePreset === 'cafe') {
            // View from behind counter looking out through transparent glass windows to street
            this._rotOffset.set(0.0, 1.85, -2.6);
            this._goalTarget.set(CAFE_WORLD_ORIGIN.x + 2.2, 1.35, CAFE_WORLD_ORIGIN.z + 0.4);
          } else if (this.activePreset === 'aerial') {
            this._rotOffset.set(3.2, 3.4, 3.6);
            this._goalTarget.set(CAFE_WORLD_ORIGIN.x - 6.2, 1.15, CAFE_WORLD_ORIGIN.z - 0.2);
          } else if (this.activePreset === 'street') {
            this._rotOffset.set(0.25, 1.7, -2.5).applyAxisAngle(this._upAxis, subjectHeading);
            this._goalTarget.set(this._subjectPos.x, 1.25, this._subjectPos.z);
          } else {
            // Hero / Car interior establishing angle: frames hero, barista, counter, pastries & glass windows
            this._rotOffset.set(1.75, 2.0, 2.7);
            this._goalTarget.set(CAFE_WORLD_ORIGIN.x - 6.8, 1.38, CAFE_WORLD_ORIGIN.z - 0.2);
          }

          if (orbitDelta !== 0) {
            this._rotOffset.applyAxisAngle(this._upAxis, orbitDelta);
            if (this.activePreset === 'cafe') {
              this._goalTarget.set(this._subjectPos.x, 1.3, this._subjectPos.z);
            }
          }

          if (this.activePreset === 'cafe' && orbitDelta === 0) {
            this._goalCamPos.set(
              CAFE_WORLD_ORIGIN.x - 7.1,
              2.0,
              CAFE_WORLD_ORIGIN.z - 2.6
            );
          } else if (this.activePreset === 'aerial' && orbitDelta === 0) {
            this._goalCamPos.set(
              CAFE_WORLD_ORIGIN.x - 1.2,
              3.6,
              CAFE_WORLD_ORIGIN.z + 4.8
            );
          } else {
            this._goalCamPos.copy(this._subjectPos).add(this._rotOffset);
          }

          this._goalCamPos.x = THREE.MathUtils.clamp(
            this._goalCamPos.x,
            CAFE_WORLD_ORIGIN.x - CAFE_DEPTH + 0.9,
            CAFE_WORLD_ORIGIN.x - 0.5
          );
          this._goalCamPos.z = THREE.MathUtils.clamp(
            this._goalCamPos.z,
            CAFE_WORLD_ORIGIN.z - CAFE_LENGTH / 2 + 0.85,
            CAFE_WORLD_ORIGIN.z + CAFE_LENGTH / 2 - 0.85
          );
          this._goalCamPos.y = THREE.MathUtils.clamp(this._goalCamPos.y, 0.9, 3.75);

          const k = 1 - Math.exp(-4.6 * dt);
          this.camera.position.lerp(this._goalCamPos, k);
          this.controls.target.lerp(this._goalTarget, k);
          if (this.presetTransitionAlpha > 0 && this.camera.position.distanceTo(this._goalCamPos) < 0.08) {
            this.presetTransitionAlpha = 0;
          }
        } else {
          this.camera.position.add(this._subjectDelta);
          this.controls.target.add(this._subjectDelta);
        }
      } else {
        const preset = RELATIVE_PRESETS[this.activePreset];
        if (!this.userOrbitedSincePreset || this.config.camera.orbitEnabled) {
          const orbitDelta = this.advanceOrbitDelta(dt, 0.65);

          // Base angle offset (including heading-aligned chase cam on Street view)
          if (preset.followHeading) {
            this._rotOffset.copy(preset.posOffset).applyAxisAngle(this._upAxis, subjectHeading);
            this._rotTarget.copy(preset.targetOffset).applyAxisAngle(this._upAxis, subjectHeading);
          } else {
            this._rotOffset.copy(preset.posOffset);
            this._rotTarget.copy(preset.targetOffset);
          }

          // Orbit Tour rotates smoothly around the subject at ANY selected camera angle's radius & height!
          if (orbitDelta !== 0) {
            this._rotOffset.applyAxisAngle(this._upAxis, orbitDelta);
            this._rotTarget.set(0, Math.min(1.45, Math.max(0.95, preset.targetOffset.y)), 0);
          }

          this._goalCamPos.copy(this._subjectPos).add(this._rotOffset);
          this._goalTarget.copy(this._subjectPos).add(this._rotTarget);
          // Clamp slightly above ground & keep clear of west/east walls when hero is outdoors
          this._goalCamPos.y = Math.max(0.85, this._goalCamPos.y);
          if (!this.config.camera.orbitEnabled && this._subjectPos.x >= CAFE_WORLD_ORIGIN.x) {
            this._goalCamPos.x = THREE.MathUtils.clamp(this._goalCamPos.x, -13.6, 13.6);
          }

          const smoothK = this.presetTransitionAlpha > 0 ? 4.8 : 5.6;
          const k = 1 - Math.exp(-smoothK * dt);
          this.camera.position.lerp(this._goalCamPos, k);
          this.controls.target.lerp(this._goalTarget, k);

          if (this.presetTransitionAlpha > 0 && this.camera.position.distanceTo(this._goalCamPos) < 0.08) {
            this.presetTransitionAlpha = 0;
          }
        } else {
          // User manually orbited around subject: keep their custom angle locked onto the moving subject!
          this.camera.position.add(this._subjectDelta);
          this.controls.target.add(this._subjectDelta);
        }
      }
      this.controls.update();
    } else {
      this.controls.update();
    }

    // Keep camera inside Café Lumière bounds when in café scene mode
    if (this.sceneMode === 'cafe') {
      this.camera.position.x = THREE.MathUtils.clamp(
        this.camera.position.x,
        CAFE_WORLD_ORIGIN.x - CAFE_DEPTH + 0.65,
        CAFE_WORLD_ORIGIN.x - 0.45
      );
      this.camera.position.z = THREE.MathUtils.clamp(
        this.camera.position.z,
        CAFE_WORLD_ORIGIN.z - CAFE_LENGTH / 2 + 0.65,
        CAFE_WORLD_ORIGIN.z + CAFE_LENGTH / 2 - 0.65
      );
      this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 0.78, 3.85);
    } else if (this.camera.position.y < 0.75) {
      this.camera.position.y = 0.75;
    }

    // Optional subtle handheld camera breathing when filming
    if (this.config.camera.handheld) {
      this.handheldPhase += dt;
      this._baseCamOffset.set(
        Math.sin(this.handheldPhase * 1.3) * 0.008,
        Math.cos(this.handheldPhase * 0.9) * 0.007,
        0
      );
      this.camera.position.add(this._baseCamOffset);
    }
  }

  private stepSimulation(dt: number) {
    this.elapsed += dt;

    // Optional automatic day/night cycle
    if (this.config.autoCycleTime) {
      this.config.timeOfDay = (this.config.timeOfDay + dt * 0.38) % 24;
      if (Math.abs(this.config.timeOfDay - this.lastReportedHour) > 0.04) {
        this.lastReportedHour = this.config.timeOfDay;
        this.callbacks.onTimeTick?.(this.config.timeOfDay);
      }
    }

    const isPlaying = this.timelineStatus === 'playing';
    const isPausedLike =
      this.timelineStatus === 'paused' || this.timelineStatus === 'record_paused';

    if (isPlaying) {
      this.timelineTime = Math.min(this.trimEnd, this.timelineTime + dt);
      this.emitTimeline(false);
    } else if (this.timelineStatus === 'recording') {
      this.timelineTime = Math.min(this.timelineDuration, this.timelineTime + dt);
    }

    const useCharTrack =
      this.keyframes.length > 0 && (isPlaying || (isPausedLike && !this.freeOverrideChar));
    const useCamTrack =
      this.keyframes.length > 0 && (isPlaying || (isPausedLike && !this.freeOverrideCam));

    if (useCharTrack) {
      this.applyTimelineFrame(this.timelineTime, dt, true, false);
    } else {
      // Move player & car first so camera & traffic react immediately
      this.stepPlayerAndCar(dt);
    }

    // Move focused sunlight shadow frustum softly with player so shadows stay crisp down the avenue
    const sunAnchorX = this.heroCar.group.position.x * 0.2;
    const sunAnchorZ = this.heroCar.group.position.z;
    this.sunLight.target.position.set(sunAnchorX, 0, sunAnchorZ);
    this.sunLight.target.updateMatrixWorld();

    // Dynamic sky & lighting solver
    const light = this.skyWeather.update(dt, this.elapsed, this.config.timeOfDay, this.config.weather);
    this.fog.color.copy(light.horizonColor);
    this.fog.density = light.fogDensity;

    this.sunLight.position.copy(light.sunDir).multiplyScalar(48).add(this.sunLight.target.position);
    this.sunLight.color.copy(light.sunColor);
    this.sunLight.intensity = light.sunIntensity;

    this.hemiLight.color.copy(light.hemiSky);
    this.hemiLight.groundColor.copy(light.hemiGround);
    this.hemiLight.intensity = light.hemiIntensity;

    this.renderer.toneMappingExposure = light.exposure;

    // Practical lights & emissive surfaces react to night / fog / rain
    const night = light.nightFactor;
    const wetBoost = this.config.weather === 'rain' ? 1 : 0;
    const fogBoost = this.config.weather === 'fog' ? 0.55 : 0;
    const vehicleLightLv = Math.max(night, wetBoost * 0.55, fogBoost);

    this.materials.lampBulb.emissiveIntensity = 0.25 + night * 2.6 + fogBoost * 0.9;
    this.materials.lampHaloMat.opacity = Math.min(0.68, night * 0.55 + fogBoost * 0.35);
    this.materials.cafeInteriorGlow.emissiveIntensity = 0.35 + night * 1.15;
    this.materials.shopInteriorWarm.emissiveIntensity = 0.25 + night * 0.95;
    this.materials.shopInteriorCool.emissiveIntensity = 0.22 + night * 0.85;
    this.buildings.stringLights.emissiveIntensity = 0.4 + night * 2.4;

    this.cafeWarmLight.intensity = 1.2 + night * 9.5;
    this.streetWarmLight.intensity = 0.6 + night * 6.5;
    this.cafeInterior.setNightFactor(night);
    this.cafeInterior.update(dt, this.elapsed, this.heroChar.group.position);

    for (const bm of this.materials.buildingWindowMats) {
      bm.emissiveIntensity = 0.08 + night * 1.15;
    }
    for (const sm of this.materials.signEmissiveMats) {
      sm.emissiveIntensity = 0.12 + night * 0.95;
    }

    // Wet reflective asphalt sheen during rain vs dry matte asphalt
    const targetRough = this.config.weather === 'rain' ? 0.24 : this.config.weather === 'snow' ? 0.92 : 0.88;
    const targetMetal = this.config.weather === 'rain' ? 0.38 : 0.08;
    this.materials.asphalt.roughness = THREE.MathUtils.damp(this.materials.asphalt.roughness, targetRough, 2.5, dt);
    this.materials.asphalt.metalness = THREE.MathUtils.damp(this.materials.asphalt.metalness, targetMetal, 2.5, dt);

    const targetSidewalkRough = this.config.weather === 'rain' ? 0.38 : 0.82;
    this.materials.sidewalk.roughness = THREE.MathUtils.damp(this.materials.sidewalk.roughness, targetSidewalkRough, 2.5, dt);

    // Snow cap accumulation
    const targetSnowCap = this.config.weather === 'snow' ? 0.72 : 0.0;
    for (const sm of this.materials.snowCapMats) {
      sm.opacity = THREE.MathUtils.damp(sm.opacity, targetSnowCap, 1.4, dt);
    }

    // Tree canopy wind sway
    const windAmp = this.config.weather === 'rain' ? 0.045 : this.config.weather === 'cloudy' ? 0.025 : 0.014;
    for (const tc of this.street.treeCanopies) {
      tc.mesh.rotation.z = tc.baseRotZ + Math.sin(this.elapsed * 1.6 + tc.phase) * windAmp;
    }

    // Traffic signals, vehicles (yielding for player car), pedestrians
    const signalPhase = this.street.updateTrafficLights(this.elapsed);
    this.traffic.update(dt, this.config.trafficSpeed, signalPhase, vehicleLightLv, this.heroCar.group.position);
    this.heroCar.setLightLevel(vehicleLightLv);
    this.materials.headlightMat.emissiveIntensity = 0.45 + vehicleLightLv * 2.8;
    this.materials.taillightMat.emissiveIntensity = 0.5 + vehicleLightLv * 2.2;

    this.pedestrians.update(dt, this.elapsed, this.config.weather);

    // Apply recorded camera OR live camera controls
    if (useCamTrack) {
      this.applyTimelineFrame(this.timelineTime, dt, false, true);
    } else {
      this.stepCamera(dt);
    }

    if (this.timelineStatus === 'recording') {
      this.recordKeyframe(this.timelineTime);
      this.timelineRecordedDuration =
        this.keyframes.length > 0 ? this.keyframes[this.keyframes.length - 1].t : 0;
      this.emitTimeline(false);
      if (this.timelineTime >= this.timelineDuration) {
        this.stopAnimationRecording();
      }
    } else if (isPlaying && this.timelineTime >= this.trimEnd) {
      this.timelineStatus = 'paused';
      this.emitTimeline(true);
      if (this.isExportingTimeline && this.recorder && this.recordStatus === 'recording') {
        try {
          this.recorder.stop();
        } catch {
          this.isExportingTimeline = false;
        }
      }
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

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
    this.clearRecordTimer();

    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // ignore
      }
    }

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);

    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.removeEventListener('change', this.onControlsChange);
    this.controls.removeEventListener('end', this.onControlsEnd);
    this.controls.dispose();

    this.skyWeather.dispose();
    this.buildings.dispose();
    this.cafeInterior.dispose();
    this.street.dispose();
    this.heroCar.dispose();
    this.heroChar.dispose();
    this.pedestrians.dispose();
    this.traffic.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.audio.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
