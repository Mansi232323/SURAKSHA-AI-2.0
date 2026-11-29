export type SeverityLevel = 'informational' | 'warning' | 'critical';

export type OpticalFilterMode = 'rgb' | 'thermal_ironbow' | 'nvg_phosphor' | 'sobel_edge';

export type NavSection =
  | 'landing'
  | 'command-center'
  | 'live-surveillance'
  | 'video-intelligence'
  | 'object-detection'
  | 'tracking-analytics'
  | 'restricted-zones'
  | 'alert-management'
  | 'incident-timeline'
  | 'evidence-gallery'
  | 'reports'
  | 'camera-config'
  | 'system-diagnostics'
  | 'about';

export interface Point2D {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface CameraConfig {
  id: string;
  name: string;
  source_type: 'webcam' | 'video' | 'sample' | 'rtsp_proxy';
  source_url: string;
  location_label: string;
  map_x: number;
  map_y: number;
  status: string;
  notes: string;
  updated_at: string;
}

export interface ZoneConfig {
  id: string;
  camera_id: string;
  name: string;
  zone_type: 'restricted_polygon' | 'restricted_rect' | 'perimeter_line';
  points: Point2D[];
  direction_mode: 'entry' | 'exit' | 'bidirectional';
  severity: SeverityLevel;
  enabled: boolean;
  created_at?: string;
}

export interface DetectionBox {
  bbox: [number, number, number, number]; // [x, y, width, height] in source pixels
  class: string;
  score: number;
}

export interface TrackedObject {
  trackId: number;
  class: string;
  score: number;
  bbox: [number, number, number, number]; // pixels
  normBbox: [number, number, number, number]; // normalized 0..1 [x, y, w, h]
  center: Point2D; // normalized 0..1
  prevCenter: Point2D;
  trail: Point2D[];
  firstSeenMs: number;
  lastSeenMs: number;
  lostFrames: number;
  velocity: number; // normalized units per second
  stationarySeconds: number;
  insideZoneIds: string[];
  zoneDwellSeconds: Record<string, number>;
}

export interface MotionRegion {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MotionMetrics {
  activityPercent: number;
  activeRegions: MotionRegion[];
  meanLuma?: number;
  lumaStdDev?: number;
  tamperState?: 'nominal' | 'blackout' | 'glare';
}

export interface IncidentRecord {
  id: string;
  timestamp: string;
  camera_id: string;
  zone_id: string;
  zone_name: string;
  event_type: string;
  severity: SeverityLevel;
  object_class: string;
  track_id: number;
  confidence: number;
  explanation: string;
  fact_summary: string;
  rule_summary: string;
  experimental_flag: number | boolean;
  evidence_id: string;
  acknowledged: number | boolean;
}

export interface EvidenceRecord {
  id: string;
  incident_id: string;
  camera_id: string;
  timestamp: string;
  event_type: string;
  object_class: string;
  track_id: number;
  image_data_url: string;
  metadata_json: string;
}

export interface AuditLogRecord {
  id: number;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  details: string;
}

export interface EdgeTelemetryRecord {
  id: number;
  timestamp: string;
  node_id: string;
  sensor_type: string;
  range_m: number | null;
  bearing_deg: number | null;
  cpu_temp_c: number | null;
  power_w: number | null;
  notes: string;
}

export interface RuleSettings {
  confidenceThreshold: number;
  loiteringSeconds: number;
  abandonedSeconds: number;
  motionSensitivity: number;
  maxLostFrames: number;
  maxPersonDensity: number;
  maxVehicleCount: number;
  enableTamperMonitor: boolean;
  autoCaptureEvidence: boolean;
  enabledClasses: string[];
}

export interface AuthUser {
  username: string;
  displayName: string;
  role: 'admin' | 'operator' | 'analyst';
}

export interface AuthStatus {
  claimed: boolean;
  envOverrideActive: boolean;
  authenticated: boolean;
  user: AuthUser | null;
}

export interface PipelineMetrics {
  modelLoaded: boolean;
  modelLoading: boolean;
  backendName: string;
  fps: number;
  inferenceMs: number;
  activeTracks: number;
  totalDetections: number;
  uniqueTrackIds: number;
  motionPercent: number;
  lastError: string | null;
  lastFrameAt: string | null;
}
