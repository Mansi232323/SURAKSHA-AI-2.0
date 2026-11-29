import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Camera,
  Clock,
  Cpu,
  FileBarChart,
  Film,
  Home,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Radar,
  Scan,
  ShieldAlert,
  Video,
  X,
} from 'lucide-react';
import type {
  AuditLogRecord,
  AuthStatus,
  CameraConfig,
  EdgeTelemetryRecord,
  EvidenceRecord,
  IncidentRecord,
  MotionMetrics,
  NavSection,
  OpticalFilterMode,
  PipelineMetrics,
  RuleSettings,
  TrackedObject,
  ZoneConfig,
} from './types/surveillance';
import { detectorInstance } from './engine/detector';
import { MultiObjectTracker } from './engine/tracker';
import { MotionDetector } from './engine/motionDetector';
import { RuleEventEngine } from './engine/eventEngine';
import { SpatialHeatmap } from './engine/heatmapEngine';
import {
  DEFAULT_CAMERAS,
  DEFAULT_ZONES,
  readStaticStore,
  resolveAssetUrl,
  writeStaticStore,
} from './data/defaultSeedData';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import {
  CommandCenterView,
  LivePipelineView,
  RestrictedZonesView,
  TrackingAnalyticsView,
  type TelemetrySample,
} from './components/MonitoringViews';
import {
  AboutProjectView,
  AlertManagementView,
  CameraConfigView,
  EvidenceGalleryView,
  IncidentTimelineView,
  ReportsView,
  SystemDiagnosticsView,
} from './components/OperationsViews';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'command-center', label: 'Command Center', icon: LayoutDashboard },
  { id: 'live-surveillance', label: 'Live Surveillance', icon: Video },
  { id: 'video-intelligence', label: 'Video Intelligence', icon: Film },
  { id: 'object-detection', label: 'Object Detection', icon: Scan },
  { id: 'tracking-analytics', label: 'Tracking Analytics', icon: Radar },
  { id: 'restricted-zones', label: 'Restricted Zones', icon: ShieldAlert },
  { id: 'alert-management', label: 'Alert Management', icon: Bell },
  { id: 'incident-timeline', label: 'Incident Timeline', icon: Clock },
  { id: 'evidence-gallery', label: 'Evidence Gallery', icon: ImageIcon },
  { id: 'reports', label: 'Reports', icon: FileBarChart },
  { id: 'camera-config', label: 'Camera Configuration', icon: Camera },
  { id: 'system-diagnostics', label: 'System Diagnostics', icon: Cpu },
  { id: 'about', label: 'About the Project', icon: Info },
];

const DEFAULT_SETTINGS: RuleSettings = {
  confidenceThreshold: 0.45,
  loiteringSeconds: 6,
  abandonedSeconds: 8,
  motionSensitivity: 22,
  maxLostFrames: 12,
  maxPersonDensity: 4,
  maxVehicleCount: 3,
  enableTamperMonitor: true,
  autoCaptureEvidence: true,
  enabledClasses: ['person', 'car', 'truck', 'bus', 'motorcycle', 'bicycle', 'backpack', 'suitcase', 'handbag'],
};

export default function App() {
  const [activeView, setActiveView] = useState<NavSection>('landing');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Auth held strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    claimed: false,
    envOverrideActive: false,
    authenticated: false,
    user: null,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Backend-backed or static browser-storage mode
  const [backendMode, setBackendMode] = useState<'sqlite' | 'static-browser'>('sqlite');
  const [cameras, setCameras] = useState<CameraConfig[]>(DEFAULT_CAMERAS);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('CAM-01');
  const [zones, setZones] = useState<ZoneConfig[]>(DEFAULT_ZONES);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [evidence, setEvidence] = useState<EvidenceRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [edgeTelemetry, setEdgeTelemetry] = useState<EdgeTelemetryRecord[]>([]);
  const [settings, setSettings] = useState<RuleSettings>(DEFAULT_SETTINGS);

  // Pipeline state
  const [sourceMode, setSourceMode] = useState<'sample' | 'webcam' | 'video'>('sample');
  const [opticalFilter, setOpticalFilter] = useState<OpticalFilterMode>('rgb');
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sweepMotionEnabled, setSweepMotionEnabled] = useState(true);
  const [uploadedVideoName, setUploadedVideoName] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackedObject[]>([]);
  const [motion, setMotion] = useState<MotionMetrics>({ activityPercent: 0, activeRegions: [] });
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySample[]>([]);
  const [metrics, setMetrics] = useState<PipelineMetrics>({
    modelLoaded: false,
    modelLoading: false,
    backendName: 'initializing',
    fps: 0,
    inferenceMs: 0,
    activeTracks: 0,
    totalDetections: 0,
    uniqueTrackIds: 0,
    motionPercent: 0,
    lastError: null,
    lastFrameAt: null,
  });

  // Media elements & engines
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const sweepCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const videoObjectUrlRef = useRef<string | null>(null);
  const [activeElement, setActiveElement] = useState<HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null>(null);
  const [sourceDims, setSourceDims] = useState({ width: 960, height: 540 });
  const [frameTick, setFrameTick] = useState(0);

  const trackerRef = useRef(new MultiObjectTracker());
  const motionRef = useRef(new MotionDetector());
  const eventEngineRef = useRef(new RuleEventEngine());
  const heatmapRef = useRef(new SpatialHeatmap());
  const [heatmapSnapshot, setHeatmapSnapshot] = useState(() => heatmapRef.current.getSnapshot());
  const loopActiveRef = useRef(false);
  const pausedRef = useRef(false);
  pausedRef.current = isPaused;

  // Refs to read latest values inside rAF/async loop
  const zonesRef = useRef(zones);
  zonesRef.current = zones;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const selectedCamRef = useRef(selectedCameraId);
  selectedCamRef.current = selectedCameraId;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const sweepEnabledRef = useRef(sweepMotionEnabled);
  sweepEnabledRef.current = sweepMotionEnabled;
  const sourceModeRef = useRef(sourceMode);
  sourceModeRef.current = sourceMode;
  const backendModeRef = useRef(backendMode);
  backendModeRef.current = backendMode;

  const authHeaders = useCallback(
    (tokenOverride?: string | null): HeadersInit => {
      const tok = tokenOverride ?? authTokenRef.current;
      return tok
        ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }
        : { 'Content-Type': 'application/json' };
    },
    []
  );

  // Initial load of SQLite state (or graceful browser-local fallback on static hosts like GitHub Pages)
  const loadInitialData = useCallback(async (token?: string | null) => {
    try {
      const [authRes, camRes, zoneRes, incRes, evRes, setRes, edgeRes] = await Promise.all([
        fetch('/api/auth/status', { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
        fetch('/api/cameras'),
        fetch('/api/zones'),
        fetch('/api/incidents'),
        fetch('/api/evidence'),
        fetch('/api/settings'),
        fetch('/api/edge-telemetry'),
      ]);

      const camCt = camRes.headers.get('content-type') || '';
      if (!camRes.ok || !camCt.includes('application/json')) {
        throw new Error('STATIC_HOST');
      }

      setBackendMode('sqlite');
      if (authRes.ok) setAuthStatus(await authRes.json());
      if (camRes.ok) {
        const d = await camRes.json();
        setCameras(d.cameras || DEFAULT_CAMERAS);
      }
      if (zoneRes.ok) {
        const d = await zoneRes.json();
        setZones(d.zones || DEFAULT_ZONES);
      }
      if (incRes.ok) {
        const d = await incRes.json();
        setIncidents(d.incidents || []);
      }
      if (evRes.ok) {
        const d = await evRes.json();
        setEvidence(d.evidence || []);
      }
      if (setRes.ok) {
        const d = await setRes.json();
        if (d.settings?.confidenceThreshold) {
          setSettings({ ...DEFAULT_SETTINGS, ...d.settings });
        }
      }
      if (edgeRes.ok) {
        const d = await edgeRes.json();
        setEdgeTelemetry(d.telemetry || []);
      }
      if (token) {
        const auditRes = await fetch('/api/audit-logs', { headers: { Authorization: `Bearer ${token}` } });
        if (auditRes.ok) {
          const d = await auditRes.json();
          setAuditLogs(d.logs || []);
        }
      }
    } catch {
      const staticData = readStaticStore(DEFAULT_SETTINGS);
      setBackendMode('static-browser');
      setCameras(staticData.cameras);
      setZones(staticData.zones);
      setIncidents(staticData.incidents);
      setEvidence(staticData.evidence);
      setEdgeTelemetry(staticData.edgeTelemetry);
      if (staticData.settings) setSettings(staticData.settings);
      setMetrics((prev) => ({ ...prev, lastError: null }));
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load sample image whenever selectedCameraId changes in sample mode or restricted-zones
  useEffect(() => {
    const cam = cameras.find((c) => c.id === selectedCameraId);
    if (!cam) return;
    trackerRef.current.reset();
    motionRef.current.reset();
    heatmapRef.current.reset();
    setHeatmapSnapshot(heatmapRef.current.getSnapshot());
    if (sourceMode === 'sample' || activeView === 'restricted-zones') {
      const url = resolveAssetUrl(
        cam.source_type === 'sample' ? cam.source_url : './src/assets/images/sample_gate_feed_1795934158706.jpg'
      );
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageRef.current = img;
        setSourceDims({ width: img.naturalWidth || 960, height: img.naturalHeight || 540 });
        if (sourceMode === 'sample' || activeView === 'restricted-zones') {
          setActiveElement(img);
        }
      };
      img.src = url;
    }
  }, [cameras, selectedCameraId, sourceMode, activeView]);

  const stopMediaResources = useCallback(() => {
    loopActiveRef.current = false;
    setIsRunning(false);
    setIsPaused(false);
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopMediaResources();
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
      }
    };
  }, [stopMediaResources]);

  const captureFrameDataUrl = useCallback(
    (source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement, currentTracks: TrackedObject[]): string | null => {
      try {
        const c = document.createElement('canvas');
        c.width = 640;
        c.height = 360;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(source, 0, 0, c.width, c.height);

        for (const t of currentTracks) {
          const [nx, ny, nw, nh] = t.normBbox;
          ctx.strokeStyle = t.insideZoneIds.length > 0 ? '#ef4444' : '#06b6d4';
          ctx.lineWidth = 2;
          ctx.strokeRect(nx * c.width, ny * c.height, nw * c.width, nh * c.height);
          ctx.fillStyle = 'rgba(7,11,20,0.85)';
          ctx.fillRect(nx * c.width, Math.max(0, ny * c.height - 16), 110, 16);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '10px monospace';
          ctx.fillText(`#${t.trackId} ${t.class}`, nx * c.width + 4, Math.max(12, ny * c.height - 4));
        }

        ctx.fillStyle = 'rgba(7,11,20,0.82)';
        ctx.fillRect(0, c.height - 20, c.width, 20);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px monospace';
        ctx.fillText(`SURAKSHA AI 2.0 | ${selectedCamRef.current} | ${new Date().toISOString()}`, 8, c.height - 6);

        return c.toDataURL('image/jpeg', 0.78);
      } catch {
        return null;
      }
    },
    []
  );

  const persistIncidentAndEvidence = useCallback(
    async (inc: IncidentRecord, frameSource: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement, currentTracks: TrackedObject[]) => {
      let evId = '';
      if (settingsRef.current.autoCaptureEvidence && (inc.severity === 'critical' || inc.severity === 'warning')) {
        const dataUrl = captureFrameDataUrl(frameSource, currentTracks);
        if (dataUrl) {
          evId = `EVD-${Date.now()}-${inc.track_id}`;
          const evRecord: EvidenceRecord = {
            id: evId,
            incident_id: inc.id,
            camera_id: inc.camera_id,
            timestamp: inc.timestamp,
            event_type: inc.event_type,
            object_class: inc.object_class,
            track_id: inc.track_id,
            image_data_url: dataUrl,
            metadata_json: JSON.stringify({ confidence: inc.confidence, zone: inc.zone_name }),
          };
          setEvidence((prev) => {
            const next = [evRecord, ...prev].slice(0, 80);
            if (backendModeRef.current === 'static-browser') {
              writeStaticStore({ evidence: next });
            }
            return next;
          });
          if (backendModeRef.current === 'sqlite' && authTokenRef.current) {
            fetch('/api/evidence', {
              method: 'POST',
              headers: authHeaders(),
              body: JSON.stringify({
                ...evRecord,
                metadata: { confidence: inc.confidence, zone: inc.zone_name },
              }),
            }).catch(() => undefined);
          }
        }
      }

      const finalInc = { ...inc, evidence_id: evId };
      setIncidents((prev) => {
        const next = [finalInc, ...prev].slice(0, 200);
        if (backendModeRef.current === 'static-browser') {
          writeStaticStore({ incidents: next });
        }
        return next;
      });

      if (backendModeRef.current === 'sqlite' && authTokenRef.current) {
        fetch('/api/incidents', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify(finalInc),
        }).catch(() => undefined);
      }
    },
    [authHeaders, captureFrameDataUrl]
  );

  const runLoop = useCallback(async () => {
    let lastTick = performance.now();
    let frameCounter = 0;

    while (loopActiveRef.current) {
      if (pausedRef.current) {
        await new Promise((r) => setTimeout(r, 120));
        continue;
      }

      const mode = sourceModeRef.current;
      let inputElement: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null = null;
      let frameW = 960;
      let frameH = 540;

      if (mode === 'sample') {
        const img = imageRef.current;
        if (!img || !img.complete || img.naturalWidth === 0) {
          await new Promise((r) => setTimeout(r, 100));
          continue;
        }
        if (sweepEnabledRef.current) {
          if (!sweepCanvasRef.current) {
            sweepCanvasRef.current = document.createElement('canvas');
            sweepCanvasRef.current.width = 960;
            sweepCanvasRef.current.height = 540;
          }
          const sc = sweepCanvasRef.current;
          const sctx = sc.getContext('2d');
          if (sctx) {
            // Smooth sinusoidal pan across high-res CCTV sample frame to produce real moving pixels for tracker/tripwire testing
            const phase = (Math.sin(performance.now() * 0.00055) + 1) / 2;
            const cropW = img.naturalWidth * 0.78;
            const cropH = img.naturalHeight * 0.78;
            const sx = (img.naturalWidth - cropW) * phase;
            const sy = (img.naturalHeight - cropH) * 0.5;
            sctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, sc.width, sc.height);
            inputElement = sc;
          }
        } else {
          inputElement = img;
          frameW = img.naturalWidth;
          frameH = img.naturalHeight;
        }
      } else {
        const vid = videoRef.current;
        if (!vid || vid.readyState < 2 || vid.videoWidth === 0) {
          await new Promise((r) => setTimeout(r, 80));
          continue;
        }
        inputElement = vid;
        frameW = vid.videoWidth;
        frameH = vid.videoHeight;
      }

      if (!inputElement) {
        await new Promise((r) => setTimeout(r, 100));
        continue;
      }

      try {
        const curSettings = settingsRef.current;
        const motionRes = motionRef.current.analyze(inputElement, curSettings.motionSensitivity);
        const { detections, inferenceMs } = await detectorInstance.detect(
          inputElement,
          curSettings.confidenceThreshold,
          curSettings.enabledClasses
        );

        if (!loopActiveRef.current) break;

        const nowMs = Date.now();
        const activeTracks = trackerRef.current.update(
          detections,
          frameW,
          frameH,
          nowMs,
          curSettings.maxLostFrames
        );

        const newIncidents = eventEngineRef.current.evaluate(
          selectedCamRef.current,
          activeTracks,
          zonesRef.current,
          motionRes,
          curSettings,
          nowMs
        );

        for (const inc of newIncidents) {
          await persistIncidentAndEvidence(inc, inputElement, activeTracks);
        }

        const nowPerf = performance.now();
        const dt = Math.max(1, nowPerf - lastTick);
        lastTick = nowPerf;
        const instantFps = 1000 / dt;
        const stats = trackerRef.current.getStats();

        heatmapRef.current.accumulate(activeTracks);
        setHeatmapSnapshot(heatmapRef.current.getSnapshot());
        setTracks(activeTracks);
        setMotion(motionRes);
        setFrameTick((n) => (n + 1) % 1_000_000);
        if (mode === 'sample') {
          setActiveElement(inputElement);
        }

        setMetrics((prev) => ({
          ...prev,
          modelLoaded: true,
          modelLoading: false,
          backendName: detectorInstance.getBackendName(),
          fps: prev.fps === 0 ? instantFps : prev.fps * 0.7 + instantFps * 0.3,
          inferenceMs,
          activeTracks: activeTracks.length,
          totalDetections: stats.totalDetections,
          uniqueTrackIds: stats.uniqueTrackIds,
          motionPercent: motionRes.activityPercent,
          lastError: null,
          lastFrameAt: new Date().toISOString(),
        }));

        frameCounter++;
        if (frameCounter % 3 === 0) {
          const tsLabel = new Date().toTimeString().slice(0, 8);
          setTelemetryHistory((prev) =>
            [...prev, { label: tsLabel, fps: Number(instantFps.toFixed(1)), detections: detections.length }].slice(-24)
          );
        }
      } catch (err) {
        setMetrics((prev) => ({
          ...prev,
          lastError: err instanceof Error ? err.message : 'Inference pipeline error.',
        }));
      }

      // Yield briefly to keep UI responsive
      await new Promise((r) => setTimeout(r, 30));
    }
  }, [persistIncidentAndEvidence]);

  const handleStartPipeline = async () => {
    setMetrics((prev) => ({ ...prev, modelLoading: true, lastError: null }));
    trackerRef.current.reset();
    motionRef.current.reset();
    eventEngineRef.current.reset();
    heatmapRef.current.reset();
    setHeatmapSnapshot(heatmapRef.current.getSnapshot());

    try {
      await detectorInstance.loadModel();

      const activeMode = sourceModeRef.current;
      if (activeMode === 'webcam') {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Webcam API (MediaDevices) is unavailable in this browser context.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 960 }, height: { ideal: 540 } },
          audio: false,
        });
        webcamStreamRef.current = stream;
        if (!videoRef.current) videoRef.current = document.createElement('video');
        const vid = videoRef.current;
        vid.muted = true;
        vid.playsInline = true;
        vid.srcObject = stream;
        await vid.play();
        setSourceDims({ width: vid.videoWidth || 960, height: vid.videoHeight || 540 });
        setActiveElement(vid);
      } else if (activeMode === 'video') {
        if (!videoRef.current || !videoRef.current.src) {
          throw new Error('Please upload an MP4 or WebM video file before starting Video Intelligence.');
        }
        videoRef.current.loop = true;
        await videoRef.current.play();
        setSourceDims({
          width: videoRef.current.videoWidth || 960,
          height: videoRef.current.videoHeight || 540,
        });
        setActiveElement(videoRef.current);
      } else {
        const img = imageRef.current;
        if (img) {
          setActiveElement(img);
        }
      }

      setMetrics((prev) => ({
        ...prev,
        modelLoaded: true,
        modelLoading: false,
        backendName: detectorInstance.getBackendName(),
      }));
      loopActiveRef.current = true;
      setIsRunning(true);
      setIsPaused(false);
      void runLoop();
    } catch (err) {
      stopMediaResources();
      setMetrics((prev) => ({
        ...prev,
        modelLoading: false,
        lastError: err instanceof Error ? err.message : 'Failed to start feed.',
      }));
    }
  };

  const handleUploadVideo = (file: File) => {
    stopMediaResources();
    if (videoObjectUrlRef.current) URL.revokeObjectURL(videoObjectUrlRef.current);
    const url = URL.createObjectURL(file);
    videoObjectUrlRef.current = url;
    if (!videoRef.current) videoRef.current = document.createElement('video');
    videoRef.current.srcObject = null;
    videoRef.current.src = url;
    videoRef.current.muted = true;
    videoRef.current.playsInline = true;
    setUploadedVideoName(file.name);
    setSourceMode('video');
    setActiveElement(videoRef.current);
  };

  const handleChangeSourceMode = (mode: 'sample' | 'webcam' | 'video') => {
    if (isRunning) stopMediaResources();
    setSourceMode(mode);
    sourceModeRef.current = mode;
    if (mode === 'webcam') setSelectedCameraId('CAM-11');
    else if (mode === 'sample' && selectedCameraId === 'CAM-11') setSelectedCameraId('CAM-01');
  };

  const handleQuickLaunchNode = async (camId: string) => {
    stopMediaResources();
    setSourceMode('sample');
    sourceModeRef.current = 'sample';
    setSelectedCameraId(camId);
    selectedCamRef.current = camId;
    setSweepMotionEnabled(true);
    sweepEnabledRef.current = true;
    setActiveView('live-surveillance');

    const cam = cameras.find((c) => c.id === camId);
    if (cam && cam.source_type === 'sample') {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          imageRef.current = img;
          setSourceDims({ width: img.naturalWidth || 960, height: img.naturalHeight || 540 });
          setActiveElement(img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = resolveAssetUrl(cam.source_url);
      });
    }
    void handleStartPipeline();
  };

  const handleCaptureSnapshot = async () => {
    if (!activeElement) return;
    const dataUrl = captureFrameDataUrl(activeElement, tracks);
    if (!dataUrl) return;
    const ev: EvidenceRecord = {
      id: `EVD-${Date.now()}`,
      incident_id: '',
      camera_id: selectedCameraId,
      timestamp: new Date().toISOString(),
      event_type: 'MANUAL_SNAPSHOT',
      object_class: tracks[0]?.class || 'scene',
      track_id: tracks[0]?.trackId || 0,
      image_data_url: dataUrl,
      metadata_json: JSON.stringify({ activeTracks: tracks.length }),
    };
    setEvidence((prev) => {
      const next = [ev, ...prev];
      if (backendMode === 'static-browser') writeStaticStore({ evidence: next });
      return next;
    });
    if (backendMode === 'static-browser') {
      setBannerMessage('Annotated evidence frame captured and saved in browser storage.');
    } else if (authToken) {
      await fetch('/api/evidence', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ ...ev, metadata: { activeTracks: tracks.length } }),
      });
      setBannerMessage('Annotated evidence frame captured and saved to SQLite.');
    } else {
      setBannerMessage('Snapshot captured in session memory. Sign in to persist snapshots to SQLite.');
    }
  };

  const requireAuthPrompt = (): boolean => {
    if (backendMode === 'static-browser') return false;
    if (authToken) return true;
    setAuthModalOpen(true);
    return false;
  };

  const handleSaveZone = async (zone: Omit<ZoneConfig, 'id'>) => {
    const id = `ZONE-${Date.now()}`;
    const nextZone: ZoneConfig = { ...zone, id };
    setZones((prev) => {
      const next = [nextZone, ...prev];
      if (backendMode === 'static-browser') writeStaticStore({ zones: next });
      return next;
    });
    if (!requireAuthPrompt()) return;
    const res = await fetch('/api/zones', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(nextZone),
    });
    if (res.ok) loadInitialData(authToken);
  };

  const handleDeleteZone = async (id: string) => {
    setZones((prev) => {
      const next = prev.filter((z) => z.id !== id);
      if (backendMode === 'static-browser') writeStaticStore({ zones: next });
      return next;
    });
    if (!requireAuthPrompt()) return;
    await fetch(`/api/zones/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    loadInitialData(authToken);
  };

  const handleToggleZone = async (zone: ZoneConfig) => {
    const updated = { ...zone, enabled: !zone.enabled };
    setZones((prev) => {
      const next = prev.map((z) => (z.id === zone.id ? updated : z));
      if (backendMode === 'static-browser') writeStaticStore({ zones: next });
      return next;
    });
    if (!requireAuthPrompt()) return;
    await fetch('/api/zones', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(updated),
    });
  };

  const handleSaveSettings = async (next: RuleSettings) => {
    setSettings(next);
    if (backendMode === 'static-browser') {
      writeStaticStore({ settings: next });
      return;
    }
    if (!requireAuthPrompt()) return;
    await fetch('/api/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ settings: next }),
    });
    loadInitialData(authToken);
  };

  const handleAcknowledgeIncident = async (id: string) => {
    setIncidents((prev) => {
      const next = prev.map((i) => (i.id === id ? { ...i, acknowledged: 1 } : i));
      if (backendMode === 'static-browser') writeStaticStore({ incidents: next });
      return next;
    });
    if (!requireAuthPrompt()) return;
    await fetch(`/api/incidents/${encodeURIComponent(id)}/ack`, {
      method: 'PATCH',
      headers: authHeaders(),
    });
    loadInitialData(authToken);
  };

  const handleClearIncidents = async () => {
    if (backendMode === 'static-browser') {
      setIncidents([]);
      setEvidence([]);
      writeStaticStore({ incidents: [], evidence: [] });
      return;
    }
    if (!requireAuthPrompt()) return;
    await fetch('/api/incidents', { method: 'DELETE', headers: authHeaders() });
    setIncidents([]);
    setEvidence([]);
    loadInitialData(authToken);
  };

  const handleDeleteEvidence = async (id: string) => {
    setEvidence((prev) => {
      const next = prev.filter((e) => e.id !== id);
      if (backendMode === 'static-browser') writeStaticStore({ evidence: next });
      return next;
    });
    if (!requireAuthPrompt()) return;
    await fetch(`/api/evidence/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
  };

  const handleSaveCamera = async (cam: Omit<CameraConfig, 'updated_at'>) => {
    if (backendMode === 'static-browser') {
      const fullCam: CameraConfig = { ...cam, updated_at: new Date().toISOString() };
      setCameras((prev) => {
        const exists = prev.some((c) => c.id === fullCam.id);
        const next = exists ? prev.map((c) => (c.id === fullCam.id ? fullCam : c)) : [...prev, fullCam];
        writeStaticStore({ cameras: next });
        return next;
      });
      return;
    }
    if (!requireAuthPrompt()) return;
    await fetch('/api/cameras', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(cam),
    });
    loadInitialData(authToken);
  };

  const handleDeleteCamera = async (id: string) => {
    if (backendMode === 'static-browser') {
      setCameras((prev) => {
        const next = prev.filter((c) => c.id !== id);
        writeStaticStore({ cameras: next });
        return next;
      });
      return;
    }
    if (!requireAuthPrompt()) return;
    await fetch(`/api/cameras/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    loadInitialData(authToken);
  };

  const handleResetHeatmap = useCallback(() => {
    heatmapRef.current.reset();
    setHeatmapSnapshot(heatmapRef.current.getSnapshot());
  }, []);

  const handleIngestEdgeTelemetry = async (packet: {
    node_id: string;
    sensor_type: string;
    range_m: number | null;
    bearing_deg: number | null;
    cpu_temp_c: number | null;
    power_w: number | null;
    notes: string;
  }) => {
    if (backendMode === 'static-browser') {
      const row: EdgeTelemetryRecord = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        node_id: packet.node_id.trim().toUpperCase(),
        sensor_type: packet.sensor_type,
        range_m: packet.range_m,
        bearing_deg: packet.bearing_deg,
        cpu_temp_c: packet.cpu_temp_c,
        power_w: packet.power_w,
        notes: packet.notes,
      };
      setEdgeTelemetry((prev) => {
        const next = [row, ...prev].slice(0, 50);
        writeStaticStore({ edgeTelemetry: next });
        return next;
      });
      return;
    }
    if (!requireAuthPrompt()) return;
    await fetch('/api/edge-telemetry', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(packet),
    });
    loadInitialData(authToken);
  };

  const handleClearEdgeTelemetry = async () => {
    if (backendMode === 'static-browser') {
      setEdgeTelemetry([]);
      writeStaticStore({ edgeTelemetry: [] });
      return;
    }
    if (!requireAuthPrompt()) return;
    await fetch('/api/edge-telemetry', {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setEdgeTelemetry([]);
    loadInitialData(authToken);
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
    }
    setAuthToken(null);
    setAuditLogs([]);
    await loadInitialData(null);
  };

  if (activeView === 'landing') {
    return (
      <LandingPage
        onLaunch={(target = 'command-center') => {
          setActiveView(target);
        }}
      />
    );
  }

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Command Center';

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[260px] bg-[#0B1120] border-r border-slate-800 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <button
            onClick={() => setActiveView('landing')}
            className="font-display text-base font-bold tracking-tight text-white hover:text-cyan-300 transition-colors cursor-pointer"
          >
            SURAKSHA AI 2.0
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'video-intelligence' && !isRunning) {
                    setSourceMode('video');
                    sourceModeRef.current = 'video';
                  } else if (item.id === 'live-surveillance' && !isRunning && sourceMode === 'video' && !uploadedVideoName) {
                    setSourceMode('sample');
                    sourceModeRef.current = 'sample';
                  }
                  setActiveView(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2 text-xs">
          <button
            onClick={() => setActiveView('landing')}
            className="w-full flex items-center gap-2 px-3 py-2 text-slate-400 hover:text-white rounded hover:bg-slate-800/60 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Landing Overview</span>
          </button>
          <div className="text-[11px] text-slate-500 px-3">
            Research Prototype · Human-in-the-Loop
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 border-b border-slate-800 bg-[#070B14]/95 px-5 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="font-mono text-slate-500 hidden sm:inline">SURAKSHA AI 2.0</span>
              <span className="text-slate-600 hidden sm:inline">/</span>
              <span className="text-white font-medium truncate">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isRunning ? `RUNNING · ${metrics.fps.toFixed(1)} FPS` : 'PIPELINE STANDBY'}</span>
            </div>

            {backendMode === 'static-browser' ? (
              <span className="px-2.5 py-1 text-[11px] font-mono text-emerald-300 bg-emerald-950/50 border border-emerald-800/70 rounded">
                BROWSER AI MODE
              </span>
            ) : authStatus.authenticated && authStatus.user ? (
              <div className="flex items-center gap-2.5">
                <img
                  src="./src/assets/images/operator_avatar_1795934160057.jpg"
                  alt={authStatus.user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-slate-700"
                />
                <span className="hidden sm:inline text-xs text-slate-200 whitespace-nowrap">
                  {authStatus.user.displayName}
                </span>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                {!authStatus.claimed && !authStatus.envOverrideActive ? 'Claim Operator Access' : 'Operator Sign In'}
              </button>
            )}
          </div>
        </header>

        {bannerMessage && (
          <div className="mx-6 mt-4 p-3 rounded-md bg-cyan-950/50 border border-cyan-800/70 text-xs text-cyan-200 flex items-center justify-between gap-4">
            <span>{bannerMessage}</span>
            <button onClick={() => setBannerMessage(null)} className="text-cyan-300 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {backendMode === 'static-browser' ? (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-md bg-[#0E1525] border border-emerald-900/60 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Static Cloud Hosting Mode (GitHub Pages): Full TensorFlow.js COCO-SSD inference, 10 surveillance locations, zones, evidence frames, and exports run directly in your browser.
            </span>
          </div>
        ) : (
          !authStatus.authenticated && (
            <div className="mx-6 mt-4 px-4 py-2.5 rounded-md bg-[#0E1525] border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Live CV inference runs immediately in browser. Sign in to persist zones, incidents, evidence snapshots, and camera edits to SQLite.
              </span>
              <button
                onClick={() => setAuthModalOpen(true)}
                className="text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
              >
                {!authStatus.claimed && !authStatus.envOverrideActive ? 'Set Up Operator Password' : 'Sign In'}
              </button>
            </div>
          )
        )}

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'command-center' && (
            <CommandCenterView
              cameras={cameras}
              zones={zones}
              selectedCameraId={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              isRunning={isRunning}
              metrics={metrics}
              incidents={incidents}
              tracks={tracks}
              telemetryHistory={telemetryHistory}
              onQuickLaunchNode={handleQuickLaunchNode}
              onNavigate={(v) => setActiveView(v)}
            />
          )}

          {activeView === 'live-surveillance' && (
            <LivePipelineView
              modeTitle="Live AI Surveillance & Multi-Object Tracking"
              modeDescription="Process live webcam feeds, sample defence perimeter nodes, or uploaded videos with real-time COCO-SSD detection, EO/IR DSP filters, and zone rules."
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              sourceMode={sourceMode}
              onChangeSourceMode={handleChangeSourceMode}
              isRunning={isRunning}
              isPaused={isPaused}
              sweepMotionEnabled={sweepMotionEnabled}
              onToggleSweepMotion={() => setSweepMotionEnabled((s) => !s)}
              onStart={handleStartPipeline}
              onPauseToggle={() => setIsPaused((p) => !p)}
              onStop={stopMediaResources}
              onUploadVideo={handleUploadVideo}
              uploadedVideoName={uploadedVideoName}
              onCaptureEvidence={handleCaptureSnapshot}
              sourceElement={activeElement}
              sourceDims={sourceDims}
              frameTick={frameTick}
              opticalFilter={opticalFilter}
              onChangeOpticalFilter={setOpticalFilter}
              tracks={tracks}
              zones={zones}
              motion={motion}
              heatmapSnapshot={heatmapSnapshot}
              onResetHeatmap={handleResetHeatmap}
              metrics={metrics}
              settings={settings}
              onUpdateLocalSettings={setSettings}
            />
          )}

          {activeView === 'video-intelligence' && (
            <LivePipelineView
              modeTitle="Video Intelligence & Offline File Analysis"
              modeDescription="Upload MP4/WebM surveillance recordings to run frame-by-frame object detection, motion differencing, EO/IR enhancement, and rule extraction."
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              sourceMode={sourceMode}
              onChangeSourceMode={handleChangeSourceMode}
              isRunning={isRunning}
              isPaused={isPaused}
              sweepMotionEnabled={sweepMotionEnabled}
              onToggleSweepMotion={() => setSweepMotionEnabled((s) => !s)}
              onStart={handleStartPipeline}
              onPauseToggle={() => setIsPaused((p) => !p)}
              onStop={stopMediaResources}
              onUploadVideo={handleUploadVideo}
              uploadedVideoName={uploadedVideoName}
              onCaptureEvidence={handleCaptureSnapshot}
              sourceElement={activeElement}
              sourceDims={sourceDims}
              frameTick={frameTick}
              opticalFilter={opticalFilter}
              onChangeOpticalFilter={setOpticalFilter}
              tracks={tracks}
              zones={zones}
              motion={motion}
              heatmapSnapshot={heatmapSnapshot}
              onResetHeatmap={handleResetHeatmap}
              metrics={metrics}
              settings={settings}
              onUpdateLocalSettings={setSettings}
            />
          )}

          {activeView === 'object-detection' && (
            <LivePipelineView
              modeTitle="Multi-Class Object Detection Inspector"
              modeDescription="Tune confidence thresholds, toggle Thermal/NVG/Sobel DSP filters, and inspect real-time COCO-SSD bounding boxes."
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              sourceMode={sourceMode}
              onChangeSourceMode={handleChangeSourceMode}
              isRunning={isRunning}
              isPaused={isPaused}
              sweepMotionEnabled={sweepMotionEnabled}
              onToggleSweepMotion={() => setSweepMotionEnabled((s) => !s)}
              onStart={handleStartPipeline}
              onPauseToggle={() => setIsPaused((p) => !p)}
              onStop={stopMediaResources}
              onUploadVideo={handleUploadVideo}
              uploadedVideoName={uploadedVideoName}
              onCaptureEvidence={handleCaptureSnapshot}
              sourceElement={activeElement}
              sourceDims={sourceDims}
              frameTick={frameTick}
              opticalFilter={opticalFilter}
              onChangeOpticalFilter={setOpticalFilter}
              tracks={tracks}
              zones={zones}
              motion={motion}
              heatmapSnapshot={heatmapSnapshot}
              onResetHeatmap={handleResetHeatmap}
              metrics={metrics}
              settings={settings}
              onUpdateLocalSettings={setSettings}
            />
          )}

          {activeView === 'tracking-analytics' && (
            <TrackingAnalyticsView
              tracks={tracks}
              incidents={incidents}
              telemetryHistory={telemetryHistory}
              metrics={metrics}
            />
          )}

          {activeView === 'restricted-zones' && (
            <RestrictedZonesView
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              zones={zones}
              sourceElement={activeElement}
              sourceDims={sourceDims}
              onSaveZone={handleSaveZone}
              onDeleteZone={handleDeleteZone}
              onToggleZone={handleToggleZone}
            />
          )}

          {activeView === 'alert-management' && (
            <AlertManagementView settings={settings} onSaveSettings={handleSaveSettings} />
          )}

          {activeView === 'incident-timeline' && (
            <IncidentTimelineView
              incidents={incidents}
              evidence={evidence}
              onAcknowledge={handleAcknowledgeIncident}
              onClearAll={handleClearIncidents}
            />
          )}

          {activeView === 'evidence-gallery' && (
            <EvidenceGalleryView evidence={evidence} onDeleteEvidence={handleDeleteEvidence} />
          )}

          {activeView === 'reports' && (
            <ReportsView
              incidents={incidents}
              evidence={evidence}
              cameras={cameras}
              zones={zones}
              settings={settings}
              tracks={tracks}
              authStatus={authStatus}
            />
          )}

          {activeView === 'camera-config' && (
            <CameraConfigView
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              onSaveCamera={handleSaveCamera}
              onDeleteCamera={handleDeleteCamera}
            />
          )}

          {activeView === 'system-diagnostics' && (
            <SystemDiagnosticsView
              backendMode={backendMode}
              metrics={metrics}
              auditLogs={auditLogs}
              authStatus={authStatus}
              edgeTelemetry={edgeTelemetry}
              onIngestEdgeTelemetry={handleIngestEdgeTelemetry}
              onClearEdgeTelemetry={handleClearEdgeTelemetry}
            />
          )}

          {activeView === 'about' && <AboutProjectView />}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        authStatus={authStatus}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(token, nextStatus) => {
          setAuthToken(token);
          setAuthStatus(nextStatus);
          loadInitialData(token);
        }}
      />
    </div>
  );
}
