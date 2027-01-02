import React, { useEffect, useRef, useState } from 'react';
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
  Gamepad2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  Square,
  Sun,
  Trash2,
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
  TimelineState,
  WEATHER_OPTIONS,
  formatClock,
  formatDuration,
} from '../types/scene';

type DockTab = 'move' | 'environment' | 'character' | 'crowd' | 'camera';

type DragHandle = 'playhead' | 'trimStart' | 'trimEnd';

function formatTenths(seconds: number): string {
  return seconds.toFixed(1);
}

interface ControlDockProps {
  config: SceneConfig;
  activePreset: CameraPresetId;
  collapsed: boolean;
  playerHud: PlayerHudState;
  timeline: TimelineState;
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
  onStartAnimRecording: () => void;
  onPauseAnimRecording: () => void;
  onResumeAnimRecording: () => void;
  onStopAnimRecording: () => void;
  onPlayTimeline: () => void;
  onPauseTimeline: () => void;
  onSeekTimeline: (timeSec: number) => void;
  onSetTimelineDuration: (seconds: number) => void;
  onSetTimelineTrim: (startSec: number, endSec: number) => void;
  onClearAnimation: () => void;
  onExportMp4: () => void;
  onPauseExport: () => void;
  onResumeExport: () => void;
  onStopExport: () => void;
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
  timeline,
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
  onStartAnimRecording,
  onPauseAnimRecording,
  onResumeAnimRecording,
  onStopAnimRecording,
  onPlayTimeline,
  onPauseTimeline,
  onSeekTimeline,
  onSetTimelineDuration,
  onSetTimelineTrim,
  onClearAnimation,
  onExportMp4,
  onPauseExport,
  onResumeExport,
  onStopExport,
  onSnapshot,
  onDownloadClip,
  onPreviewClip,
}) => {
  const [tab, setTab] = useState<DockTab>('move');
  const timelineBarRef = useRef<HTMLDivElement | null>(null);
  const draggingHandleRef = useRef<DragHandle | null>(null);

  const [durationDraft, setDurationDraft] = useState(() => String(Math.round(timeline.duration)));
  const [trimStartDraft, setTrimStartDraft] = useState(() => formatTenths(timeline.trimStart));
  const [trimEndDraft, setTrimEndDraft] = useState(() => formatTenths(timeline.trimEnd));

  useEffect(() => {
    setDurationDraft(String(Number(timeline.duration.toFixed(1))));
  }, [timeline.duration]);

  useEffect(() => {
    setTrimStartDraft(formatTenths(timeline.trimStart));
  }, [timeline.trimStart]);

  useEffect(() => {
    setTrimEndDraft(formatTenths(timeline.trimEnd));
  }, [timeline.trimEnd]);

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
  ];

  const isExporting = recordingStatus !== 'idle';
  const isAnimRecording = timeline.status === 'recording';
  const isAnimRecordPaused = timeline.status === 'record_paused';
  const isAnimPlaying = timeline.status === 'playing';
  const isBusyExportOrRecord = isExporting || isAnimRecording;
  const clearInput = () => onVirtualInput({ forward: 0, turn: 0 });

  const safeDuration = Math.max(2, timeline.duration);
  const pct = (sec: number) => `${Math.max(0, Math.min(100, (sec / safeDuration) * 100))}%`;

  const timeFromClientX = (clientX: number): number => {
    const el = timelineBarRef.current;
    if (!el) return timeline.currentTime;
    const rect = el.getBoundingClientRect();
    const ratio = rect.width > 0 ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : 0;
    return ratio * safeDuration;
  };

  const applyDragAt = (clientX: number) => {
    const handle = draggingHandleRef.current;
    if (!handle) return;
    const t = timeFromClientX(clientX);
    if (handle === 'playhead') {
      onSeekTimeline(t);
    } else if (handle === 'trimStart') {
      onSetTimelineTrim(t, timeline.trimEnd);
    } else if (handle === 'trimEnd') {
      onSetTimelineTrim(timeline.trimStart, t);
    }
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isExporting) return;
    const target = e.target as HTMLElement;
    const handleAttr = target.closest('[data-handle]')?.getAttribute('data-handle') as
      | DragHandle
      | null
      | undefined;
    draggingHandleRef.current = handleAttr || 'playhead';
    e.currentTarget.setPointerCapture(e.pointerId);
    applyDragAt(e.clientX);
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingHandleRef.current) return;
    applyDragAt(e.clientX);
  };

  const handleTrackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingHandleRef.current) return;
    draggingHandleRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const commitDuration = () => {
    const parsed = parseFloat(durationDraft);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(2, Math.min(120, Math.round(parsed * 10) / 10));
      onSetTimelineDuration(clamped);
      setDurationDraft(String(clamped));
    } else {
      setDurationDraft(String(Number(timeline.duration.toFixed(1))));
    }
  };

  const commitTrimStart = () => {
    const parsed = parseFloat(trimStartDraft);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(0, Math.min(timeline.trimEnd - 0.5, parsed));
      onSetTimelineTrim(clamped, timeline.trimEnd);
      setTrimStartDraft(formatTenths(clamped));
    } else {
      setTrimStartDraft(formatTenths(timeline.trimStart));
    }
  };

  const commitTrimEnd = () => {
    const parsed = parseFloat(trimEndDraft);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(timeline.trimStart + 0.5, Math.min(safeDuration, parsed));
      onSetTimelineTrim(timeline.trimStart, clamped);
      setTrimEndDraft(formatTenths(clamped));
    } else {
      setTrimEndDraft(formatTenths(timeline.trimEnd));
    }
  };

  const tickStep = safeDuration <= 12 ? 1 : safeDuration <= 30 ? 2 : safeDuration <= 60 ? 5 : 10;
  const ticks: number[] = [];
  for (let s = tickStep; s < safeDuration; s += tickStep) {
    ticks.push(s);
  }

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
            {(isAnimRecording || isAnimRecordPaused) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums text-rose-400 font-medium">
                  {isAnimRecordPaused ? 'Anim Paused ' : 'Anim Rec '}
                  {timeline.currentTime.toFixed(1)}s
                </span>
              </>
            )}
            {isExporting && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums text-amber-300 font-medium">
                  {recordingStatus === 'paused' ? 'Export Paused ' : 'Exporting '}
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
        </div>

        {/* Always-Visible Bottom Recording & Timeline Sub-Panel */}
        <div className="border-t border-white/15 bg-black/25 px-4 pt-2 pb-2.5 flex flex-col gap-2">
          {/* Centered Common Panel Heading */}
          <div className="flex items-center gap-3 select-none">
            <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold tracking-wider uppercase text-slate-300 whitespace-nowrap">
              Record and Export
            </h2>
            <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
          </div>

          {/* Row 1: Animation Recording (Pause/Resume/Stop), Preview Playback & Export MP4 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Animation Recording + Playback */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {!isAnimRecording && !isAnimRecordPaused ? (
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={onStartAnimRecording}
                  title="Record character, car, and camera animation (R)"
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Circle className="w-2.5 h-2.5 fill-current" />
                  <span>Start Recording</span>
                </button>
              ) : (
                <>
                  {isAnimRecording ? (
                    <button
                      type="button"
                      onClick={onPauseAnimRecording}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/14 hover:bg-white/22 text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Pause className="w-3 h-3" />
                      <span>Pause</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onResumeAnimRecording}
                      title="Resume recording from current timeline position"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3" />
                      <span>Resume</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onStopAnimRecording}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>Stop</span>
                  </button>
                </>
              )}

              <span className="h-4 w-px bg-white/12 mx-0.5 hidden sm:inline-block" aria-hidden="true" />

              <button
                type="button"
                disabled={isBusyExportOrRecord}
                onClick={() => onSeekTimeline(timeline.trimStart)}
                title="Jump to start trim"
                aria-label="Jump to start trim"
                className="flex items-center justify-center p-1.5 rounded-md bg-white/8 hover:bg-white/15 disabled:opacity-35 disabled:cursor-not-allowed text-slate-200 cursor-pointer shrink-0"
              >
                <SkipBack className="w-3 h-3" />
              </button>

              {isAnimPlaying ? (
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={onPauseTimeline}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/16 hover:bg-white/24 disabled:opacity-35 text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Pause className="w-3 h-3" />
                  <span>Pause</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!timeline.hasAnimation || isBusyExportOrRecord}
                  onClick={onPlayTimeline}
                  title="Preview trimmed animation"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/8 hover:bg-white/16 disabled:opacity-35 disabled:cursor-not-allowed text-slate-100 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3 h-3" />
                  <span>Play</span>
                </button>
              )}

              {timeline.hasAnimation && (
                <button
                  type="button"
                  disabled={isBusyExportOrRecord}
                  onClick={onClearAnimation}
                  title="Clear recorded animation"
                  aria-label="Clear recorded animation"
                  className="flex items-center justify-center p-1.5 rounded-md bg-white/6 hover:bg-rose-500/25 hover:text-rose-300 disabled:opacity-35 disabled:cursor-not-allowed text-slate-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Right: Compact Export Settings + Export MP4 */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="hidden md:flex items-center gap-0.5">
                {([30, 60] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    disabled={isExporting}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        recording: { ...prev.recording, fps },
                      }))
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-nums cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                      config.recording.fps === fps
                        ? 'bg-white/18 text-white'
                        : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    {fps}
                  </button>
                ))}
              </div>

              <div className="hidden lg:flex items-center gap-0.5">
                {(['standard', 'high', 'cinema'] as RecordingQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isExporting}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        recording: { ...prev.recording, quality: q },
                      }))
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] capitalize cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                      config.recording.quality === q
                        ? 'bg-white/18 text-white'
                        : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={() =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    ambientAudio: !prev.ambientAudio,
                    recording: { ...prev.recording, includeAudio: !prev.ambientAudio },
                  }))
                }
                title={config.ambientAudio ? 'Ambient Audio On' : 'Ambient Audio Off'}
                aria-label="Toggle ambient audio"
                className={`flex items-center justify-center p-1.5 rounded-md cursor-pointer disabled:opacity-40 shrink-0 ${
                  config.ambientAudio
                    ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                }`}
              >
                {config.ambientAudio ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onSnapshot}
                title="Save PNG Snapshot"
                aria-label="Save PNG Snapshot"
                className="flex items-center justify-center p-1.5 rounded-md bg-white/6 hover:bg-white/14 text-slate-200 cursor-pointer shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>

              {!isExporting ? (
                <button
                  type="button"
                  disabled={isAnimRecording}
                  onClick={onExportMp4}
                  title="Export trimmed timeline as MP4"
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download className="w-3 h-3" />
                  <span>Export MP4</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  {recordingStatus === 'recording' ? (
                    <button
                      type="button"
                      onClick={onPauseExport}
                      aria-label="Pause export"
                      className="flex items-center justify-center p-1.5 rounded-md bg-white/14 hover:bg-white/22 text-white cursor-pointer shrink-0"
                    >
                      <Pause className="w-3 h-3" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onResumeExport}
                      aria-label="Resume export"
                      className="flex items-center justify-center p-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onStopExport}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span className="font-mono-nums">{formatDuration(recordingSeconds)}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Interactive Scrubber Timeline with Start/End Trim Handles & Editable End Time */}
          <div className="flex items-center gap-2">
            {/* Current Time Readout */}
            <span
              className="font-mono-nums text-[11px] text-slate-100 w-10 text-right shrink-0"
              title="Current playhead time"
            >
              {timeline.currentTime.toFixed(1)}s
            </span>

            {/* Start Trim Input */}
            <label className="hidden sm:flex items-center gap-1 text-[10px] text-slate-400 shrink-0">
              <span>In</span>
              <input
                type="number"
                min={0}
                max={Math.max(0, timeline.trimEnd - 0.5)}
                step={0.1}
                disabled={isExporting}
                value={trimStartDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setTrimStartDraft(raw);
                  const val = parseFloat(raw);
                  if (Number.isFinite(val) && val >= 0 && val <= timeline.trimEnd - 0.5) {
                    onSetTimelineTrim(val, timeline.trimEnd);
                  }
                }}
                onBlur={commitTrimStart}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                aria-label="Trim start time in seconds"
                className="w-11 px-1 py-0.5 rounded bg-white/8 border border-white/12 text-[11px] font-mono-nums text-slate-100 text-center focus:outline-none focus:ring-1 focus:ring-amber-400 disabled:opacity-40"
              />
            </label>

            {/* Timeline Bar */}
            <div
              ref={timelineBarRef}
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerUp={handleTrackPointerUp}
              onPointerCancel={handleTrackPointerUp}
              role="slider"
              aria-label="Animation timeline"
              aria-valuemin={0}
              aria-valuemax={safeDuration}
              aria-valuenow={Number(timeline.currentTime.toFixed(1))}
              tabIndex={0}
              onKeyDown={(e) => {
                if (isExporting) return;
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  onSeekTimeline(timeline.currentTime - 0.2);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  onSeekTimeline(timeline.currentTime + 0.2);
                }
              }}
              className="relative flex-1 h-6 rounded-md bg-white/8 border border-white/12 select-none touch-none cursor-pointer overflow-visible"
            >
              {/* Recorded Range Fill */}
              {timeline.recordedDuration > 0 && (
                <div
                  className="absolute inset-y-0 left-0 bg-amber-500/30 rounded-l-[5px] pointer-events-none"
                  style={{ width: pct(timeline.recordedDuration) }}
                />
              )}

              {/* Subtle Second Ticks */}
              {ticks.map((s) => (
                <div
                  key={s}
                  className="absolute bottom-0 w-px h-1.5 bg-white/18 pointer-events-none"
                  style={{ left: pct(s) }}
                />
              ))}

              {/* Trimmed-Out Left Overlay */}
              <div
                className="absolute inset-y-0 left-0 bg-black/55 rounded-l-[5px] pointer-events-none"
                style={{ width: pct(timeline.trimStart) }}
              />

              {/* Trimmed-Out Right Overlay */}
              <div
                className="absolute inset-y-0 right-0 bg-black/55 rounded-r-[5px] pointer-events-none"
                style={{ left: pct(timeline.trimEnd) }}
              />

              {/* Active Trim Span Top/Bottom Hairlines */}
              <div
                className="absolute inset-y-0 border-y border-amber-400/60 pointer-events-none"
                style={{
                  left: pct(timeline.trimStart),
                  right: `${Math.max(0, 100 - (timeline.trimEnd / safeDuration) * 100)}%`,
                }}
              />

              {/* Left Trim Bracket Handle */}
              <div
                data-handle="trimStart"
                title={`Trim start: ${timeline.trimStart.toFixed(1)}s`}
                className="absolute inset-y-0 w-2 -ml-1 bg-amber-400 hover:bg-amber-300 rounded-l cursor-ew-resize z-10 flex items-center justify-center"
                style={{ left: pct(timeline.trimStart) }}
              >
                <span className="w-px h-2.5 bg-slate-950/70" />
              </div>

              {/* Right Trim Bracket Handle */}
              <div
                data-handle="trimEnd"
                title={`Trim end: ${timeline.trimEnd.toFixed(1)}s`}
                className="absolute inset-y-0 w-2 -ml-1 bg-amber-400 hover:bg-amber-300 rounded-r cursor-ew-resize z-10 flex items-center justify-center"
                style={{ left: pct(timeline.trimEnd) }}
              >
                <span className="w-px h-2.5 bg-slate-950/70" />
              </div>

              {/* Playhead Needle */}
              <div
                data-handle="playhead"
                className="absolute -top-0.5 -bottom-0.5 w-0.5 -ml-px bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)] z-20 cursor-ew-resize pointer-events-none"
                style={{ left: pct(timeline.currentTime) }}
              >
                <span className="block w-2 h-2 -ml-[3px] -mt-0.5 rounded-full bg-white ring-1 ring-slate-900" />
              </div>
            </div>

            {/* End Trim Input */}
            <label className="hidden sm:flex items-center gap-1 text-[10px] text-slate-400 shrink-0">
              <span>Out</span>
              <input
                type="number"
                min={timeline.trimStart + 0.5}
                max={safeDuration}
                step={0.1}
                disabled={isExporting}
                value={trimEndDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setTrimEndDraft(raw);
                  const val = parseFloat(raw);
                  if (Number.isFinite(val) && val >= timeline.trimStart + 0.5 && val <= safeDuration) {
                    onSetTimelineTrim(timeline.trimStart, val);
                  }
                }}
                onBlur={commitTrimEnd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                aria-label="Trim end time in seconds"
                className="w-11 px-1 py-0.5 rounded bg-white/8 border border-white/12 text-[11px] font-mono-nums text-slate-100 text-center focus:outline-none focus:ring-1 focus:ring-amber-400 disabled:opacity-40"
              />
            </label>

            {/* Editable Timeline Total End Time in Seconds */}
            <label
              className="flex items-center gap-1 text-[10px] text-slate-300 shrink-0"
              title="Set total timeline end time in seconds (2–120)"
            >
              <span className="hidden md:inline text-slate-400">End</span>
              <input
                type="number"
                min={2}
                max={120}
                step={1}
                disabled={isExporting || isAnimRecording}
                value={durationDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDurationDraft(raw);
                  const val = parseFloat(raw);
                  if (Number.isFinite(val) && val >= 2 && val <= 120) {
                    onSetTimelineDuration(val);
                  }
                }}
                onBlur={commitDuration}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                aria-label="Total timeline end time in seconds"
                className="w-12 px-1 py-0.5 rounded bg-white/10 border border-white/18 text-[11px] font-mono-nums text-white text-center focus:outline-none focus:ring-1 focus:ring-amber-400 disabled:opacity-40"
              />
              <span className="text-slate-400">s</span>
            </label>
          </div>

          {/* Row 3: Compact Error or Latest Exported Clip Strip */}
          {recordingError && <p className="text-[11px] text-rose-400">{recordingError}</p>}

          {lastClip && !recordingError && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/8 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-300 min-w-0">
                <span className="text-slate-100 font-medium truncate max-w-[240px]">
                  {lastClip.filename}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums shrink-0">{formatDuration(lastClip.durationSec)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums shrink-0">
                  {(lastClip.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onPreviewClip(lastClip)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/18 text-slate-100 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-2.5 h-2.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadClip(lastClip)}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-2.5 h-2.5" />
                  <span>Download MP4</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
