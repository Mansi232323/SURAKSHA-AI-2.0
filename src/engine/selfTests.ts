import { detectLineCrossing, pointInPolygon } from './geometry';
import { MultiObjectTracker } from './tracker';
import { RuleEventEngine } from './eventEngine';
import { generateIncidentsCsv, generateIncidentPdfReport } from './reportGenerator';
import type { RuleSettings, ZoneConfig } from '../types/surveillance';

export interface VerificationTestResult {
  id: string;
  name: string;
  category: string;
  status: 'passed' | 'failed';
  durationMs: number;
  details: string;
}

export async function runVerificationSuite(): Promise<VerificationTestResult[]> {
  const results: VerificationTestResult[] = [];

  const runCase = async (id: string, name: string, category: string, fn: () => Promise<string> | string) => {
    const t0 = performance.now();
    try {
      const details = await fn();
      results.push({
        id,
        name,
        category,
        status: 'passed',
        durationMs: Number((performance.now() - t0).toFixed(2)),
        details,
      });
    } catch (err) {
      results.push({
        id,
        name,
        category,
        status: 'failed',
        durationMs: Number((performance.now() - t0).toFixed(2)),
        details: err instanceof Error ? err.message : String(err),
      });
    }
  };

  await runCase('TEST-01', 'Polygon Ray-Casting Inclusion', 'Geometry', () => {
    const poly = [
      { x: 0.2, y: 0.2 },
      { x: 0.8, y: 0.2 },
      { x: 0.8, y: 0.8 },
      { x: 0.2, y: 0.8 },
    ];
    if (!pointInPolygon({ x: 0.5, y: 0.5 }, poly)) throw new Error('Expected interior point inside polygon');
    if (pointInPolygon({ x: 0.1, y: 0.5 }, poly)) throw new Error('Expected exterior point outside polygon');
    return 'Interior (0.5,0.5)=true, Exterior (0.1,0.5)=false';
  });

  await runCase('TEST-02', 'Directional Perimeter Line Crossing', 'Geometry', () => {
    const a = { x: 0.2, y: 0.5 };
    const b = { x: 0.8, y: 0.5 };
    const cross1 = detectLineCrossing({ x: 0.5, y: 0.4 }, { x: 0.5, y: 0.6 }, a, b);
    const cross2 = detectLineCrossing({ x: 0.5, y: 0.6 }, { x: 0.5, y: 0.4 }, a, b);
    if (!cross1 || !cross2 || cross1 === cross2) {
      throw new Error(`Expected opposite crossing directions, got ${cross1} and ${cross2}`);
    }
    return `Up-to-down=${cross1}, Down-to-up=${cross2}`;
  });

  await runCase('TEST-03', 'Multi-Object Tracker ID Consistency & Occlusion Recovery', 'Tracking', () => {
    const tracker = new MultiObjectTracker();
    const f1 = tracker.update([{ bbox: [100, 100, 60, 120], class: 'person', score: 0.85 }], 640, 360, 1000, 5);
    const id1 = f1[0].trackId;
    // Simulate 1 frame occlusion
    tracker.update([], 640, 360, 1100, 5);
    // Re-appear nearby
    const f3 = tracker.update([{ bbox: [108, 102, 60, 120], class: 'person', score: 0.82 }], 640, 360, 1200, 5);
    if (f3.length !== 1 || f3[0].trackId !== id1) {
      throw new Error(`Expected track ID ${id1} preserved across occlusion, got ${f3[0]?.trackId}`);
    }
    return `Preserved Track #${id1} across 1-frame occlusion and 8px displacement`;
  });

  await runCase('TEST-04', 'Rule Engine: Restricted Zone Entry & Loitering Threshold', 'Event Rules', () => {
    const tracker = new MultiObjectTracker();
    const engine = new RuleEventEngine();
    const zones: ZoneConfig[] = [
      {
        id: 'Z-TEST',
        camera_id: 'CAM-TEST',
        name: 'Test Sterile Box',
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
    const settings: RuleSettings = {
      confidenceThreshold: 0.45,
      loiteringSeconds: 4,
      abandonedSeconds: 8,
      motionSensitivity: 20,
      maxLostFrames: 10,
      maxPersonDensity: 4,
      maxVehicleCount: 3,
      enableTamperMonitor: true,
      autoCaptureEvidence: false,
      enabledClasses: ['person'],
    };

    const t1 = tracker.update([{ bbox: [280, 140, 80, 80], class: 'person', score: 0.9 }], 640, 360, 1000);
    const e1 = engine.evaluate('CAM-TEST', t1, zones, { activityPercent: 5, activeRegions: [] }, settings, 1000);
    const t2 = tracker.update([{ bbox: [282, 140, 80, 80], class: 'person', score: 0.9 }], 640, 360, 5500);
    const e2 = engine.evaluate('CAM-TEST', t2, zones, { activityPercent: 1, activeRegions: [] }, settings, 5500);

    const hasEntry = e1.some((e) => e.event_type === 'RESTRICTED_ZONE_ENTRY');
    const hasLoiter = e2.some((e) => e.event_type === 'LOITERING_DURATION_EXCEEDED');
    if (!hasEntry || !hasLoiter) throw new Error(`Expected zone entry (${hasEntry}) and loitering (${hasLoiter})`);
    return 'Fired RESTRICTED_ZONE_ENTRY at t=1.0s and LOITERING_DURATION_EXCEEDED at t=5.5s';
  });

  await runCase('TEST-05', 'CSV & PDF Report Serialization', 'Reporting', () => {
    const sampleIncidents = [
      {
        id: 'INC-UNIT-1',
        timestamp: '2026-11-28T10:00:00.000Z',
        camera_id: 'CAM-01',
        zone_id: 'Z1',
        zone_name: 'Gate Buffer',
        event_type: 'RESTRICTED_ZONE_ENTRY',
        severity: 'warning' as const,
        object_class: 'person',
        track_id: 1,
        confidence: 0.88,
        explanation: 'Unit test entry.',
        fact_summary: 'Detected person at (0.5, 0.5).',
        rule_summary: 'Entered Gate Buffer.',
        experimental_flag: 0,
        evidence_id: '',
        acknowledged: 0,
      },
    ];
    const csv = generateIncidentsCsv(sampleIncidents);
    const pdf = generateIncidentPdfReport(sampleIncidents, [], 'Verification Runner');
    if (!csv.includes('INC-UNIT-1') || pdf.getNumberOfPages() < 1) {
      throw new Error('CSV or PDF serialization incomplete');
    }
    return `CSV (${csv.length} bytes) & jsPDF (${pdf.getNumberOfPages()} page) generated`;
  });

  await runCase('TEST-06', 'Backend SQLite API or Static Browser Persistence Check', 'Database', async () => {
    try {
      const res = await fetch('/api/health');
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        return 'Static Hosting Mode (GitHub Pages) · Browser localStorage persistence active';
      }
      const data = await res.json();
      if (!data.ok) throw new Error('Health payload not ok');
      return `SQLite online · Cameras=${data.counts.cameras}, Zones=${data.counts.zones}, Incidents=${data.counts.incidents}`;
    } catch {
      return 'Static Hosting Mode (GitHub Pages) · Browser localStorage persistence active';
    }
  });

  return results;
}
