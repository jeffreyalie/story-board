import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  CameraPresetId,
  GLB_EXPORT_OPTIONS,
  GlbExportTarget,
  PlayerHudState,
  PlayerMode,
  RecordedClipInfo,
  RecordingQuality,
  RecordingSettings,
  RecordingStatus,
  SceneConfig,
} from '../types/scene';
import { StreetAmbientAudio } from './audio';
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

// Every angle is defined relative to the active follow subject (character on foot or car while driving)
const RELATIVE_PRESETS: Record<Exclude<CameraPresetId, 'orbit'>, RelativeCameraPreset> = {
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

export interface EngineCallbacks {
  onTimeTick?: (hour: number) => void;
  onRecordingTick?: (elapsedSec: number) => void;
  onRecordingStatus?: (status: RecordingStatus) => void;
  onPlayerHud?: (state: PlayerHudState) => void;
  onContextLost?: (lost: boolean) => void;
  onPresetCancelled?: () => void;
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
  private playerMode: PlayerMode = 'walking';
  private activeDoorSide: 'left' | 'right' = 'right';
  private leftDoorAmount = 0;
  private rightDoorAmount = 0;
  private doorPinnedOpen = false;
  private transitionTimer = 0;
  private charWalkSpeed = 0;
  private carSpeed = 0; // signed m/s (+forward, -reverse)
  private carSteerAngle = 0;
  private nearCar = true;
  private virtualInput = { forward: 0, turn: 0 };

  // Camera & Follow State
  private activePreset: CameraPresetId = 'hero';
  private presetTransitionAlpha = 0; // >0 while lerping into a newly selected preset
  private orbitAngle = 0.55;
  private handheldPhase = 0;
  private lastFollowPos = new THREE.Vector3(-7.95, 0.16, 1.55);
  private userOrbitedSincePreset = false;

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
    this.street.group.name = 'Street_And_Props';
    this.scene.add(this.street.group);

    this.buildings = buildMetropolitanBuildings(this.textures, this.materials);
    this.buildings.group.name = 'Buildings_And_Cafe';
    this.scene.add(this.buildings.group);

    // Hero Car parked cleanly beside West curb outside Café Lumière
    this.heroCar = buildHeroCar(this.textures, this.materials, initialConfig.character.carColor);
    this.heroCar.group.name = 'Hero_Car';
    this.heroCar.group.position.set(-5.85, 0, 1.2);
    this.heroCar.group.rotation.y = 0; // Facing +Z along southbound curb lane
    this.scene.add(this.heroCar.group);

    // Main Character standing on the raised West sidewalk right beside their car
    this.heroChar = buildHeroCharacter(this.materials, initialConfig.character);
    this.heroChar.group.name = 'Hero_Character';
    this.heroChar.group.position.set(-7.95, 0.16, 1.55);
    this.heroChar.group.rotation.y = 1.25; // Facing slightly toward avenue & camera
    this.scene.add(this.heroChar.group);

    this.getActiveSubjectPosition(this.lastFollowPos);

    // Position initial Hero camera right behind establishing shot framing character, car, and café
    this.camera.position.copy(this.lastFollowPos).add(RELATIVE_PRESETS.hero.posOffset);
    this.controls.target.copy(this.lastFollowPos).add(RELATIVE_PRESETS.hero.targetOffset);
    this.controls.update();

    // Pedestrians & Active Traffic
    this.pedestrians = buildPedestrians(this.materials);
    this.pedestrians.group.name = 'Pedestrians';
    this.scene.add(this.pedestrians.group);

    this.traffic = buildActiveTraffic(this.materials);
    this.traffic.group.name = 'Active_Traffic';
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

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.stepSimulation(0.016);
    this.lastTime = performance.now();
    this.tick();
  }

  private onControlsStart = () => {
    this.presetTransitionAlpha = 0;
    this.userOrbitedSincePreset = true;
    if (this.activePreset === 'orbit') {
      this.activePreset = 'hero';
      this.callbacks.onPresetCancelled?.();
    }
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
      if (!e.repeat) {
        this.triggerInteract();
      }
      return;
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

  public setVirtualInput(input: { forward: number; turn: number }) {
    this.virtualInput.forward = input.forward;
    this.virtualInput.turn = input.turn;
  }

  public triggerInteract() {
    if (this.playerMode === 'walking') {
      const dist = this.heroChar.group.position.distanceTo(this.heroCar.group.position);
      if (dist <= 3.95) {
        this.startEnteringCar();
      }
    } else if (this.playerMode === 'driving') {
      this.startExitingCar();
    }
  }

  public toggleDoor() {
    if (this.playerMode === 'walking') {
      this.activeDoorSide = this.pickNearestDoorSide();
      this.doorPinnedOpen = !this.doorPinnedOpen;
      this.emitHud(true);
    }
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
    this.doorPinnedOpen = false;
    this.playerMode = 'entering';
    this.transitionTimer = 0;
    this.charWalkSpeed = 0;
    this._entryStart.copy(this.heroChar.group.position);
    this.emitHud(true);
  }

  private startExitingCar() {
    // Prefer exiting onto the sidewalk side if car is near west curb, else right side clear of traffic
    this.activeDoorSide = this.heroCar.group.position.x < -1.0 ? 'right' : 'left';
    this.doorPinnedOpen = false;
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
    this.config = structuredClone(next);

    this.heroChar.applyConfig(this.config.character, this.config.weather);
    this.heroCar.setPaintColor(this.config.character.carColor);

    if (prevAudio !== this.config.ambientAudio || prevWeather !== this.config.weather) {
      this.audio.setEnabled(this.config.ambientAudio, this.config.weather);
    }
    if (Math.abs(prevFov - this.config.camera.fov) > 0.05) {
      this.camera.fov = this.config.camera.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  public setCameraPreset(preset: CameraPresetId) {
    this.activePreset = preset;
    this.userOrbitedSincePreset = false;
    if (preset === 'orbit') {
      this.presetTransitionAlpha = 0;
      this.getActiveSubjectPosition(this._subjectPos);
      const dx = this.camera.position.x - this._subjectPos.x;
      const dz = this.camera.position.z - this._subjectPos.z;
      this.orbitAngle = Math.atan2(dx, dz);
      return;
    }
    this.presetTransitionAlpha = 1.0;
  }

  public resetCamera() {
    this.setCameraPreset('hero');
  }

  public captureSnapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public async exportGlb(
    target: GlbExportTarget
  ): Promise<{ blob: Blob; filename: string; sizeBytes: number }> {
    const exporter = new GLTFExporter();
    const meta = GLB_EXPORT_OPTIONS.find((o) => o.id === target) ?? GLB_EXPORT_OPTIONS[0];

    let input: THREE.Object3D | THREE.Object3D[];
    let recenterObj: THREE.Object3D | null = null;
    const savedPos = new THREE.Vector3();
    const savedRotY = 0;
    let prevRotY = savedRotY;

    switch (target) {
      case 'car':
        input = this.heroCar.group;
        recenterObj = this.heroCar.group;
        break;
      case 'character':
        input = this.heroChar.group;
        recenterObj = this.heroChar.group;
        break;
      case 'buildings':
        input = this.buildings.group;
        break;
      case 'street':
        input = this.street.group;
        break;
      case 'traffic':
        input = this.traffic.group;
        break;
      case 'full':
      default:
        input = [
          this.street.group,
          this.buildings.group,
          this.heroCar.group,
          this.heroChar.group,
          this.pedestrians.group,
          this.traffic.group,
        ];
        break;
    }

    // Temporarily hide non-Blender helper artifacts (sprites, additive cones, flat shadow decals)
    const hiddenItems: THREE.Object3D[] = [];
    const list = Array.isArray(input) ? input : [input];
    for (const root of list) {
      root.traverse((obj) => {
        if (!obj.visible) return;
        if (obj instanceof THREE.Sprite) {
          obj.visible = false;
          hiddenItems.push(obj);
          return;
        }
        if (obj instanceof THREE.Mesh) {
          const mat = obj.material;
          if (
            mat instanceof THREE.Material &&
            (mat.blending === THREE.AdditiveBlending ||
              (mat instanceof THREE.MeshBasicMaterial && mat.transparent && !mat.depthWrite))
          ) {
            obj.visible = false;
            hiddenItems.push(obj);
          }
        }
      });
    }

    // Place standalone asset exports cleanly at Blender world origin (0,0,0)
    if (recenterObj) {
      savedPos.copy(recenterObj.position);
      prevRotY = recenterObj.rotation.y;
      recenterObj.position.set(0, 0, 0);
      recenterObj.rotation.y = 0;
      recenterObj.updateMatrixWorld(true);
    }

    try {
      const result = await exporter.parseAsync(input, {
        binary: true,
        embedImages: true,
        onlyVisible: true,
        trs: true,
      });
      if (!(result instanceof ArrayBuffer)) {
        throw new Error('Expected binary GLB ArrayBuffer');
      }
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      return { blob, filename: meta.filename, sizeBytes: blob.size };
    } finally {
      for (const obj of hiddenItems) {
        obj.visible = true;
      }
      if (recenterObj) {
        recenterObj.position.copy(savedPos);
        recenterObj.rotation.y = prevRotY;
        recenterObj.updateMatrixWorld(true);
      }
    }
  }

  public startRecording(settings: RecordingSettings): boolean {
    if (this.recordStatus !== 'idle') return false;
    const canvas = this.renderer.domElement;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      return false;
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

      this.recorder = null;
      this.recordStatus = 'idle';
      this.clearRecordTimer();
      this.callbacks.onRecordingStatus?.('idle');
      this.callbacks.onRecordingTick?.(0);

      if (this.stopResolver) {
        const resolve = this.stopResolver;
        this.stopResolver = null;
        resolve(blob.size > 0 ? { url, filename, mimeType, durationSec, sizeBytes: blob.size } : null);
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

  public pauseRecording() {
    if (this.recorder && this.recordStatus === 'recording' && this.recorder.state === 'recording') {
      this.recorder.pause();
      this.recordAccumulatedMs += performance.now() - this.recordStartMs;
      this.recordStatus = 'paused';
      this.callbacks.onRecordingStatus?.('paused');
    }
  }

  public resumeRecording() {
    if (this.recorder && this.recordStatus === 'paused' && this.recorder.state === 'paused') {
      this.recorder.resume();
      this.recordStartMs = performance.now();
      this.recordStatus = 'recording';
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
    let targetLeftDoor = this.doorPinnedOpen && this.activeDoorSide === 'left' ? 1 : 0;
    let targetRightDoor = this.doorPinnedOpen && this.activeDoorSide === 'right' ? 1 : 0;

    if (this.playerMode === 'walking') {
      // Smooth turn left / right
      this.heroChar.group.rotation.y += input.turn * 2.55 * dt;

      // Move forward / backward along character's facing vector
      const maxWalk = input.sprint ? 5.0 : 2.95;
      const desiredSpeed = input.forward * maxWalk;
      this.charWalkSpeed = THREE.MathUtils.damp(this.charWalkSpeed, desiredSpeed, 10, dt);

      if (Math.abs(this.charWalkSpeed) > 0.02) {
        const yaw = this.heroChar.group.rotation.y;
        let nx = this.heroChar.group.position.x + Math.sin(yaw) * this.charWalkSpeed * dt;
        let nz = this.heroChar.group.position.z + Math.cos(yaw) * this.charWalkSpeed * dt;

        // Keep character safely on the avenue (avoid building walls & end fog)
        nx = THREE.MathUtils.clamp(nx, -13.2, 13.2);
        nz = THREE.MathUtils.clamp(nz, -70, 70);

        // Soft collision envelope around parked hero car so character doesn't walk inside hood/trunk
        const carPos = this.heroCar.group.position;
        const dx = nx - carPos.x;
        const dz = nz - carPos.z;
        const cy = Math.cos(-this.heroCar.group.rotation.y);
        const sy = Math.sin(-this.heroCar.group.rotation.y);
        const localX = dx * cy - dz * sy;
        const localZ = dx * sy + dz * cy;
        if (Math.abs(localX) < 1.28 && Math.abs(localZ) < 2.55) {
          const pushX = localX >= 0 ? 1.29 : -1.29;
          const invC = Math.cos(this.heroCar.group.rotation.y);
          const invS = Math.sin(this.heroCar.group.rotation.y);
          nx = carPos.x + (pushX * invC - localZ * invS);
          nz = carPos.z + (pushX * invS + localZ * invC);
        }

        this.heroChar.group.position.x = nx;
        this.heroChar.group.position.z = nz;
      }

      // Match exact ground height (sidewalk y=0.16 vs asphalt y=0)
      const targetY = groundHeightAt(this.heroChar.group.position.x);
      this.heroChar.group.position.y = THREE.MathUtils.damp(this.heroChar.group.position.y, targetY, 16, dt);

      this.nearCar = this.heroChar.group.position.distanceTo(this.heroCar.group.position) <= 3.95;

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
      this.heroCar.setWheelKinematics(this.carSteerAngle, (this.carSpeed * dt) / 0.36);
      this.heroCar.setBraking(isBraking && Math.abs(this.carSpeed) > 0.1);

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

    // Smoothly animate hinged doors
    this.leftDoorAmount = THREE.MathUtils.damp(this.leftDoorAmount, targetLeftDoor, 7.5, dt);
    this.rightDoorAmount = THREE.MathUtils.damp(this.rightDoorAmount, targetRightDoor, 7.5, dt);
    this.heroCar.setDoorOpen('left', this.leftDoorAmount);
    this.heroCar.setDoorOpen('right', this.rightDoorAmount);

    // Animate character rig with exact walk/seat/steer state
    const isSeated =
      this.playerMode === 'driving' ||
      (this.playerMode === 'entering' && this.transitionTimer > 0.6) ||
      (this.playerMode === 'exiting' && this.transitionTimer < 0.6);

    this.heroChar.update(dt, this.elapsed, this.config.weather, {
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
      nearCar: this.nearCar,
      doorOpen: this.leftDoorAmount > 0.25 || this.rightDoorAmount > 0.25,
      speedKmh: Math.round(Math.abs(this.carSpeed) * 3.6),
    });
  }

  private stepCamera(dt: number) {
    this.getActiveSubjectPosition(this._subjectPos);
    const subjectHeading = this.getActiveSubjectHeading();

    // Exact displacement of follow subject this frame
    this._subjectDelta.subVectors(this._subjectPos, this.lastFollowPos);
    this.lastFollowPos.copy(this._subjectPos);

    // Keep camera tracking the moving character/car regardless of selected viewing angle!
    if (this.config.camera.followTarget) {
      if (this.activePreset === 'orbit') {
        this.orbitAngle += dt * this.config.camera.orbitSpeed * 0.65;
        const radius = this.playerMode === 'driving' ? 10.5 : 8.5;
        this._goalCamPos.set(
          this._subjectPos.x + Math.sin(this.orbitAngle) * radius,
          this._subjectPos.y + 3.0 + Math.sin(this.orbitAngle * 1.4) * 0.75,
          this._subjectPos.z + Math.cos(this.orbitAngle) * radius
        );
        this._goalTarget.set(this._subjectPos.x, this._subjectPos.y + 1.25, this._subjectPos.z);
        this.camera.position.lerp(this._goalCamPos, 1 - Math.exp(-3.4 * dt));
        this.controls.target.lerp(this._goalTarget, 1 - Math.exp(-4.0 * dt));
      } else {
        const preset = RELATIVE_PRESETS[this.activePreset];
        if (!this.userOrbitedSincePreset) {
          // Actively track preset angle (including heading-aligned chase cam on Street view!)
          if (preset.followHeading) {
            this._rotOffset.copy(preset.posOffset).applyAxisAngle(this._upAxis, subjectHeading);
            this._rotTarget.copy(preset.targetOffset).applyAxisAngle(this._upAxis, subjectHeading);
          } else {
            this._rotOffset.copy(preset.posOffset);
            this._rotTarget.copy(preset.targetOffset);
          }
          this._goalCamPos.copy(this._subjectPos).add(this._rotOffset);
          this._goalTarget.copy(this._subjectPos).add(this._rotTarget);
          // Clamp slightly above ground & keep clear of west/east walls
          this._goalCamPos.y = Math.max(0.85, this._goalCamPos.y);
          this._goalCamPos.x = THREE.MathUtils.clamp(this._goalCamPos.x, -13.6, 13.6);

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
    }

    this.controls.update();

    // Keep camera above sidewalk level
    if (this.camera.position.y < 0.75) {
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

    // Move player & car first so camera & traffic react immediately
    this.stepPlayerAndCar(dt);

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

    // Update camera last
    this.stepCamera(dt);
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

    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();

    this.skyWeather.dispose();
    this.buildings.dispose();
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
