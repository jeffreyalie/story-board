import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Circle,
  DoorOpen,
  Download,
  Film,
  Gamepad2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Square,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACCESSORY_OPTIONS,
  ANIMATION_OPTIONS,
  CAMERA_PRESETS,
  CAR_COLORS,
  CameraPresetId,
  CharacterConfig,
  HAIR_COLORS,
  HAIR_OPTIONS,
  OUTFIT_OPTIONS,
  PANTS_COLORS,
  PlayerHudState,
  RecordedClipInfo,
  RecordingQuality,
  RecordingStatus,
  SHOE_COLORS,
  SKIN_TONES,
  SceneConfig,
  TIME_PRESETS,
  TOP_COLORS,
  WEATHER_OPTIONS,
  formatClock,
  formatDuration,
} from '../types/scene';

type DockTab = 'move' | 'environment' | 'character' | 'crowd' | 'camera' | 'record';

interface ControlDockProps {
  config: SceneConfig;
  activePreset: CameraPresetId;
  collapsed: boolean;
  playerHud: PlayerHudState;
  recordingStatus: RecordingStatus;
  recordingSeconds: number;
  lastClip: RecordedClipInfo | null;
  recordingError: string | null;
  onToggleCollapse: () => void;
  onChangeConfig: (updater: (prev: SceneConfig) => SceneConfig) => void;
  onSelectPreset: (preset: CameraPresetId) => void;
  onResetCamera: () => void;
  onInteractCar: () => void;
  onToggleDoor: (side?: 'left' | 'right') => void;
  onToggleCafeDoor: () => void;
  onVirtualInput: (input: { forward: number; turn: number }) => void;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
  onSnapshot: () => void;
  onDownloadClip: (clip: RecordedClipInfo) => void;
  onPreviewClip: (clip: RecordedClipInfo) => void;
}

function SwatchRow({
  label,
  colors,
  value,
  onSelect,
}: {
  label: string;
  colors: { hex: string; label: string }[];
  value: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-slate-400 w-12 shrink-0">{label}</span>
      <div className="flex items-center gap-1.5">
        {colors.map((c) => {
          const active = value.toLowerCase() === c.hex.toLowerCase();
          return (
            <button
              key={c.hex}
              type="button"
              title={c.label}
              aria-label={`${label} ${c.label}`}
              onClick={() => onSelect(c.hex)}
              className={`w-5 h-5 rounded-full transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                active
                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#101319] scale-105'
                  : 'ring-1 ring-white/20 hover:scale-110'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

export const ControlDock: React.FC<ControlDockProps> = ({
  config,
  activePreset,
  collapsed,
  playerHud,
  recordingStatus,
  recordingSeconds,
  lastClip,
  recordingError,
  onToggleCollapse,
  onChangeConfig,
  onSelectPreset,
  onResetCamera,
  onInteractCar,
  onToggleDoor,
  onToggleCafeDoor,
  onVirtualInput,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onSnapshot,
  onDownloadClip,
  onPreviewClip,
}) => {
  const [tab, setTab] = useState<DockTab>('move');

  const updateChar = (patch: Partial<CharacterConfig>) => {
    onChangeConfig((prev) => ({
      ...prev,
      character: { ...prev.character, ...patch },
    }));
  };

  const tabs: { id: DockTab; label: string; icon: React.ReactNode }[] = [
    { id: 'move', label: 'Controls', icon: <Gamepad2 className="w-3.5 h-3.5" /> },
    { id: 'environment', label: 'World', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'character', label: 'Character', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'crowd', label: 'People & Traffic', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'camera', label: 'Camera', icon: <Camera className="w-3.5 h-3.5" /> },
    { id: 'record', label: 'Record', icon: <Film className="w-3.5 h-3.5" /> },
  ];

  const isBusyRecording = recordingStatus !== 'idle';
  const clearInput = () => onVirtualInput({ forward: 0, turn: 0 });

  return (
    <div
      className="fixed bottom-4 left-1/2 z-20 flex flex-col items-center pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
      style={{
        width: 'min(940px, 94vw)',
        transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
      }}
    >
      {/* Attached Collapse / Expand Tab */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-medium text-slate-200 hover:text-white rounded-t-lg border border-b-0 border-white/15 cursor-pointer whitespace-nowrap transition-colors"
        style={{ backgroundColor: 'rgba(14, 17, 23, 0.90)' }}
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
            <span>Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main Dock Surface (Solid rgba, no backdrop-filter over WebGL) */}
      <div
        className="pointer-events-auto w-full rounded-xl border border-white/15 shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'rgba(14, 17, 23, 0.90)' }}
      >
        {/* Top Tab Strip */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
          <div className="flex items-center gap-1 overflow-x-auto dock-scroll">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 whitespace-nowrap shrink-0">
            <span className="font-mono-nums text-slate-200">{formatClock(config.timeOfDay)}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{config.weather}</span>
            {isBusyRecording && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums text-rose-400 font-medium">
                  {recordingStatus === 'paused' ? 'Paused ' : 'Rec '}
                  {formatDuration(recordingSeconds)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Active Tab Content */}
        <div className="px-4 py-3 dock-scroll overflow-x-auto">
          {tab === 'move' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Directional Hold Buttons for Walking / Driving */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1 whitespace-nowrap">
                  {playerHud.mode === 'driving' ? 'Drive' : 'Walk'}
                </span>
                <button
                  type="button"
                  onPointerDown={() => onVirtualInput({ forward: 0, turn: 1 })}
                  onPointerUp={clearInput}
                  onPointerLeave={clearInput}
                  onPointerCancel={clearInput}
                  aria-label="Turn Left"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/16 active:bg-amber-500 active:text-slate-950 text-slate-100 text-xs font-medium cursor-pointer select-none"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Left</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => onVirtualInput({ forward: 1, turn: 0 })}
                  onPointerUp={clearInput}
                  onPointerLeave={clearInput}
                  onPointerCancel={clearInput}
                  aria-label="Forward"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/16 active:bg-amber-500 active:text-slate-950 text-slate-100 text-xs font-medium cursor-pointer select-none"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>Forward</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => onVirtualInput({ forward: -1, turn: 0 })}
                  onPointerUp={clearInput}
                  onPointerLeave={clearInput}
                  onPointerCancel={clearInput}
                  aria-label="Back"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/16 active:bg-amber-500 active:text-slate-950 text-slate-100 text-xs font-medium cursor-pointer select-none"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => onVirtualInput({ forward: 0, turn: -1 })}
                  onPointerUp={clearInput}
                  onPointerLeave={clearInput}
                  onPointerCancel={clearInput}
                  aria-label="Turn Right"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/16 active:bg-amber-500 active:text-slate-950 text-slate-100 text-xs font-medium cursor-pointer select-none"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Right</span>
                </button>
              </div>

              {/* Car & Café Door / Enter / Exit Action */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleCafeDoor}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>{playerHud.cafeDoorOpen ? 'Close Café Door' : 'Open Café Door'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleDoor('right')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap"
                  title="Open or close right (driver) door"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>{playerHud.rightDoorOpen ? 'Close Right Door' : 'Open Right Door'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleDoor('left')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap"
                  title="Open or close left (passenger) door"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>{playerHud.leftDoorOpen ? 'Close Left Door' : 'Open Left Door'}</span>
                </button>

                <button
                  type="button"
                  disabled={playerHud.mode === 'walking' && !playerHud.nearCar}
                  onClick={onInteractCar}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>
                    {playerHud.mode === 'driving'
                      ? 'Exit Car (Space)'
                      : playerHud.mode === 'entering'
                      ? 'Entering...'
                      : playerHud.mode === 'exiting'
                      ? 'Exiting...'
                      : playerHud.nearCar
                      ? 'Enter & Drive (Space)'
                      : 'Walk to Car'}
                  </span>
                </button>

                {playerHud.mode === 'driving' && (
                  <span className="font-mono-nums text-xs text-slate-200 ml-1 whitespace-nowrap">
                    {playerHud.speedKmh} km/h
                  </span>
                )}
              </div>

              <span className="text-[11px] text-slate-400 whitespace-nowrap hidden lg:inline">
                WASD / Arrows move · Shift run · Space enter/exit
              </span>
            </div>
          )}

          {tab === 'environment' && (
            <div className="flex flex-col gap-3">
              {/* Time of Day */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 min-w-[210px] flex-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap w-14">Time</span>
                  <input
                    type="range"
                    min={0}
                    max={23.95}
                    step={0.05}
                    value={config.timeOfDay}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        timeOfDay: parseFloat(e.target.value),
                        autoCycleTime: false,
                      }))
                    }
                    className="studio-slider"
                    aria-label="Time of day"
                  />
                  <span className="font-mono-nums text-xs text-slate-100 w-11 text-right shrink-0">
                    {formatClock(config.timeOfDay)}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {TIME_PRESETS.map((p) => {
                    const near = Math.abs(config.timeOfDay - p.hour) < 0.8 && !config.autoCycleTime;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            timeOfDay: p.hour,
                            autoCycleTime: false,
                          }))
                        }
                        className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          near
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        autoCycleTime: !prev.autoCycleTime,
                      }))
                    }
                    className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      config.autoCycleTime
                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {config.autoCycleTime ? 'Cycle On' : 'Auto Cycle'}
                  </button>
                </div>
              </div>

              {/* Weather & Traffic */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap w-14">Weather</span>
                  <div className="flex items-center gap-1">
                    {WEATHER_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({ ...prev, weather: w.id }))
                        }
                        className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          config.weather === w.id
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 min-w-[190px]">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">Traffic</span>
                  <input
                    type="range"
                    min={0.2}
                    max={1.8}
                    step={0.1}
                    value={config.trafficSpeed}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        trafficSpeed: parseFloat(e.target.value),
                      }))
                    }
                    className="studio-slider"
                    aria-label="Traffic speed"
                  />
                  <span className="font-mono-nums text-[11px] text-slate-200 w-8 text-right shrink-0">
                    {config.trafficSpeed.toFixed(1)}x
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'character' && (
            <div className="flex flex-col gap-2.5">
              {/* Row 1: Animation & Outfit */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 w-12 shrink-0">Pose</span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {ANIMATION_OPTIONS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => updateChar({ animation: a.id })}
                        className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          config.character.animation === a.id
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Clothing Style / Hair / Accessory */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 w-12 shrink-0">Outfit</span>
                  <div className="flex items-center gap-1">
                    {OUTFIT_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => updateChar({ outfitStyle: o.id })}
                        className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          config.character.outfitStyle === o.id
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 shrink-0">Hair</span>
                  <div className="flex items-center gap-1">
                    {HAIR_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => updateChar({ hairStyle: h.id })}
                        className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          config.character.hairStyle === h.id
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 shrink-0">Item</span>
                  <div className="flex items-center gap-1">
                    {ACCESSORY_OPTIONS.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => updateChar({ accessory: acc.id })}
                        className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          config.character.accessory === acc.id
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {acc.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 3: Color Swatches */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
                <SwatchRow
                  label="Coat"
                  colors={TOP_COLORS}
                  value={config.character.topColor}
                  onSelect={(topColor) => updateChar({ topColor })}
                />
                <SwatchRow
                  label="Pants"
                  colors={PANTS_COLORS}
                  value={config.character.pantsColor}
                  onSelect={(pantsColor) => updateChar({ pantsColor })}
                />
                <SwatchRow
                  label="Shoes"
                  colors={SHOE_COLORS}
                  value={config.character.shoeColor}
                  onSelect={(shoeColor) => updateChar({ shoeColor })}
                />
                <SwatchRow
                  label="Skin"
                  colors={SKIN_TONES}
                  value={config.character.skinTone}
                  onSelect={(skinTone) => updateChar({ skinTone })}
                />
                <SwatchRow
                  label="Hair"
                  colors={HAIR_COLORS}
                  value={config.character.hairColor}
                  onSelect={(hairColor) => updateChar({ hairColor })}
                />
                <SwatchRow
                  label="Car"
                  colors={CAR_COLORS}
                  value={config.character.carColor}
                  onSelect={(carColor) => updateChar({ carColor })}
                />
              </div>
            </div>
          )}

          {tab === 'crowd' && (
            <div className="flex flex-col gap-3">
              {/* Other Characters (0..10) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-[240px] flex-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap w-28 shrink-0">
                    Other Characters
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={config.pedestrianCount}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        pedestrianCount: parseInt(e.target.value, 10),
                      }))
                    }
                    className="studio-slider"
                    aria-label="Number of other characters"
                  />
                  <span className="font-mono-nums text-xs text-slate-100 w-9 text-right shrink-0">
                    {config.pedestrianCount}
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  {Array.from({ length: 11 }, (_, n) => {
                    const active = config.pedestrianCount === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({ ...prev, pedestrianCount: n }))
                        }
                        className={`w-6 h-6 rounded text-[11px] font-mono-nums font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Traffic Cars (0..10) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-[240px] flex-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap w-28 shrink-0">
                    Traffic Cars
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={config.trafficCount}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        trafficCount: parseInt(e.target.value, 10),
                      }))
                    }
                    className="studio-slider"
                    aria-label="Number of traffic cars"
                  />
                  <span className="font-mono-nums text-xs text-slate-100 w-9 text-right shrink-0">
                    {config.trafficCount}
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  {Array.from({ length: 11 }, (_, n) => {
                    const active = config.trafficCount === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({ ...prev, trafficCount: n }))
                        }
                        className={`w-6 h-6 rounded text-[11px] font-mono-nums font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Traffic Speed */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5 border-t border-white/10">
                <div className="flex items-center gap-2 min-w-[240px] max-w-[360px] flex-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap w-28 shrink-0">
                    Traffic Speed
                  </span>
                  <input
                    type="range"
                    min={0.2}
                    max={1.8}
                    step={0.1}
                    value={config.trafficSpeed}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        trafficSpeed: parseFloat(e.target.value),
                      }))
                    }
                    className="studio-slider"
                    aria-label="Traffic speed"
                  />
                  <span className="font-mono-nums text-xs text-slate-200 w-9 text-right shrink-0">
                    {config.trafficSpeed.toFixed(1)}x
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'camera' && (
            <div className="flex flex-col gap-3">
              {/* Angles Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-slate-400 mr-1 whitespace-nowrap">Angle</span>
                  {CAMERA_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPreset(p.id)}
                      className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        activePreset === p.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/6 text-slate-200 hover:bg-white/14 hover:text-white'
                      }`}
                    >
                      <span>{p.label}</span>
                      <span className="ml-1.5 opacity-55 font-mono-nums text-[10px]">{p.key}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onResetCamera}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Orbit Tour Options: On / Off, 180° / 360°, CW / CCW, Loop */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-2 border-t border-white/10">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Orbit Tour</span>

                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      camera: { ...prev.camera, orbitEnabled: !prev.camera.orbitEnabled },
                    }))
                  }
                  className={`px-3 py-1 rounded text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    config.camera.orbitEnabled
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-slate-100 hover:bg-white/18'
                  }`}
                >
                  {config.camera.orbitEnabled ? 'Orbit On' : 'Orbit Off'}
                </button>

                <div className="flex items-center gap-1">
                  {([180, 360] as const).map((span) => (
                    <button
                      key={span}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          camera: { ...prev.camera, orbitSpan: span },
                        }))
                      }
                      className={`px-2.5 py-1 rounded text-xs font-mono-nums font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        config.camera.orbitSpan === span
                          ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                          : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                      }`}
                    >
                      {span}°
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        camera: { ...prev.camera, orbitDirection: 'cw' },
                      }))
                    }
                    className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      config.camera.orbitDirection === 'cw'
                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                        : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                    }`}
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>Clockwise</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        camera: { ...prev.camera, orbitDirection: 'ccw' },
                      }))
                    }
                    className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      config.camera.orbitDirection === 'ccw'
                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                        : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Counter-Clockwise</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      camera: { ...prev.camera, orbitLoop: !prev.camera.orbitLoop },
                    }))
                  }
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    config.camera.orbitLoop
                      ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                      : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                  }`}
                >
                  <Repeat className="w-3 h-3" />
                  <span>Loop {config.camera.orbitLoop ? 'On' : 'Off'}</span>
                </button>
              </div>

              {/* Lens & Motion Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 min-w-[175px] flex-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">FOV</span>
                  <input
                    type="range"
                    min={28}
                    max={75}
                    step={1}
                    value={config.camera.fov}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        camera: { ...prev.camera, fov: parseInt(e.target.value, 10) },
                      }))
                    }
                    className="studio-slider"
                    aria-label="Camera field of view"
                  />
                  <span className="font-mono-nums text-[11px] text-slate-200 w-9 text-right shrink-0">
                    {config.camera.fov}°
                  </span>
                </div>

                <div className="flex items-center gap-2 min-w-[175px] flex-1">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">Orbit Speed</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1.5}
                    step={0.05}
                    value={config.camera.orbitSpeed}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        camera: { ...prev.camera, orbitSpeed: parseFloat(e.target.value) },
                      }))
                    }
                    className="studio-slider"
                    aria-label="Orbit tour speed"
                  />
                  <span className="font-mono-nums text-[11px] text-slate-200 w-9 text-right shrink-0">
                    {config.camera.orbitSpeed.toFixed(2)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      camera: { ...prev.camera, followTarget: !prev.camera.followTarget },
                    }))
                  }
                  className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    config.camera.followTarget
                      ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Follow {config.camera.followTarget ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      camera: { ...prev.camera, handheld: !prev.camera.handheld },
                    }))
                  }
                  className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    config.camera.handheld
                      ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Handheld {config.camera.handheld ? 'On' : 'Off'}
                </button>

                <span className="text-[11px] text-slate-400 whitespace-nowrap hidden md:inline">
                  Drag orbit · Scroll zoom · 1–7 angles · 8 orbit
                </span>
              </div>
            </div>
          )}

          {tab === 'record' && (
            <div className="flex flex-col gap-3">
              {/* Capture Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {recordingStatus === 'idle' ? (
                    <button
                      type="button"
                      onClick={onStartRecording}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <Circle className="w-3 h-3 fill-current" />
                      <span>Start Recording</span>
                    </button>
                  ) : (
                    <>
                      {recordingStatus === 'recording' ? (
                        <button
                          type="button"
                          onClick={onPauseRecording}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/14 hover:bg-white/22 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onResumeRecording}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onStopRecording}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Stop & Save</span>
                      </button>
                      <span className="font-mono-nums text-xs text-slate-100 ml-1">
                        {formatDuration(recordingSeconds)}
                      </span>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={onSnapshot}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Snapshot PNG</span>
                  </button>
                </div>

                {/* Quality / FPS / Audio Settings */}
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400 mr-1">FPS</span>
                    {([30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        disabled={isBusyRecording}
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            recording: { ...prev.recording, fps },
                          }))
                        }
                        className={`px-2 py-1 rounded text-[11px] font-mono-nums cursor-pointer disabled:opacity-40 ${
                          config.recording.fps === fps
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400 mr-1">Quality</span>
                    {(['standard', 'high', 'cinema'] as RecordingQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={isBusyRecording}
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            recording: { ...prev.recording, quality: q },
                          }))
                        }
                        className={`px-2 py-1 rounded text-[11px] capitalize cursor-pointer disabled:opacity-40 ${
                          config.recording.quality === q
                            ? 'bg-white/18 text-white'
                            : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isBusyRecording}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        ambientAudio: !prev.ambientAudio,
                        recording: { ...prev.recording, includeAudio: !prev.ambientAudio },
                      }))
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      config.ambientAudio
                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {config.ambientAudio ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>Audio</span>
                  </button>
                </div>
              </div>

              {/* Error or Latest Clip Bar */}
              {recordingError && (
                <p className="text-xs text-rose-400">{recordingError}</p>
              )}

              {lastClip && !recordingError && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="text-slate-100 font-medium truncate max-w-[260px]">
                      {lastClip.filename}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums">{formatDuration(lastClip.durationSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums">
                      {(lastClip.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewClip(lastClip)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/18 text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadClip(lastClip)}
                      className="flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Video</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
