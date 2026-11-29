import type {
  CameraConfig,
  EdgeTelemetryRecord,
  EvidenceRecord,
  IncidentRecord,
  RuleSettings,
  ZoneConfig,
} from '../types/surveillance';

const STATIC_STORE_KEY = 'suraksha_ai_static_store_v1';

/**
 * Normalizes local asset paths so both root-hosted dev/Node mode and subpath static
 * hosting (e.g. https://<user>.github.io/SURAKSHA-AI-2.0/) resolve images reliably.
 */
export function resolveAssetUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/src/assets/')) {
    return `.${url}`;
  }
  return url;
}

const SEED_TIMESTAMP = '2026-11-28T00:00:00.000Z';

export const DEFAULT_CAMERAS: CameraConfig[] = [
  {
    id: 'CAM-01',
    name: 'North Vehicle Gate',
    source_type: 'sample',
    source_url: './src/assets/images/sample_gate_feed_1795934158706.jpg',
    location_label: 'Sector A · Vehicle Entry Barrier (North Gate)',
    map_x: 24,
    map_y: 30,
    status: 'ready',
    notes: 'Daylight vehicle entry gate with barrier arm, sedan, delivery truck, motorcycle, and pedestrians.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-02',
    name: 'Research Courtyard Plaza',
    source_type: 'sample',
    source_url: './src/assets/images/sample_courtyard_feed_1795934158889.jpg',
    location_label: 'Sector B · Central Pedestrian Plaza',
    map_x: 72,
    map_y: 34,
    status: 'ready',
    notes: 'Daylight courtyard plaza with pedestrians, bicycle, and unattended suitcase candidate.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-03',
    name: 'Airfield Apron Perimeter',
    source_type: 'sample',
    source_url: './src/assets/images/sample_airbase_apron_1795936898151.jpg',
    location_label: 'Sector C · Hangar Tarmac & Apron',
    map_x: 76,
    map_y: 74,
    status: 'ready',
    notes: 'Defence airfield apron with utility truck, service van, tarmac safety markings, and technicians.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-04',
    name: 'Forward Fence Sector',
    source_type: 'sample',
    source_url: './src/assets/images/sample_perimeter_fence_1795936898731.jpg',
    location_label: 'Sector D · Outer Razor-Wire Perimeter',
    map_x: 22,
    map_y: 74,
    status: 'ready',
    notes: 'Outer boundary fence feed with patrol sedan, motorcycle, guard booth, and pedestrian with backpack.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-05',
    name: 'Tactical Helipad Deck',
    source_type: 'sample',
    source_url: './src/assets/images/sample_helipad_deck_1795937819910.jpg',
    location_label: 'Sector E · South Helipad Landing Zone',
    map_x: 48,
    map_y: 18,
    status: 'ready',
    notes: 'Helipad apron with utility pickup truck, two ground crew personnel, and equipment case.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-06',
    name: 'Naval Supply Jetty',
    source_type: 'sample',
    source_url: './src/assets/images/sample_harbor_dock_1795937821216.jpg',
    location_label: 'Sector F · Coastal Supply Pier & Quay',
    map_x: 88,
    map_y: 52,
    status: 'ready',
    notes: 'Coastal jetty with cargo truck, two dockworkers with backpacks, shipping containers, and patrol craft.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-07',
    name: 'Convoy Highway Checkpoint',
    source_type: 'sample',
    source_url: './src/assets/images/sample_convoy_highway_1795937820079.jpg',
    location_label: 'Sector G · Logistics Highway Approach',
    map_x: 48,
    map_y: 86,
    status: 'ready',
    notes: 'Highway logistics checkpoint with box truck, sedans, service van, motorcycle rider, and guard.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-08',
    name: 'Radar & Telemetry Compound',
    source_type: 'sample',
    source_url: './src/assets/images/sample_radar_compound_1795937822239.jpg',
    location_label: 'Sector H · High-Ground Radome Ridge',
    map_x: 86,
    map_y: 20,
    status: 'ready',
    notes: 'Hillside radome station with SUV, service van, security booth, and field engineers.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-09',
    name: 'Rail Freight & Munitions Yard',
    source_type: 'sample',
    source_url: './src/assets/images/sample_rail_depot_1795937821101.jpg',
    location_label: 'Sector I · Rail Logistics Siding',
    map_x: 12,
    map_y: 50,
    status: 'ready',
    notes: 'Rail freight siding platform with logistics truck, car, and three workers with backpacks.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-10',
    name: 'River Bridge Chokepoint',
    source_type: 'sample',
    source_url: './src/assets/images/sample_bridge_crossing_1795937822049.jpg',
    location_label: 'Sector J · Tactical Bridge Approach',
    map_x: 86,
    map_y: 86,
    status: 'ready',
    notes: 'River bridge checkpoint with intercity bus, sedan, cyclist, pedestrian, and guard kiosk.',
    updated_at: SEED_TIMESTAMP,
  },
  {
    id: 'CAM-11',
    name: 'Local Optical Webcam Node',
    source_type: 'webcam',
    source_url: 'device:default',
    location_label: 'Sector K · Operator Desk Sensor',
    map_x: 50,
    map_y: 52,
    status: 'standby',
    notes: 'Authorized local webcam feed via browser MediaDevices API.',
    updated_at: SEED_TIMESTAMP,
  },
];

export const DEFAULT_ZONES: ZoneConfig[] = [
  {
    id: 'ZONE-GATE-INNER',
    camera_id: 'CAM-01',
    name: 'Restricted Barrier Buffer',
    zone_type: 'restricted_polygon',
    points: [
      { x: 0.34, y: 0.42 },
      { x: 0.72, y: 0.42 },
      { x: 0.76, y: 0.78 },
      { x: 0.3, y: 0.78 },
    ],
    direction_mode: 'bidirectional',
    severity: 'critical',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'LINE-GATE-ENTRY',
    camera_id: 'CAM-01',
    name: 'Gate Entry Tripwire',
    zone_type: 'perimeter_line',
    points: [
      { x: 0.22, y: 0.62 },
      { x: 0.78, y: 0.48 },
    ],
    direction_mode: 'entry',
    severity: 'warning',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-PLAZA-PILLAR',
    camera_id: 'CAM-02',
    name: 'East Walkway Sterile Zone',
    zone_type: 'restricted_rect',
    points: [
      { x: 0.68, y: 0.52 },
      { x: 0.88, y: 0.52 },
      { x: 0.88, y: 0.86 },
      { x: 0.68, y: 0.86 },
    ],
    direction_mode: 'bidirectional',
    severity: 'warning',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-APRON-HANGAR',
    camera_id: 'CAM-03',
    name: 'Hangar 3 Sterile Apron',
    zone_type: 'restricted_polygon',
    points: [
      { x: 0.45, y: 0.46 },
      { x: 0.86, y: 0.46 },
      { x: 0.86, y: 0.78 },
      { x: 0.45, y: 0.78 },
    ],
    direction_mode: 'bidirectional',
    severity: 'critical',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'LINE-APRON-TAXIWAY',
    camera_id: 'CAM-03',
    name: 'Tarmac Safety Line',
    zone_type: 'perimeter_line',
    points: [
      { x: 0.28, y: 0.76 },
      { x: 0.78, y: 0.64 },
    ],
    direction_mode: 'entry',
    severity: 'warning',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-FENCE-BUFFER',
    camera_id: 'CAM-04',
    name: 'Perimeter Fence Sterile Strip',
    zone_type: 'restricted_polygon',
    points: [
      { x: 0.36, y: 0.48 },
      { x: 0.74, y: 0.48 },
      { x: 0.74, y: 0.88 },
      { x: 0.36, y: 0.88 },
    ],
    direction_mode: 'bidirectional',
    severity: 'critical',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-HELIPAD-PAD',
    camera_id: 'CAM-05',
    name: 'Helipad Landing Clear Zone',
    zone_type: 'restricted_polygon',
    points: [
      { x: 0.28, y: 0.28 },
      { x: 0.78, y: 0.28 },
      { x: 0.84, y: 0.68 },
      { x: 0.24, y: 0.68 },
    ],
    direction_mode: 'bidirectional',
    severity: 'critical',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-JETTY-QUAY',
    camera_id: 'CAM-06',
    name: 'Naval Quay Loading Exclusion',
    zone_type: 'restricted_rect',
    points: [
      { x: 0.4, y: 0.36 },
      { x: 0.75, y: 0.36 },
      { x: 0.75, y: 0.75 },
      { x: 0.4, y: 0.75 },
    ],
    direction_mode: 'bidirectional',
    severity: 'warning',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'LINE-CONVOY-GATE',
    camera_id: 'CAM-07',
    name: 'Checkpoint Barrier Tripwire',
    zone_type: 'perimeter_line',
    points: [
      { x: 0.38, y: 0.64 },
      { x: 0.86, y: 0.64 },
    ],
    direction_mode: 'entry',
    severity: 'critical',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-RADAR-FENCE',
    camera_id: 'CAM-08',
    name: 'Radome Inner Security Apron',
    zone_type: 'restricted_polygon',
    points: [
      { x: 0.22, y: 0.54 },
      { x: 0.68, y: 0.54 },
      { x: 0.68, y: 0.84 },
      { x: 0.22, y: 0.84 },
    ],
    direction_mode: 'bidirectional',
    severity: 'critical',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'ZONE-RAIL-PLATFORM',
    camera_id: 'CAM-09',
    name: 'Munitions Loading Bay Strip',
    zone_type: 'restricted_rect',
    points: [
      { x: 0.48, y: 0.46 },
      { x: 0.88, y: 0.46 },
      { x: 0.88, y: 0.84 },
      { x: 0.48, y: 0.84 },
    ],
    direction_mode: 'bidirectional',
    severity: 'warning',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: 'LINE-BRIDGE-APPROACH',
    camera_id: 'CAM-10',
    name: 'Bridge Checkpoint Stop Line',
    zone_type: 'perimeter_line',
    points: [
      { x: 0.3, y: 0.6 },
      { x: 0.72, y: 0.46 },
    ],
    direction_mode: 'entry',
    severity: 'warning',
    enabled: true,
    created_at: SEED_TIMESTAMP,
  },
];

export interface StaticStorePayload {
  cameras: CameraConfig[];
  zones: ZoneConfig[];
  incidents: IncidentRecord[];
  evidence: EvidenceRecord[];
  edgeTelemetry: EdgeTelemetryRecord[];
  settings: RuleSettings;
}

export function readStaticStore(defaultSettings: RuleSettings): StaticStorePayload {
  try {
    const raw = window.localStorage.getItem(STATIC_STORE_KEY);
    if (!raw) {
      return {
        cameras: DEFAULT_CAMERAS,
        zones: DEFAULT_ZONES,
        incidents: [],
        evidence: [],
        edgeTelemetry: [],
        settings: defaultSettings,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StaticStorePayload>;
    const cameras = Array.isArray(parsed.cameras) && parsed.cameras.length > 0 ? parsed.cameras : DEFAULT_CAMERAS;
    const zones = Array.isArray(parsed.zones) && parsed.zones.length > 0 ? parsed.zones : DEFAULT_ZONES;
    return {
      cameras,
      zones,
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
      evidence: Array.isArray(parsed.evidence) ? parsed.evidence : [],
      edgeTelemetry: Array.isArray(parsed.edgeTelemetry) ? parsed.edgeTelemetry : [],
      settings: parsed.settings ? { ...defaultSettings, ...parsed.settings } : defaultSettings,
    };
  } catch {
    return {
      cameras: DEFAULT_CAMERAS,
      zones: DEFAULT_ZONES,
      incidents: [],
      evidence: [],
      edgeTelemetry: [],
      settings: defaultSettings,
    };
  }
}

export function writeStaticStore(patch: Partial<StaticStorePayload>): void {
  try {
    const raw = window.localStorage.getItem(STATIC_STORE_KEY);
    const existing = raw ? (JSON.parse(raw) as Partial<StaticStorePayload>) : {};
    window.localStorage.setItem(
      STATIC_STORE_KEY,
      JSON.stringify({
        ...existing,
        ...patch,
      })
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}
