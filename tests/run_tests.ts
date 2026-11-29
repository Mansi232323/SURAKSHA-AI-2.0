import assert from 'node:assert/strict';
import { detectLineCrossing, pointInPolygon } from '../src/engine/geometry';
import { MultiObjectTracker } from '../src/engine/tracker';
import { RuleEventEngine } from '../src/engine/eventEngine';
import { SpatialHeatmap } from '../src/engine/heatmapEngine';
import {
  generateIncidentPdfReport,
  generateIncidentsCsv,
  generateMissionTelemetryJson,
} from '../src/engine/reportGenerator';
import type { RuleSettings, ZoneConfig } from '../src/types/surveillance';

const DEFAULT_TEST_SETTINGS: RuleSettings = {
  confidenceThreshold: 0.45,
  loiteringSeconds: 4,
  abandonedSeconds: 8,
  motionSensitivity: 20,
  maxLostFrames: 10,
  maxPersonDensity: 2,
  maxVehicleCount: 2,
  enableTamperMonitor: true,
  autoCaptureEvidence: false,
  enabledClasses: ['person', 'car', 'truck'],
};

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    throw err;
  }
}

test('01 Geometry: ray-casting polygon inclusion & directional tripwire crossing', () => {
  const poly = [
    { x: 0.2, y: 0.2 },
    { x: 0.8, y: 0.2 },
    { x: 0.8, y: 0.8 },
    { x: 0.2, y: 0.8 },
  ];
  assert.equal(pointInPolygon({ x: 0.5, y: 0.5 }, poly), true);
  assert.equal(pointInPolygon({ x: 0.1, y: 0.5 }, poly), false);

  const a = { x: 0.2, y: 0.5 };
  const b = { x: 0.8, y: 0.5 };
  const d1 = detectLineCrossing({ x: 0.5, y: 0.4 }, { x: 0.5, y: 0.6 }, a, b);
  const d2 = detectLineCrossing({ x: 0.5, y: 0.6 }, { x: 0.5, y: 0.4 }, a, b);
  assert.ok(d1 && d2 && d1 !== d2);
});

test('02 Tracker: persistent Track IDs across 1-frame occlusion', () => {
  const tracker = new MultiObjectTracker();
  const f1 = tracker.update([{ bbox: [100, 100, 60, 120], class: 'person', score: 0.85 }], 640, 360, 1000, 5);
  const id = f1[0].trackId;
  tracker.update([], 640, 360, 1100, 5);
  const f3 = tracker.update([{ bbox: [108, 102, 60, 120], class: 'person', score: 0.82 }], 640, 360, 1200, 5);
  assert.equal(f3.length, 1);
  assert.equal(f3[0].trackId, id);
});

test('03 SpatialHeatmap: accumulates normalized 24x14 occupancy grid and resets cleanly', () => {
  const tracker = new MultiObjectTracker();
  const heatmap = new SpatialHeatmap();
  const tracks = tracker.update([{ bbox: [300, 160, 60, 80], class: 'person', score: 0.9 }], 640, 360, 1000);
  heatmap.accumulate(tracks);
  heatmap.accumulate(tracks);
  const snap = heatmap.getSnapshot();
  assert.equal(snap.cols, 24);
  assert.equal(snap.rows, 14);
  assert.equal(snap.max, 2);
  heatmap.reset();
  assert.equal(heatmap.getSnapshot().max, 0);
});

test('04 RuleEngine: restricted zone entry, loitering, density & vehicle thresholds, and tamper monitor', () => {
  const tracker = new MultiObjectTracker();
  const engine = new RuleEventEngine();
  const zones: ZoneConfig[] = [
    {
      id: 'Z-ALPHA',
      camera_id: 'CAM-01',
      name: 'Sterile Gate',
      zone_type: 'restricted_rect',
      points: [
        { x: 0.25, y: 0.25 },
        { x: 0.75, y: 0.25 },
        { x: 0.75, y: 0.75 },
        { x: 0.25, y: 0.75 },
      ],
      direction_mode: 'bidirectional',
      severity: 'critical',
      enabled: true,
    },
  ];

  // 2 persons (hits maxPersonDensity=2) + 2 cars (hits maxVehicleCount=2) + blackout tamper
  const detections = [
    { bbox: [280, 140, 60, 80] as [number, number, number, number], class: 'person', score: 0.9 },
    { bbox: [40, 40, 50, 80] as [number, number, number, number], class: 'person', score: 0.85 },
    { bbox: [100, 200, 90, 60] as [number, number, number, number], class: 'car', score: 0.88 },
    { bbox: [480, 200, 90, 60] as [number, number, number, number], class: 'truck', score: 0.84 },
  ];

  const t1 = tracker.update(detections, 640, 360, 1000);
  const e1 = engine.evaluate(
    'CAM-01',
    t1,
    zones,
    { activityPercent: 4, activeRegions: [], meanLuma: 6, lumaStdDev: 2, tamperState: 'blackout' },
    DEFAULT_TEST_SETTINGS,
    1000
  );

  assert.ok(e1.some((e) => e.event_type === 'RESTRICTED_ZONE_ENTRY'));
  assert.ok(e1.some((e) => e.event_type === 'PERSONNEL_DENSITY_THRESHOLD'));
  assert.ok(e1.some((e) => e.event_type === 'VEHICLE_COUNT_THRESHOLD'));
  assert.ok(e1.some((e) => e.event_type === 'CAMERA_TAMPER_OR_OBSTRUCTION'));

  // Loitering check after 4.5s
  const t2 = tracker.update([detections[0]], 640, 360, 5500);
  const e2 = engine.evaluate(
    'CAM-01',
    t2,
    zones,
    { activityPercent: 1, activeRegions: [], meanLuma: 120, lumaStdDev: 32, tamperState: 'nominal' },
    DEFAULT_TEST_SETTINGS,
    5500
  );
  assert.ok(e2.some((e) => e.event_type === 'LOITERING_DURATION_EXCEEDED'));
});

test('05 Reporting: CSV, jsPDF, and JSON Mission Telemetry Bundle serialization', () => {
  const incidents = [
    {
      id: 'INC-CLI-1',
      timestamp: '2026-11-28T10:00:00.000Z',
      camera_id: 'CAM-01',
      zone_id: 'Z1',
      zone_name: 'Gate Buffer',
      event_type: 'RESTRICTED_ZONE_ENTRY',
      severity: 'warning' as const,
      object_class: 'person',
      track_id: 1,
      confidence: 0.89,
      explanation: 'CLI unit test',
      fact_summary: 'Person detected at (0.5, 0.5)',
      rule_summary: 'Entered Gate Buffer',
      experimental_flag: 0,
      evidence_id: '',
      acknowledged: 0,
    },
  ];
  const csv = generateIncidentsCsv(incidents);
  const pdf = generateIncidentPdfReport(incidents, [], 'CLI Runner');
  const bundle = generateMissionTelemetryJson({
    exportedAt: '2026-11-28T10:00:00.000Z',
    operator: 'CLI Runner',
    cameras: [],
    zones: [],
    settings: DEFAULT_TEST_SETTINGS,
    incidents,
    activeTracks: [],
  });
  const parsed = JSON.parse(bundle);

  assert.ok(csv.includes('INC-CLI-1'));
  assert.ok(pdf.getNumberOfPages() >= 1);
  assert.equal(parsed.schema, 'suraksha-ai-2.0-mission-bundle');
  assert.equal(parsed.incidents.length, 1);
});

console.log(`\nAll ${passed} SURAKSHA AI 2.0 deterministic unit tests passed.`);
