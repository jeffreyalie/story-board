import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Camera, Circle, Coffee, Download, Pause, Play, Square, X } from 'lucide-react';
import { ControlDock } from './components/ControlDock';
import { MetropolitanScene } from './scene/MetropolitanScene';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  DEFAULT_SCENE_CONFIG,
  DEFAULT_TIMELINE_STATE,
  PlayerHudState,
  RecordedClipInfo,
  RecordingStatus,
  SceneConfig,
  SceneMode,
  TimelineState,
  formatClock,
  formatDuration,
} from './types/scene';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MetropolitanScene | null>(null);
  const lastClipUrlRef = useRef<string | null>(null);

  const [config, setConfig] = useState<SceneConfig>(DEFAULT_SCENE_CONFIG);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [playerHud, setPlayerHud] = useState<PlayerHudState>({
    mode: 'walking',
    sceneMode: 'outside',
    nearCar: true,
    doorOpen: false,
    leftDoorOpen: false,
    rightDoorOpen: false,
    nearCafeDoor: false,
    cafeDoorOpen: false,
    speedKmh: 0,
  });

  const [timeline, setTimeline] = useState<TimelineState>(DEFAULT_TIMELINE_STATE);
  const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [lastClip, setLastClip] = useState<RecordedClipInfo | null>(null);
  const [previewClip, setPreviewClip] = useState<RecordedClipInfo | null>(null);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const triggerDownload = useCallback((clip: RecordedClipInfo) => {
    const a = document.createElement('a');
    a.href = clip.url;
    a.download = clip.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  const finalizeRecordedClip = useCallback(
    (clip: RecordedClipInfo | null) => {
      if (!clip) {
        setRecordingError('Export stopped before any video frames were captured.');
        return;
      }
      if (lastClipUrlRef.current) {
        URL.revokeObjectURL(lastClipUrlRef.current);
      }
      lastClipUrlRef.current = clip.url;
      setLastClip(clip);
      setPreviewClip(clip);
      triggerDownload(clip);
    },
    [triggerDownload]
  );

  // Initialize Three.js engine once inside stable ref container
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new MetropolitanScene(mount, DEFAULT_SCENE_CONFIG, {
      onTimeTick: (hour) => {
        setConfig((prev) => ({ ...prev, timeOfDay: hour }));
      },
      onRecordingTick: (sec) => setRecordingSeconds(sec),
      onRecordingStatus: (status) => setRecordingStatus(status),
      onRecordingComplete: (clip) => finalizeRecordedClip(clip),
      onTimelineTick: (state) => setTimeline(state),
      onPlayerHud: (state) => setPlayerHud(state),
      onContextLost: (lost) => setContextLost(lost),
      onOrbitCancelled: () =>
        setConfig((prev) => ({
          ...prev,
          camera: { ...prev.camera, orbitEnabled: false },
        })),
      onCustomAngle: () => setActivePreset('custom'),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      if (lastClipUrlRef.current) {
        URL.revokeObjectURL(lastClipUrlRef.current);
        lastClipUrlRef.current = null;
      }
    };
  }, [finalizeRecordedClip]);

  // Push config updates into running Three.js engine without tearing down canvas
  useEffect(() => {
    engineRef.current?.updateConfig(config);
  }, [config]);

  const handleChangeConfig = useCallback((updater: (prev: SceneConfig) => SceneConfig) => {
    setConfig((prev) => updater(prev));
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleResetCamera = useCallback(() => {
    setActivePreset('hero');
    engineRef.current?.resetCamera();
  }, []);

  const handleInteractCar = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleToggleDoor = useCallback((side?: 'left' | 'right') => {
    engineRef.current?.toggleDoor(side);
  }, []);

  const handleToggleCafeDoor = useCallback(() => {
    engineRef.current?.toggleCafeDoor();
  }, []);

  const handleSelectSceneMode = useCallback((mode: SceneMode) => {
    setActivePreset('hero');
    engineRef.current?.setSceneMode(mode);
  }, []);

  const handleVirtualInput = useCallback((input: { forward: number; turn: number }) => {
    engineRef.current?.setVirtualInput(input);
  }, []);

  // Animation-only timeline recording handlers
  const handleStartAnimRecording = useCallback(() => {
    setRecordingError(null);
    engineRef.current?.startAnimationRecording();
  }, []);

  const handlePauseAnimRecording = useCallback(() => {
    engineRef.current?.pauseAnimationRecording();
  }, []);

  const handleResumeAnimRecording = useCallback(() => {
    setRecordingError(null);
    engineRef.current?.resumeAnimationRecording();
  }, []);

  const handleStopAnimRecording = useCallback(() => {
    engineRef.current?.stopAnimationRecording();
  }, []);

  const handlePlayTimeline = useCallback(() => {
    engineRef.current?.playTimeline();
  }, []);

  const handlePauseTimeline = useCallback(() => {
    engineRef.current?.pauseTimeline();
  }, []);

  const handleSeekTimeline = useCallback((timeSec: number) => {
    engineRef.current?.seekTimeline(timeSec);
  }, []);

  const handleSetTimelineDuration = useCallback((seconds: number) => {
    engineRef.current?.setTimelineDuration(seconds);
  }, []);

  const handleSetTimelineTrim = useCallback((startSec: number, endSec: number) => {
    engineRef.current?.setTimelineTrim(startSec, endSec);
  }, []);

  const handleClearAnimation = useCallback(() => {
    engineRef.current?.clearAnimation();
  }, []);

  // MP4 Export handlers
  const handleExportMp4 = useCallback(() => {
    setRecordingError(null);
    const engine = engineRef.current;
    if (!engine) return;
    const ok = engine.startRecording(config.recording);
    if (!ok) {
      setRecordingError('Video export is not supported in this browser.');
    }
  }, [config.recording]);

  const handlePauseExport = useCallback(() => {
    engineRef.current?.pauseRecording();
  }, []);

  const handleResumeExport = useCallback(() => {
    engineRef.current?.resumeRecording();
  }, []);

  const handleStopExport = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const clip = await engine.stopRecording();
    finalizeRecordedClip(clip);
  }, [finalizeRecordedClip]);

  const handleSnapshot = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.captureSnapshot();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `meridian-street-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  // Keyboard shortcuts: H toggle dock, R start/stop animation recording, 1-7 camera angles, 8 orbit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'KeyR') {
        if (recordingStatus !== 'idle') return;
        if (timeline.status === 'recording' || timeline.status === 'record_paused') {
          handleStopAnimRecording();
        } else {
          handleStartAnimRecording();
        }
      } else if (e.key >= '1' && e.key <= '7') {
        const idx = parseInt(e.key, 10) - 1;
        const preset = CAMERA_PRESETS[idx];
        if (preset) handleSelectPreset(preset.id);
      } else if (e.key === '8') {
        setConfig((prev) => ({
          ...prev,
          camera: { ...prev.camera, orbitEnabled: !prev.camera.orbitEnabled },
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    recordingStatus,
    timeline.status,
    handleStartAnimRecording,
    handleStopAnimRecording,
    handleSelectPreset,
  ]);

  const isAnimRecording = timeline.status === 'recording';
  const isAnimRecordPaused = timeline.status === 'record_paused';
  const isExporting = recordingStatus !== 'idle';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0d1016]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Top-Left Vertical Scene Switcher Icon Menu + Minimal Brand Title */}
      <div className="fixed top-4 left-4 z-20 flex items-start gap-3">
        <nav
          aria-label="Scene switcher"
          className="flex flex-col items-center gap-1 p-1 rounded-lg border border-white/15 shadow-lg"
          style={{ backgroundColor: 'rgba(14, 17, 23, 0.88)' }}
        >
          <button
            type="button"
            onClick={() => handleSelectSceneMode('outside')}
            title="Outside Street Scene"
            aria-label="Outside Street Scene"
            aria-pressed={playerHud.sceneMode === 'outside'}
            className={`w-9 h-9 flex items-center justify-center rounded-md cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              playerHud.sceneMode === 'outside'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/12'
            }`}
          >
            <Building2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectSceneMode('cafe')}
            title="Inside Café Lumière"
            aria-label="Inside Café Lumière"
            aria-pressed={playerHud.sceneMode === 'cafe'}
            className={`w-9 h-9 flex items-center justify-center rounded-md cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              playerHud.sceneMode === 'cafe'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/12'
            }`}
          >
            <Coffee className="w-4 h-4" />
          </button>
        </nav>

        <header className="pointer-events-none select-none pt-0.5">
          <h1 className="text-[17px] font-semibold tracking-tight text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
            {playerHud.sceneMode === 'cafe' ? 'Café Lumière' : 'Meridian Street'}
          </h1>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-200/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] mt-0.5">
            <span className="font-mono-nums">{formatClock(config.timeOfDay)}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{config.weather}</span>
            <span aria-hidden="true">·</span>
            <span>
              {playerHud.sceneMode === 'cafe'
                ? 'Interior'
                : CAMERA_PRESETS.find((p) => p.id === activePreset)?.label ?? 'Free Cam'}
            </span>
            {config.camera.orbitEnabled && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-medium">Orbit</span>
              </>
            )}
            {playerHud.mode === 'driving' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums text-amber-300 font-medium">
                  {playerHud.speedKmh} km/h
                </span>
              </>
            )}
            {(isAnimRecording || isAnimRecordPaused) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums text-rose-400 font-medium">
                  {isAnimRecordPaused ? 'Anim Paused' : 'Anim Rec'} {timeline.currentTime.toFixed(1)}s
                </span>
              </>
            )}
            {isExporting && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums text-amber-300 font-medium">
                  {recordingStatus === 'paused' ? 'Export Paused' : 'Exporting'}{' '}
                  {formatDuration(recordingSeconds)}
                </span>
              </>
            )}
          </div>
        </header>
      </div>

      {/* Compact Contextual Interaction Prompt when Dock is Collapsed */}
      {dockCollapsed && (playerHud.nearCafeDoor || playerHud.nearCar || playerHud.mode === 'driving') && (
        <button
          type="button"
          onClick={playerHud.nearCafeDoor ? handleToggleCafeDoor : handleInteractCar}
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-md border border-white/15 text-xs font-medium text-white cursor-pointer whitespace-nowrap shadow-lg"
          style={{ backgroundColor: 'rgba(14, 17, 23, 0.88)' }}
        >
          {playerHud.mode === 'driving'
            ? `Driving · ${playerHud.speedKmh} km/h · Press Space to Exit`
            : playerHud.nearCafeDoor
            ? playerHud.cafeDoorOpen
              ? 'Press Space to Close Café Door'
              : 'Press Space to Open Café Door'
            : 'Press Space to Enter Car'}
        </button>
      )}

      {/* Compact Top-Right Quick Capture Strip (Solid rgba, no backdrop-filter) */}
      <div
        className="fixed top-4 right-5 z-10 flex items-center gap-1.5 p-1 rounded-lg border border-white/15 shadow-lg"
        style={{ backgroundColor: 'rgba(14, 17, 23, 0.84)' }}
      >
        {isExporting ? (
          <button
            type="button"
            onClick={() => void handleStopExport()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
            title="Stop MP4 export"
          >
            <Square className="w-2.5 h-2.5 fill-current" />
            <span className="font-mono-nums">Export {formatDuration(recordingSeconds)}</span>
          </button>
        ) : !isAnimRecording && !isAnimRecordPaused ? (
          <button
            type="button"
            onClick={handleStartAnimRecording}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            title="Start animation recording (R)"
          >
            <Circle className="w-2.5 h-2.5 fill-current" />
            <span>Record</span>
          </button>
        ) : (
          <>
            {isAnimRecording ? (
              <button
                type="button"
                onClick={handlePauseAnimRecording}
                aria-label="Pause animation recording"
                title="Pause animation recording"
                className="flex items-center justify-center p-1.5 rounded-md bg-white/12 hover:bg-white/20 text-white cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResumeAnimRecording}
                aria-label="Resume animation recording from timeline position"
                title="Resume recording from timeline position"
                className="flex items-center justify-center p-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleStopAnimRecording}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              title="Stop animation recording (R)"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span className="font-mono-nums">{timeline.currentTime.toFixed(1)}s</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleSnapshot}
          title="Save PNG Snapshot"
          aria-label="Save PNG Snapshot"
          className="flex items-center justify-center p-1.5 rounded-md text-slate-200 hover:text-white hover:bg-white/12 cursor-pointer transition-colors"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock + Always-Visible Recording Timeline Sub-Panel */}
      <ControlDock
        config={config}
        activePreset={activePreset}
        collapsed={dockCollapsed}
        playerHud={playerHud}
        timeline={timeline}
        recordingStatus={recordingStatus}
        recordingSeconds={recordingSeconds}
        lastClip={lastClip}
        recordingError={recordingError}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        onChangeConfig={handleChangeConfig}
        onSelectPreset={handleSelectPreset}
        onResetCamera={handleResetCamera}
        onInteractCar={handleInteractCar}
        onToggleDoor={handleToggleDoor}
        onToggleCafeDoor={handleToggleCafeDoor}
        onVirtualInput={handleVirtualInput}
        onStartAnimRecording={handleStartAnimRecording}
        onPauseAnimRecording={handlePauseAnimRecording}
        onResumeAnimRecording={handleResumeAnimRecording}
        onStopAnimRecording={handleStopAnimRecording}
        onPlayTimeline={handlePlayTimeline}
        onPauseTimeline={handlePauseTimeline}
        onSeekTimeline={handleSeekTimeline}
        onSetTimelineDuration={handleSetTimelineDuration}
        onSetTimelineTrim={handleSetTimelineTrim}
        onClearAnimation={handleClearAnimation}
        onExportMp4={handleExportMp4}
        onPauseExport={handlePauseExport}
        onResumeExport={handleResumeExport}
        onStopExport={() => void handleStopExport()}
        onSnapshot={handleSnapshot}
        onDownloadClip={triggerDownload}
        onPreviewClip={(clip) => setPreviewClip(clip)}
      />

      {/* Recorded Video Preview Modal */}
      {previewClip && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(6, 8, 12, 0.72)' }}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-white/15 shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'rgba(14, 17, 23, 0.96)' }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-sm text-white font-medium min-w-0">
                <span className="truncate">{previewClip.filename}</span>
                <span className="text-xs text-slate-400 font-mono-nums shrink-0">
                  · {formatDuration(previewClip.durationSec)} ·{' '}
                  {(previewClip.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewClip(null)}
                aria-label="Close preview"
                className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black aspect-video w-full">
              <video
                src={previewClip.url}
                controls
                autoPlay
                loop
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setPreviewClip(null)}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => triggerDownload(previewClip)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download MP4</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-center text-center p-6"
          style={{ backgroundColor: 'rgba(13, 16, 22, 0.94)' }}
        >
          <p className="text-base font-medium text-white">Graphics context interrupted</p>
          <p className="text-xs text-slate-400 mt-1">
            Restoring the 3D street scene automatically…
          </p>
        </div>
      )}
    </div>
  );
}
