import React, { useState } from 'react';
import {
  Camera,
  Play,
  Pause,
  Square,
  Upload,
  Crosshair,
  Trash2,
  Plus,
  Move,
} from 'lucide-react';
import type {
  CameraConfig,
  IncidentRecord,
  MotionMetrics,
  OpticalFilterMode,
  PipelineMetrics,
  Point2D,
  RuleSettings,
  SeverityLevel,
  TrackedObject,
  ZoneConfig,
} from '../types/surveillance';
import { SurveillanceCanvas } from './SurveillanceCanvas';
import { HorizontalBarChart, TelemetryLineChart } from './Charts';
import { GeospatialSchematic } from './GeospatialSchematic';
import { TacticalRadarScope } from './TacticalRadarScope';
import { resolveAssetUrl } from '../data/defaultSeedData';

export interface TelemetrySample {
  label: string;
  fps: number;
  detections: number;
}

interface CommandCenterProps {
  cameras: CameraConfig[];
  zones: ZoneConfig[];
  selectedCameraId: string;
  onSelectCamera: (id: string) => void;
  isRunning: boolean;
  metrics: PipelineMetrics;
  incidents: IncidentRecord[];
  tracks: TrackedObject[];
  telemetryHistory: TelemetrySample[];
  onQuickLaunchNode: (camId: string) => void;
  onNavigate: (view: 'live-surveillance' | 'incident-timeline' | 'restricted-zones' | 'reports') => void;
}

export const CommandCenterView: React.FC<CommandCenterProps> = ({
  cameras,
  zones,
  selectedCameraId,
  onSelectCamera,
  isRunning,
  metrics,
  incidents,
  tracks,
  telemetryHistory,
  onQuickLaunchNode,
  onNavigate,
}) => {
  const unackCount = incidents.filter((i) => !i.acknowledged).length;
  const criticalCount = incidents.filter((i) => i.severity === 'critical').length;

  const classCounts: Record<string, number> = {};
  for (const t of tracks) {
    classCounts[t.class] = (classCounts[t.class] || 0) + 1;
  }
  for (const inc of incidents) {
    if (!classCounts[inc.object_class]) {
      classCounts[inc.object_class] = 0;
    }
  }
  const barData = Object.entries(classCounts)
    .filter(([, count]) => count > 0)
    .map(([label, value]) => ({ label, value, color: '#06b6d4' }));

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400 mb-1">Configured Cameras</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-white">{cameras.length}</div>
          <div className="text-xs text-slate-400 mt-1">Active node · {selectedCameraId}</div>
        </div>
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400 mb-1">Active Alerts (Unacknowledged)</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-amber-400">{unackCount}</div>
          <div className="text-xs text-slate-400 mt-1">Critical severity · {criticalCount}</div>
        </div>
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400 mb-1">Session Detections / Track IDs</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-cyan-300">
            {metrics.totalDetections} <span className="text-sm text-slate-400">/ {metrics.uniqueTrackIds}</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">Active tracks · {metrics.activeTracks}</div>
        </div>
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400 mb-1">Measured Processing Rate</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-emerald-400">
            {metrics.fps.toFixed(1)} <span className="text-xs text-slate-400">FPS</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Inference latency · {metrics.inferenceMs.toFixed(1)} ms
          </div>
        </div>
      </div>

      {/* 10-Location Perimeter Optical Matrix */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              10-Location Perimeter Optical Node Matrix (Select Any Sector for Real-Time AI Inference)
            </h2>
            <p className="text-xs text-slate-400">
              Ten distinct surveillance locations backed by dedicated optical feeds and independent restricted zones in SQLite.
            </p>
          </div>
          <button
            onClick={() => onQuickLaunchNode(selectedCameraId === 'CAM-11' ? 'CAM-01' : selectedCameraId)}
            className="px-3.5 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Launch Live AI Sweep
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {cameras
            .filter((c) => c.source_type === 'sample')
            .map((cam) => {
              const camZoneCount = zones.filter((z) => z.camera_id === cam.id && z.enabled).length;
              const isSelected = cam.id === selectedCameraId;
              return (
                <div
                  key={cam.id}
                  className={`rounded-lg overflow-hidden border bg-[#070B14] transition-colors ${
                    isSelected ? 'border-cyan-400' : 'border-slate-800'
                  }`}
                >
                  <div className="relative aspect-video bg-slate-950">
                    <img
                      src={resolveAssetUrl(cam.source_url)}
                      alt={`${cam.name} — ${cam.location_label}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-[#070B14] via-[#070B14]/85 to-transparent flex items-end justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-cyan-300 truncate">
                          {cam.id} · {camZoneCount} zone{camZoneCount === 1 ? '' : 's'}
                        </div>
                        <div className="text-xs font-medium text-white truncate">{cam.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{cam.location_label}</div>
                      </div>
                      <button
                        onClick={() => onQuickLaunchNode(cam.id)}
                        className="px-2 py-1 text-[10px] font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Run AI
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Polar Radar + Telemetry + Active Classes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 p-5 rounded-lg bg-[#0E1525] border border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">360° Polar Tactical Radar Scope</h2>
            <p className="text-xs text-slate-400">
              Optical-to-bearing contact projection · Zone breaches ring in crimson
            </p>
          </div>
          <TacticalRadarScope
            cameras={cameras}
            selectedCameraId={selectedCameraId}
            tracks={tracks}
            isRunning={isRunning}
          />
        </div>

        <div className="xl:col-span-5 p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Live Processing Telemetry</h2>
              <p className="text-xs text-slate-400">Measured detections and inference FPS over active session frames</p>
            </div>
            <button
              onClick={() => onNavigate('live-surveillance')}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Live Feed
            </button>
          </div>
          <TelemetryLineChart
            data={telemetryHistory.map((t) => ({ label: t.label, value: t.detections, secondary: t.fps }))}
            primaryLabel="Detections / frame"
            secondaryLabel="Processing FPS"
          />
        </div>

        <div className="xl:col-span-3 p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-white">Active Tracked Classes</h2>
            <span className="text-xs font-mono text-slate-400">Live Frame</span>
          </div>
          <HorizontalBarChart
            data={barData}
            emptyMessage="Launch any perimeter location above or start Live Surveillance to populate real object counts."
          />
        </div>
      </div>

      {/* Schematic + Recent Incidents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-5 rounded-lg bg-[#0E1525] border border-slate-800">
          <h2 className="font-display text-base font-semibold text-white mb-3">Sector Schematic Monitoring</h2>
          <GeospatialSchematic
            cameras={cameras}
            selectedCameraId={selectedCameraId}
            onSelectCamera={(id) => {
              onSelectCamera(id);
              onNavigate('live-surveillance');
            }}
          />
        </div>

        <div className="lg:col-span-6 p-5 rounded-lg bg-[#0E1525] border border-slate-800 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-semibold text-white">Recent Rule Events</h2>
            <button
              onClick={() => onNavigate('incident-timeline')}
              className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              View All Incidents
            </button>
          </div>

          {incidents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center border border-dashed border-slate-800 rounded-lg px-4">
              <p className="text-sm text-slate-300 mb-1">No incidents recorded yet.</p>
              <p className="text-xs text-slate-400 mb-4">
                Start Live Surveillance on a camera feed or sample CCTV scene to evaluate zones and tracking rules.
              </p>
              <button
                onClick={() => onNavigate('live-surveillance')}
                className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-md cursor-pointer"
              >
                Launch Detection Pipeline
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800 overflow-y-auto max-h-[290px]">
              {incidents.slice(0, 6).map((inc) => (
                <div key={inc.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-white">
                      <span
                        className={
                          inc.severity === 'critical'
                            ? 'text-rose-400'
                            : inc.severity === 'warning'
                            ? 'text-amber-400'
                            : 'text-cyan-400'
                        }
                      >
                        [{inc.severity.toUpperCase()}]
                      </span>{' '}
                      {inc.event_type}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {inc.timestamp.slice(11, 19)} UTC
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {inc.camera_id} · Track #{inc.track_id} ({inc.object_class}) · {inc.zone_name || 'Full Frame'}
                  </div>
                  <div className="text-xs text-slate-300">{inc.rule_summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface LivePipelineProps {
  modeTitle: string;
  modeDescription: string;
  cameras: CameraConfig[];
  selectedCameraId: string;
  onSelectCamera: (id: string) => void;
  sourceMode: 'sample' | 'webcam' | 'video';
  onChangeSourceMode: (mode: 'sample' | 'webcam' | 'video') => void;
  isRunning: boolean;
  isPaused: boolean;
  sweepMotionEnabled: boolean;
  onToggleSweepMotion: () => void;
  onStart: () => void;
  onPauseToggle: () => void;
  onStop: () => void;
  onUploadVideo: (file: File) => void;
  uploadedVideoName: string | null;
  onCaptureEvidence: () => void;
  sourceElement: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null;
  sourceDims: { width: number; height: number };
  frameTick?: number;
  opticalFilter: OpticalFilterMode;
  onChangeOpticalFilter: (mode: OpticalFilterMode) => void;
  tracks: TrackedObject[];
  zones: ZoneConfig[];
  motion: MotionMetrics;
  heatmapSnapshot?: { cols: number; rows: number; values: number[]; max: number };
  onResetHeatmap?: () => void;
  metrics: PipelineMetrics;
  settings: RuleSettings;
  onUpdateLocalSettings: (next: RuleSettings) => void;
}

export const LivePipelineView: React.FC<LivePipelineProps> = ({
  modeTitle,
  modeDescription,
  cameras,
  selectedCameraId,
  onSelectCamera,
  sourceMode,
  onChangeSourceMode,
  isRunning,
  isPaused,
  sweepMotionEnabled,
  onToggleSweepMotion,
  onStart,
  onPauseToggle,
  onStop,
  onUploadVideo,
  uploadedVideoName,
  onCaptureEvidence,
  sourceElement,
  sourceDims,
  frameTick = 0,
  opticalFilter,
  onChangeOpticalFilter,
  tracks,
  zones,
  motion,
  heatmapSnapshot,
  onResetHeatmap,
  metrics,
  settings,
  onUpdateLocalSettings,
}) => {
  const [showBoxes, setShowBoxes] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [showMotionGrid, setShowMotionGrid] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showZones, setShowZones] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
    if (!validTypes.includes(file.type) && !/\.(mp4|webm|ogg|mov)$/i.test(file.name)) {
      setFileError('Unsupported file format. Please upload MP4, WebM, MOV, or OGG video.');
      return;
    }
    if (file.size > 250 * 1024 * 1024) {
      setFileError('Video file exceeds 250 MB safety limit.');
      return;
    }
    onUploadVideo(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">{modeTitle}</h2>
          <p className="text-xs text-slate-400">{modeDescription}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isRunning ? (
            <button
              onClick={onStart}
              disabled={metrics.modelLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {metrics.modelLoading ? 'Loading Model...' : 'Start Feed'}
            </button>
          ) : (
            <>
              <button
                onClick={onPauseToggle}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-md cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop
              </button>
            </>
          )}
          <button
            onClick={onCaptureEvidence}
            disabled={!sourceElement}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-md disabled:opacity-40 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            Capture Snapshot
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Canvas Viewport */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#0E1525] border border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onChangeSourceMode('sample')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                  sourceMode === 'sample' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Sample CCTV Nodes
              </button>
              <button
                onClick={() => onChangeSourceMode('webcam')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                  sourceMode === 'webcam' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Live Webcam
              </button>
              <button
                onClick={() => onChangeSourceMode('video')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                  sourceMode === 'video' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Upload Video
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
              <span>FPS: {metrics.fps.toFixed(1)}</span>
              <span className="text-slate-600">·</span>
              <span>Inference: {metrics.inferenceMs.toFixed(1)} ms</span>
              <span className="text-slate-600">·</span>
              <span>Motion: {motion.activityPercent.toFixed(1)}%</span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  motion.tamperState && motion.tamperState !== 'nominal'
                    ? 'text-rose-400 font-semibold'
                    : 'text-emerald-400'
                }
              >
                Optical: {(motion.tamperState || 'nominal').toUpperCase()}
                {motion.meanLuma !== undefined ? ` (Luma ${motion.meanLuma.toFixed(0)})` : ''}
              </span>
            </div>
          </div>

          {sourceMode === 'sample' && (
            <div className="space-y-2.5 px-3 py-2.5 rounded-md bg-[#0E1525] border border-slate-800 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">
                  Location Feed ({cameras.filter((c) => c.source_type === 'sample').length} Locations):{' '}
                  <span className="text-cyan-300 font-mono">
                    {cameras.find((c) => c.id === selectedCameraId)?.location_label || selectedCameraId}
                  </span>
                </span>
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sweepMotionEnabled}
                    onChange={onToggleSweepMotion}
                    className="accent-cyan-400"
                  />
                  <span>Continuous Camera Pan Sweep (tests Track IDs &amp; crossings)</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {cameras
                  .filter((c) => c.source_type === 'sample')
                  .map((cam) => (
                    <button
                      key={cam.id}
                      onClick={() => onSelectCamera(cam.id)}
                      title={cam.location_label}
                      className={`px-2.5 py-1 rounded font-mono text-[11px] cursor-pointer transition-colors ${
                        selectedCameraId === cam.id
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'bg-[#070B14] border border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {cam.id} · {cam.name}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {sourceMode === 'video' && (
            <div className="p-3 rounded-md bg-[#0E1525] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span>Select MP4 / WebM Video</span>
                <input type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
              </label>
              <span className="text-xs font-mono text-slate-400">
                {uploadedVideoName ? `Loaded: ${uploadedVideoName}` : 'No local video file loaded yet'}
              </span>
            </div>
          )}

          {(fileError || metrics.lastError) && (
            <div className="p-3 rounded-md bg-rose-950/50 border border-rose-800 text-xs text-rose-200">
              {fileError || metrics.lastError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-md bg-[#0E1525] border border-slate-800 text-xs">
            <span className="text-slate-400">EO/IR Spectrum DSP Mode:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'rgb', label: 'Standard Optical' },
                  { id: 'thermal_ironbow', label: 'Thermal Ironbow' },
                  { id: 'nvg_phosphor', label: 'NVG Phosphor' },
                  { id: 'sobel_edge', label: 'Sobel Edge' },
                ] as const
              ).map((flt) => (
                <button
                  key={flt.id}
                  onClick={() => onChangeOpticalFilter(flt.id)}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer transition-colors ${
                    opticalFilter === flt.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-[#070B14] text-slate-300 border border-slate-800 hover:text-white'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>
          </div>

          <SurveillanceCanvas
            sourceElement={sourceElement}
            sourceWidth={sourceDims.width}
            sourceHeight={sourceDims.height}
            frameTick={frameTick}
            opticalFilter={opticalFilter}
            tracks={tracks}
            zones={zones.filter((z) => z.camera_id === selectedCameraId)}
            motion={motion}
            showBoxes={showBoxes}
            showTrails={showTrails}
            showMotionGrid={showMotionGrid}
            showHeatmap={showHeatmap}
            heatmapSnapshot={heatmapSnapshot}
            showZones={showZones}
          />

          {/* Overlay toggles */}
          <div className="flex flex-wrap items-center gap-5 px-1 text-xs text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} className="accent-cyan-400" />
              Bounding Boxes & Scores
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showTrails} onChange={(e) => setShowTrails(e.target.checked)} className="accent-cyan-400" />
              Movement Trails
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showZones} onChange={(e) => setShowZones(e.target.checked)} className="accent-cyan-400" />
              Restricted Zones & Tripwires
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showMotionGrid} onChange={(e) => setShowMotionGrid(e.target.checked)} className="accent-cyan-400" />
              Motion Activity Cells
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} className="accent-amber-400" />
              Spatial Heatmap
            </label>
            {onResetHeatmap && (
              <button
                type="button"
                onClick={onResetHeatmap}
                className="px-2.5 py-1 text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded cursor-pointer"
              >
                Reset Heatmap
              </button>
            )}
          </div>
        </div>

        {/* Right Side Control & Live Detections Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">Live Sector Radar Scope</h3>
            <TacticalRadarScope
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              tracks={tracks}
              isRunning={isRunning}
              compact
            />
          </div>
          <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
            <h3 className="font-display text-sm font-semibold text-white">Detection & Rule Parameters</h3>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">Confidence Threshold</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {(settings.confidenceThreshold * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.85}
                step={0.05}
                value={settings.confidenceThreshold}
                onChange={(e) =>
                  onUpdateLocalSettings({ ...settings, confidenceThreshold: Number(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">Motion Sensitivity Delta</span>
                <span className="font-mono text-emerald-300 tabular-nums">{settings.motionSensitivity}</span>
              </div>
              <input
                type="range"
                min={8}
                max={60}
                step={2}
                value={settings.motionSensitivity}
                onChange={(e) =>
                  onUpdateLocalSettings({ ...settings, motionSensitivity: Number(e.target.value) })
                }
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
              <div>
                <div className="text-slate-400">Active Tracks</div>
                <div className="font-mono text-lg font-bold tabular-nums text-white">{tracks.length}</div>
              </div>
              <div>
                <div className="text-slate-400">Unique Track IDs</div>
                <div className="font-mono text-lg font-bold tabular-nums text-cyan-300">
                  {metrics.uniqueTrackIds}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
            <h3 className="font-display text-sm font-semibold text-white mb-3">
              Active Frame Objects ({tracks.length})
            </h3>
            {tracks.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-800 rounded">
                Press Start Feed to run COCO-SSD object detection.
              </p>
            ) : (
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {tracks.map((t) => (
                  <div
                    key={t.trackId}
                    className="p-2.5 rounded bg-[#070B14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-white">
                        <span className="font-mono text-cyan-300">#{t.trackId}</span> · {t.class}
                      </div>
                      <div className="text-slate-400 font-mono tabular-nums">
                        ({t.center.x.toFixed(2)}, {t.center.y.toFixed(2)}) · v={t.velocity.toFixed(2)}/s
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-emerald-300">{(t.score * 100).toFixed(0)}%</div>
                      {t.insideZoneIds.length > 0 && (
                        <div className="text-rose-400">In Zone</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface RestrictedZonesProps {
  cameras: CameraConfig[];
  selectedCameraId: string;
  onSelectCamera: (id: string) => void;
  zones: ZoneConfig[];
  sourceElement: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null;
  sourceDims: { width: number; height: number };
  onSaveZone: (zone: Omit<ZoneConfig, 'id'>) => Promise<void>;
  onDeleteZone: (id: string) => Promise<void>;
  onToggleZone: (zone: ZoneConfig) => Promise<void>;
}

export const RestrictedZonesView: React.FC<RestrictedZonesProps> = ({
  cameras,
  selectedCameraId,
  onSelectCamera,
  zones,
  sourceElement,
  sourceDims,
  onSaveZone,
  onDeleteZone,
  onToggleZone,
}) => {
  const [drawMode, setDrawMode] = useState<'none' | 'restricted_polygon' | 'restricted_rect' | 'perimeter_line'>('restricted_polygon');
  const [draftPoints, setDraftPoints] = useState<Point2D[]>([]);
  const [zoneName, setZoneName] = useState('Restricted Sector Alpha');
  const [severity, setSeverity] = useState<SeverityLevel>('critical');
  const [directionMode, setDirectionMode] = useState<'entry' | 'exit' | 'bidirectional'>('bidirectional');
  const [saving, setSaving] = useState(false);

  const camZones = zones.filter((z) => z.camera_id === selectedCameraId);

  const handleCanvasClick = (pt: Point2D) => {
    if (drawMode === 'none') return;
    if (drawMode === 'perimeter_line') {
      if (draftPoints.length >= 2) setDraftPoints([pt]);
      else setDraftPoints([...draftPoints, pt]);
      return;
    }
    if (drawMode === 'restricted_rect') {
      if (draftPoints.length === 0) {
        setDraftPoints([pt]);
      } else {
        const p0 = draftPoints[0];
        const minX = Math.min(p0.x, pt.x);
        const maxX = Math.max(p0.x, pt.x);
        const minY = Math.min(p0.y, pt.y);
        const maxY = Math.max(p0.y, pt.y);
        setDraftPoints([
          { x: minX, y: minY },
          { x: maxX, y: minY },
          { x: maxX, y: maxY },
          { x: minX, y: maxY },
        ]);
      }
      return;
    }
    setDraftPoints([...draftPoints, pt]);
  };

  const handleSave = async () => {
    if (drawMode === 'none') return;
    const minPts = drawMode === 'perimeter_line' ? 2 : 3;
    if (draftPoints.length < minPts) return;
    setSaving(true);
    try {
      await onSaveZone({
        camera_id: selectedCameraId,
        name: zoneName.trim() || 'Virtual Zone',
        zone_type: drawMode,
        points: draftPoints,
        direction_mode: directionMode,
        severity,
        enabled: true,
      });
      setDraftPoints([]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Virtual Restricted Zones & Perimeter Lines</h2>
          <p className="text-xs text-slate-400">
            Click directly on the camera viewport to place normalized polygon vertices, rectangles, or directional tripwires.
          </p>
        </div>

        <select
          value={selectedCameraId}
          onChange={(e) => onSelectCamera(e.target.value)}
          className="px-3 py-2 text-xs bg-[#0E1525] border border-slate-700 rounded-md text-white"
        >
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} · {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-[#0E1525] border border-slate-800">
            <button
              onClick={() => {
                setDrawMode('restricted_polygon');
                setDraftPoints([]);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                drawMode === 'restricted_polygon' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Polygon Zone (3+ clicks)
            </button>
            <button
              onClick={() => {
                setDrawMode('restricted_rect');
                setDraftPoints([]);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                drawMode === 'restricted_rect' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Rectangle Zone (2 corners)
            </button>
            <button
              onClick={() => {
                setDrawMode('perimeter_line');
                setDraftPoints([]);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                drawMode === 'perimeter_line' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Perimeter Tripwire (2 points)
            </button>
            <span className="ml-auto text-xs font-mono text-slate-400">
              Draft vertices: {draftPoints.length}
            </span>
          </div>

          <SurveillanceCanvas
            sourceElement={sourceElement}
            sourceWidth={sourceDims.width}
            sourceHeight={sourceDims.height}
            tracks={[]}
            zones={camZones}
            motion={{ activityPercent: 0, activeRegions: [] }}
            showBoxes={false}
            showTrails={false}
            showZones={true}
            draftPoints={draftPoints}
            draftMode={drawMode}
            onCanvasClickPoint={handleCanvasClick}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-cyan-400" />
              Configure Draft Zone
            </h3>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Zone / Line Name</label>
              <input
                type="text"
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Alert Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white"
                >
                  <option value="informational">Informational</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Direction (Lines)</label>
                <select
                  value={directionMode}
                  onChange={(e) => setDirectionMode(e.target.value as 'entry' | 'exit' | 'bidirectional')}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white"
                >
                  <option value="bidirectional">Bidirectional</option>
                  <option value="entry">Entry Only</option>
                  <option value="exit">Exit Only</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={handleSave}
                disabled={saving || draftPoints.length < (drawMode === 'perimeter_line' ? 2 : 3)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Zone
              </button>
              <button
                onClick={() => setDraftPoints([])}
                className="px-3 py-2 text-xs text-slate-300 border border-slate-700 rounded-md hover:text-white cursor-pointer"
              >
                Clear Draft
              </button>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Active Zones on {selectedCameraId} ({camZones.length})
            </h3>
            {camZones.length === 0 ? (
              <p className="text-xs text-slate-400">No zones configured for this camera yet.</p>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto">
                {camZones.map((z) => (
                  <div key={z.id} className="p-2.5 rounded bg-[#070B14] border border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-medium text-white">{z.name}</div>
                      <div className="text-slate-400 font-mono">
                        {z.zone_type} · {z.severity} · {z.points.length} pts
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onToggleZone(z)}
                        className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer ${
                          z.enabled ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {z.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => onDeleteZone(z.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        aria-label={`Delete ${z.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const TrackingAnalyticsView: React.FC<{
  tracks: TrackedObject[];
  incidents: IncidentRecord[];
  telemetryHistory: TelemetrySample[];
  metrics: PipelineMetrics;
}> = ({ tracks, incidents, telemetryHistory, metrics }) => {
  const incidentByClass: Record<string, number> = {};
  for (const inc of incidents) {
    incidentByClass[inc.object_class] = (incidentByClass[inc.object_class] || 0) + 1;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Tracking & Video Analytics</h2>
        <p className="text-xs text-slate-400">
          Explainable statistics derived strictly from recorded session detections, active Track IDs, and stored SQLite incidents.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
          <h3 className="font-display text-sm font-semibold text-white mb-4">
            Detection & FPS Time Series
          </h3>
          <TelemetryLineChart
            data={telemetryHistory.map((t) => ({ label: t.label, value: t.detections, secondary: t.fps }))}
            primaryLabel="Objects Detected"
            secondaryLabel="FPS"
          />
        </div>

        <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
          <h3 className="font-display text-sm font-semibold text-white mb-4">
            Recorded Incident Object-Class Distribution
          </h3>
          <HorizontalBarChart
            data={Object.entries(incidentByClass).map(([label, value]) => ({
              label,
              value,
              color: '#10b981',
            }))}
            emptyMessage="No incidents recorded yet. Trigger a zone or tripwire event to view distribution."
          />
        </div>
      </div>

      {/* Active Tracks Table */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
            <Move className="w-4 h-4 text-cyan-400" />
            Live Multi-Object Tracker State
          </h3>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Total Detections: {metrics.totalDetections} · Unique Track IDs: {metrics.uniqueTrackIds}
          </span>
        </div>

        {tracks.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-800 rounded">
            No active tracks in the current frame. Start Live Surveillance to inspect tracked trajectories.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-4 font-medium">Track ID</th>
                  <th className="py-2 pr-4 font-medium">Class</th>
                  <th className="py-2 pr-4 font-medium text-right">Confidence</th>
                  <th className="py-2 pr-4 font-medium text-right">Normalized Center</th>
                  <th className="py-2 pr-4 font-medium text-right">Velocity (/s)</th>
                  <th className="py-2 pr-4 font-medium text-right">Stationary (s)</th>
                  <th className="py-2 font-medium">Zones Occupied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {tracks.map((t) => (
                  <tr key={t.trackId} className="hover:bg-slate-900/50">
                    <td className="py-2.5 pr-4 text-cyan-300">#{t.trackId}</td>
                    <td className="py-2.5 pr-4 font-sans text-white capitalize">{t.class}</td>
                    <td className="py-2.5 pr-4 text-right text-emerald-300">{(t.score * 100).toFixed(1)}%</td>
                    <td className="py-2.5 pr-4 text-right text-slate-300">
                      ({t.center.x.toFixed(2)}, {t.center.y.toFixed(2)})
                    </td>
                    <td className="py-2.5 pr-4 text-right text-slate-300">{t.velocity.toFixed(3)}</td>
                    <td className="py-2.5 pr-4 text-right text-slate-300">{t.stationarySeconds.toFixed(1)}s</td>
                    <td className="py-2.5 font-sans text-slate-300">
                      {t.insideZoneIds.length > 0 ? t.insideZoneIds.join(', ') : 'Outside Zones'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
