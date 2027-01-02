export type WeatherMode = 'clear' | 'cloudy' | 'rain' | 'fog' | 'snow';

export type CameraPresetId = 'hero' | 'portrait' | 'car' | 'street' | 'cafe' | 'aerial' | 'custom';

export type RecordingQuality = 'standard' | 'high' | 'cinema';

export type RecordingStatus = 'idle' | 'recording' | 'paused';

export type AnimationStatus = 'idle' | 'recording' | 'record_paused' | 'playing' | 'paused';

export interface TimelineState {
  status: AnimationStatus;
  currentTime: number;
  duration: number;
  recordedDuration: number;
  trimStart: number;
  trimEnd: number;
  hasAnimation: boolean;
}

export const DEFAULT_TIMELINE_STATE: TimelineState = {
  status: 'idle',
  currentTime: 0,
  duration: 10,
  recordedDuration: 0,
  trimStart: 0,
  trimEnd: 10,
  hasAnimation: false,
};

export type SceneMode = 'outside' | 'cafe';

export type PlayerMode = 'walking' | 'entering' | 'driving' | 'exiting';

export interface PlayerHudState {
  mode: PlayerMode;
  sceneMode: SceneMode;
  nearCar: boolean;
  doorOpen: boolean;
  leftDoorOpen: boolean;
  rightDoorOpen: boolean;
  nearCafeDoor: boolean;
  cafeDoorOpen: boolean;
  speedKmh: number;
}

export type OrbitSpan = 180 | 360;

export type OrbitDirection = 'cw' | 'ccw';

export interface CameraSettings {
  fov: number; // 28..75
  orbitEnabled: boolean;
  orbitSpeed: number; // 0.1..1.5
  orbitSpan: OrbitSpan;
  orbitDirection: OrbitDirection;
  orbitLoop: boolean;
  handheld: boolean;
  followTarget: boolean;
}

export interface RecordingSettings {
  fps: 30 | 60;
  quality: RecordingQuality;
  includeAudio: boolean;
}

export type OutfitStyle = 'trench' | 'bomber' | 'blazer' | 'hoodie';

export type HairStyle = 'short' | 'swept' | 'bob' | 'cap';

export type AccessoryId = 'none' | 'sunglasses' | 'coffee' | 'phone' | 'umbrella';

export type CharacterAnimationId =
  | 'idle'
  | 'wave'
  | 'phone'
  | 'coffee'
  | 'stretch'
  | 'lookaround'
  | 'celebrate';

export interface CharacterConfig {
  outfitStyle: OutfitStyle;
  topColor: string;
  innerColor: string;
  pantsColor: string;
  shoeColor: string;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  accessory: AccessoryId;
  animation: CharacterAnimationId;
  carColor: string;
}

export interface SceneConfig {
  timeOfDay: number; // 0..24
  weather: WeatherMode;
  autoCycleTime: boolean;
  trafficSpeed: number; // 0.3..1.8
  pedestrianCount: number; // 0..10
  trafficCount: number; // 0..10
  character: CharacterConfig;
  ambientAudio: boolean;
  camera: CameraSettings;
  recording: RecordingSettings;
}

export interface RecordedClipInfo {
  url: string;
  filename: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
}

export const DEFAULT_CHARACTER: CharacterConfig = {
  outfitStyle: 'trench',
  topColor: '#b58d63',
  innerColor: '#1f2937',
  pantsColor: '#232830',
  shoeColor: '#e5e7eb',
  skinTone: '#d6a47c',
  hairStyle: 'swept',
  hairColor: '#261c16',
  accessory: 'coffee',
  animation: 'idle',
  carColor: '#1b2b3d',
};

export const DEFAULT_SCENE_CONFIG: SceneConfig = {
  timeOfDay: 17.6, // Warm late afternoon / early golden hour for dramatic first impression
  weather: 'clear',
  autoCycleTime: false,
  trafficSpeed: 1.0,
  pedestrianCount: 10,
  trafficCount: 10,
  character: DEFAULT_CHARACTER,
  ambientAudio: false,
  camera: {
    fov: 46,
    orbitEnabled: false,
    orbitSpeed: 0.45,
    orbitSpan: 360,
    orbitDirection: 'cw',
    orbitLoop: true,
    handheld: false,
    followTarget: true,
  },
  recording: {
    fps: 30,
    quality: 'high',
    includeAudio: false,
  },
};

export const TIME_PRESETS: { id: string; label: string; hour: number }[] = [
  { id: 'dawn', label: 'Dawn', hour: 6.4 },
  { id: 'day', label: 'Day', hour: 13.0 },
  { id: 'golden', label: 'Golden', hour: 17.8 },
  { id: 'night', label: 'Night', hour: 22.0 },
];

export const WEATHER_OPTIONS: { id: WeatherMode; label: string }[] = [
  { id: 'clear', label: 'Clear' },
  { id: 'cloudy', label: 'Cloudy' },
  { id: 'rain', label: 'Rain' },
  { id: 'fog', label: 'Fog' },
  { id: 'snow', label: 'Snow' },
];

export const CAMERA_PRESETS: { id: CameraPresetId; label: string; key: string }[] = [
  { id: 'hero', label: 'Hero', key: '1' },
  { id: 'portrait', label: 'Character', key: '2' },
  { id: 'car', label: 'Car Detail', key: '3' },
  { id: 'street', label: 'Street', key: '4' },
  { id: 'cafe', label: 'Café', key: '5' },
  { id: 'aerial', label: 'Aerial', key: '6' },
  { id: 'custom', label: 'Custom Angle', key: '7' },
];

export const OUTFIT_OPTIONS: { id: OutfitStyle; label: string }[] = [
  { id: 'trench', label: 'Trench Coat' },
  { id: 'blazer', label: 'Blazer' },
  { id: 'bomber', label: 'Bomber' },
  { id: 'hoodie', label: 'Hoodie' },
];

export const HAIR_OPTIONS: { id: HairStyle; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'swept', label: 'Swept' },
  { id: 'bob', label: 'Bob' },
  { id: 'cap', label: 'Cap' },
];

export const ACCESSORY_OPTIONS: { id: AccessoryId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'sunglasses', label: 'Shades' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'phone', label: 'Phone' },
  { id: 'umbrella', label: 'Umbrella' },
];

export const ANIMATION_OPTIONS: { id: CharacterAnimationId; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'wave', label: 'Wave' },
  { id: 'coffee', label: 'Sip Coffee' },
  { id: 'phone', label: 'Check Phone' },
  { id: 'lookaround', label: 'Look Around' },
  { id: 'stretch', label: 'Stretch' },
  { id: 'celebrate', label: 'Celebrate' },
];

export const TOP_COLORS = [
  { hex: '#b58d63', label: 'Camel' },
  { hex: '#262b33', label: 'Charcoal' },
  { hex: '#1e3d34', label: 'Forest' },
  { hex: '#6e2329', label: 'Burgundy' },
  { hex: '#1f3352', label: 'Navy' },
  { hex: '#d8d2c7', label: 'Stone' },
  { hex: '#4a553f', label: 'Olive' },
  { hex: '#b4532a', label: 'Rust' },
];

export const PANTS_COLORS = [
  { hex: '#232830', label: 'Black' },
  { hex: '#2b4263', label: 'Denim' },
  { hex: '#4b5058', label: 'Slate' },
  { hex: '#8f7d65', label: 'Khaki' },
  { hex: '#c8c1b4', label: 'Cream' },
  { hex: '#3d4537', label: 'Olive' },
];

export const SHOE_COLORS = [
  { hex: '#e5e7eb', label: 'White' },
  { hex: '#1f2328', label: 'Black' },
  { hex: '#523424', label: 'Espresso' },
  { hex: '#61252a', label: 'Oxblood' },
  { hex: '#a67b51', label: 'Tan' },
];

export const SKIN_TONES = [
  { hex: '#f0cdb3', label: 'Light' },
  { hex: '#e4b898', label: 'Warm Fair' },
  { hex: '#d6a47c', label: 'Medium' },
  { hex: '#b8825a', label: 'Olive Tan' },
  { hex: '#8c5a3c', label: 'Deep Brown' },
  { hex: '#5e3b28', label: 'Rich Dark' },
];

export const HAIR_COLORS = [
  { hex: '#1c1816', label: 'Jet' },
  { hex: '#261c16', label: 'Espresso' },
  { hex: '#5e3c24', label: 'Chestnut' },
  { hex: '#9c784c', label: 'Blonde' },
  { hex: '#7c341f', label: 'Auburn' },
  { hex: '#8a8e94', label: 'Silver' },
];

export const CAR_COLORS = [
  { hex: '#1b2b3d', label: 'Midnight' },
  { hex: '#8f1d24', label: 'Crimson' },
  { hex: '#d4d8dd', label: 'Arctic' },
  { hex: '#2a332d', label: 'British Green' },
  { hex: '#2b2d30', label: 'Graphite' },
  { hex: '#c29248', label: 'Champagne' },
  { hex: '#244b78', label: 'Cobalt' },
];

export function formatClock(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
