import type {
  IncidentRecord,
  MotionMetrics,
  RuleSettings,
  TrackedObject,
  ZoneConfig,
} from '../types/surveillance';
import { detectLineCrossing, pointInPolygon } from './geometry';

const CARRYABLE_CLASSES = new Set(['backpack', 'suitcase', 'handbag']);

/**
 * Evaluates tracked objects against virtual restricted zones, directional tripwires,
 * loitering timers, and experimental abandoned-object heuristics.
 * Strictly separates computer-vision observations from rule-based interpretations.
 */
export class RuleEventEngine {
  private lastAlertMap: Map<string, number> = new Map();
  private zoneEntryTimeMap: Map<string, number> = new Map();
  private readonly cooldownMs = 7000;

  public reset(): void {
    this.lastAlertMap.clear();
    this.zoneEntryTimeMap.clear();
  }

  private canFire(key: string, nowMs: number): boolean {
    const prev = this.lastAlertMap.get(key);
    if (prev !== undefined && nowMs - prev < this.cooldownMs) return false;
    this.lastAlertMap.set(key, nowMs);
    return true;
  }

  public evaluate(
    cameraId: string,
    tracks: TrackedObject[],
    zones: ZoneConfig[],
    motion: MotionMetrics,
    settings: RuleSettings,
    nowMs: number
  ): IncidentRecord[] {
    const newIncidents: IncidentRecord[] = [];
    const camZones = zones.filter((z) => z.camera_id === cameraId && z.enabled);
    const nowIso = new Date().toISOString();

    for (const track of tracks) {
      track.insideZoneIds = [];

      // 1. Virtual Restricted Polygon / Rectangle & Loitering Evaluation
      for (const zone of camZones) {
        if (zone.zone_type === 'restricted_polygon' || zone.zone_type === 'restricted_rect') {
          const isInside = pointInPolygon(track.center, zone.points);
          const tzKey = `${track.trackId}:${zone.id}`;

          if (isInside) {
            track.insideZoneIds.push(zone.id);
            const enteredAt = this.zoneEntryTimeMap.get(tzKey);
            if (enteredAt === undefined) {
              this.zoneEntryTimeMap.set(tzKey, nowMs);
              if (this.canFire(`ZONE_ENTRY:${tzKey}`, nowMs)) {
                newIncidents.push({
                  id: `INC-${nowMs}-${track.trackId}-${zone.id.slice(-4)}`,
                  timestamp: nowIso,
                  camera_id: cameraId,
                  zone_id: zone.id,
                  zone_name: zone.name,
                  event_type: 'RESTRICTED_ZONE_ENTRY',
                  severity: zone.severity,
                  object_class: track.class,
                  track_id: track.trackId,
                  confidence: track.score,
                  fact_summary: `Detected '${track.class}' (confidence ${(track.score * 100).toFixed(1)}%) with Track #${track.trackId} centered at (${track.center.x.toFixed(2)}, ${track.center.y.toFixed(2)}).`,
                  rule_summary: `Rule matched: Bounding-box center entered virtual zone '${zone.name}' (${zone.severity}).`,
                  explanation: `Track #${track.trackId} (${track.class}) crossed into the configured boundary of '${zone.name}'. Severity is determined solely by zone rule configuration, not identity or intent.`,
                  experimental_flag: 0,
                  evidence_id: '',
                  acknowledged: 0,
                });
              }
            } else {
              const dwellSec = (nowMs - enteredAt) / 1000;
              track.zoneDwellSeconds[zone.id] = Number(dwellSec.toFixed(1));

              if (dwellSec >= settings.loiteringSeconds && this.canFire(`LOITER:${tzKey}`, nowMs)) {
                newIncidents.push({
                  id: `INC-${nowMs}-LTR-${track.trackId}`,
                  timestamp: nowIso,
                  camera_id: cameraId,
                  zone_id: zone.id,
                  zone_name: zone.name,
                  event_type: 'LOITERING_DURATION_EXCEEDED',
                  severity: zone.severity === 'informational' ? 'warning' : zone.severity,
                  object_class: track.class,
                  track_id: track.trackId,
                  confidence: track.score,
                  fact_summary: `Track #${track.trackId} ('${track.class}') maintained continuous presence inside '${zone.name}' for ${dwellSec.toFixed(1)}s.`,
                  rule_summary: `Rule matched: Dwell duration (${dwellSec.toFixed(1)}s) >= configured loitering threshold (${settings.loiteringSeconds}s).`,
                  explanation: `Continuous presence timer exceeded ${settings.loiteringSeconds}s inside '${zone.name}' while allowing brief occlusion tolerance.`,
                  experimental_flag: 0,
                  evidence_id: '',
                  acknowledged: 0,
                });
              }
            }
          } else {
            this.zoneEntryTimeMap.delete(tzKey);
          }
        }

        // 2. Virtual Perimeter Directional Line Crossing
        if (zone.zone_type === 'perimeter_line' && zone.points.length >= 2) {
          const crossing = detectLineCrossing(track.prevCenter, track.center, zone.points[0], zone.points[1]);
          if (crossing && (zone.direction_mode === 'bidirectional' || zone.direction_mode === crossing)) {
            const evtType = crossing === 'entry' ? 'PERIMETER_LINE_ENTRY' : 'PERIMETER_LINE_EXIT';
            if (this.canFire(`${evtType}:${track.trackId}:${zone.id}`, nowMs)) {
              newIncidents.push({
                id: `INC-${nowMs}-LINE-${track.trackId}`,
                timestamp: nowIso,
                camera_id: cameraId,
                zone_id: zone.id,
                zone_name: zone.name,
                event_type: evtType,
                severity: zone.severity,
                object_class: track.class,
                track_id: track.trackId,
                confidence: track.score,
                fact_summary: `Track #${track.trackId} ('${track.class}') centroid moved from (${track.prevCenter.x.toFixed(2)}, ${track.prevCenter.y.toFixed(2)}) to (${track.center.x.toFixed(2)}, ${track.center.y.toFixed(2)}).`,
                rule_summary: `Rule matched: Trajectory intersected perimeter tripwire '${zone.name}' in '${crossing}' direction.`,
                explanation: `Vector intersection and signed cross-product test indicated a directional '${crossing}' crossing over '${zone.name}'.`,
                experimental_flag: 0,
                evidence_id: '',
                acknowledged: 0,
              });
            }
          }
        }
      }

      // 3. Experimental Abandoned-Object Candidate Rule
      if (CARRYABLE_CLASSES.has(track.class) && track.stationarySeconds >= settings.abandonedSeconds) {
        const nearbyPerson = tracks.some(
          (other) =>
            other.class === 'person' &&
            Math.hypot(other.center.x - track.center.x, other.center.y - track.center.y) < 0.16
        );
        if (!nearbyPerson && this.canFire(`ABANDONED:${track.trackId}`, nowMs)) {
          newIncidents.push({
            id: `INC-${nowMs}-ABD-${track.trackId}`,
            timestamp: nowIso,
            camera_id: cameraId,
            zone_id: '',
            zone_name: 'Full Frame',
            event_type: 'ABANDONED_OBJECT_CANDIDATE',
            severity: 'warning',
            object_class: track.class,
            track_id: track.trackId,
            confidence: track.score,
            fact_summary: `Detected '${track.class}' (Track #${track.trackId}) stationary for ${track.stationarySeconds.toFixed(1)}s with no 'person' track within 16% frame radius.`,
            rule_summary: `Experimental heuristic matched: Stationary carryable item >= ${settings.abandonedSeconds}s without nearby person.`,
            explanation: `[Experimental Rule-Based Candidate] Requires human operator verification; static objects, lighting shadows, or occluded owners can trigger false positives.`,
            experimental_flag: 1,
            evidence_id: '',
            acknowledged: 0,
          });
        }
      }

      // 4. Unusual Rapid Movement Alert
      if (track.velocity > 0.65 && motion.activityPercent > settings.motionSensitivity * 0.6) {
        if (this.canFire(`RAPID:${track.trackId}`, nowMs)) {
          newIncidents.push({
            id: `INC-${nowMs}-SPD-${track.trackId}`,
            timestamp: nowIso,
            camera_id: cameraId,
            zone_id: '',
            zone_name: 'Full Frame',
            event_type: 'RAPID_DISPLACEMENT',
            severity: 'informational',
            object_class: track.class,
            track_id: track.trackId,
            confidence: track.score,
            fact_summary: `Track #${track.trackId} ('${track.class}') centroid displaced at ${track.velocity.toFixed(2)} frame-units/sec while motion activity reached ${motion.activityPercent}%.`,
            rule_summary: `Rule matched: Normalized centroid velocity exceeded 0.65/sec threshold.`,
            explanation: `Elevated frame-to-frame spatial displacement observed for Track #${track.trackId}. Logged as informational motion context.`,
            experimental_flag: 0,
            evidence_id: '',
            acknowledged: 0,
          });
        }
      }
    }

    // 5. Personnel Crowd Density & Vehicle Convoy Threshold Rules
    const personCount = tracks.filter((t) => t.class === 'person').length;
    if (settings.maxPersonDensity > 0 && personCount >= settings.maxPersonDensity) {
      if (this.canFire(`DENSITY_PERSON:${cameraId}`, nowMs)) {
        newIncidents.push({
          id: `INC-${nowMs}-DNS-P`,
          timestamp: nowIso,
          camera_id: cameraId,
          zone_id: '',
          zone_name: 'Full Frame',
          event_type: 'PERSONNEL_DENSITY_THRESHOLD',
          severity: 'warning',
          object_class: 'person',
          track_id: tracks.find((t) => t.class === 'person')?.trackId ?? 0,
          confidence: 1,
          fact_summary: `Observed ${personCount} simultaneous 'person' tracks in ${cameraId}.`,
          rule_summary: `Rule matched: Active personnel count (${personCount}) >= threshold (${settings.maxPersonDensity}).`,
          explanation: `Simultaneous personnel presence reached configured sector density threshold on ${cameraId}.`,
          experimental_flag: 0,
          evidence_id: '',
          acknowledged: 0,
        });
      }
    }

    const vehicleCount = tracks.filter((t) => ['car', 'truck', 'bus', 'motorcycle'].includes(t.class)).length;
    if (settings.maxVehicleCount > 0 && vehicleCount >= settings.maxVehicleCount) {
      if (this.canFire(`DENSITY_VEHICLE:${cameraId}`, nowMs)) {
        newIncidents.push({
          id: `INC-${nowMs}-DNS-V`,
          timestamp: nowIso,
          camera_id: cameraId,
          zone_id: '',
          zone_name: 'Full Frame',
          event_type: 'VEHICLE_COUNT_THRESHOLD',
          severity: 'warning',
          object_class: 'vehicle',
          track_id: tracks.find((t) => ['car', 'truck', 'bus', 'motorcycle'].includes(t.class))?.trackId ?? 0,
          confidence: 1,
          fact_summary: `Observed ${vehicleCount} simultaneous vehicle tracks in ${cameraId}.`,
          rule_summary: `Rule matched: Active vehicle count (${vehicleCount}) >= threshold (${settings.maxVehicleCount}).`,
          explanation: `Multiple vehicles simultaneously detected on ${cameraId} exceeding configured gate/apron threshold.`,
          experimental_flag: 0,
          evidence_id: '',
          acknowledged: 0,
        });
      }
    }

    // 6. Optical Camera Tamper / Blackout / Glare Monitor
    if (settings.enableTamperMonitor && motion.tamperState && motion.tamperState !== 'nominal') {
      if (this.canFire(`TAMPER:${cameraId}:${motion.tamperState}`, nowMs)) {
        newIncidents.push({
          id: `INC-${nowMs}-TMP`,
          timestamp: nowIso,
          camera_id: cameraId,
          zone_id: '',
          zone_name: 'Optical Sensor',
          event_type: 'CAMERA_TAMPER_OR_OBSTRUCTION',
          severity: 'critical',
          object_class: 'sensor',
          track_id: 0,
          confidence: 1,
          fact_summary: `Frame mean luminance=${motion.meanLuma}, stdDev=${motion.lumaStdDev} (${motion.tamperState}).`,
          rule_summary: `Rule matched: Optical luminance/contrast fell into '${motion.tamperState}' anomaly envelope.`,
          explanation: `Camera ${cameraId} reported severely degraded contrast (${motion.tamperState}), indicating possible lens obstruction, blackout, or blinding glare.`,
          experimental_flag: 0,
          evidence_id: '',
          acknowledged: 0,
        });
      }
    }

    return newIncidents;
  }
}
