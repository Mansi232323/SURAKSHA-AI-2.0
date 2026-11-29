import type { DetectionBox, Point2D, TrackedObject } from '../types/surveillance';
import { computeIoU } from './geometry';

/**
 * ByteTrack-inspired Multi-Object Tracker using two-stage IoU + centroid distance association.
 * Maintains persistent Track IDs across temporary occlusions and computes velocity/stationary dwell.
 */
export class MultiObjectTracker {
  private nextId = 1;
  private tracks: Map<number, TrackedObject> = new Map();
  private seenUniqueIds: Set<number> = new Set();
  private totalDetectionsProcessed = 0;

  public reset(): void {
    this.nextId = 1;
    this.tracks.clear();
    this.seenUniqueIds.clear();
    this.totalDetectionsProcessed = 0;
  }

  public getStats(): { uniqueTrackIds: number; totalDetections: number; activeTracks: number } {
    return {
      uniqueTrackIds: this.seenUniqueIds.size,
      totalDetections: this.totalDetectionsProcessed,
      activeTracks: this.tracks.size,
    };
  }

  public update(
    detections: DetectionBox[],
    frameWidth: number,
    frameHeight: number,
    nowMs: number,
    maxLostFrames = 12
  ): TrackedObject[] {
    const safeW = Math.max(1, frameWidth);
    const safeH = Math.max(1, frameHeight);
    this.totalDetectionsProcessed += detections.length;

    const normalizedDets = detections.map((det) => {
      const [bx, by, bw, bh] = det.bbox;
      const normBbox: [number, number, number, number] = [
        bx / safeW,
        by / safeH,
        bw / safeW,
        bh / safeH,
      ];
      const center: Point2D = {
        x: Math.max(0, Math.min(1, (bx + bw / 2) / safeW)),
        y: Math.max(0, Math.min(1, (by + bh / 2) / safeH)),
      };
      return { det, normBbox, center };
    });

    // Two-stage association (high confidence >= 0.50 first, then remaining detections)
    const highIndices: number[] = [];
    const lowIndices: number[] = [];
    normalizedDets.forEach((item, idx) => {
      if (item.det.score >= 0.5) highIndices.push(idx);
      else lowIndices.push(idx);
    });

    const matchedTrackIds = new Set<number>();
    const matchedDetIndices = new Set<number>();

    const associateGroup = (indices: number[], iouThreshold: number, maxCentroidDist: number) => {
      const candidates: Array<{ trackId: number; detIdx: number; score: number }> = [];

      for (const [trackId, track] of this.tracks.entries()) {
        if (matchedTrackIds.has(trackId)) continue;
        for (const detIdx of indices) {
          if (matchedDetIndices.has(detIdx)) continue;
          const item = normalizedDets[detIdx];
          if (item.det.class !== track.class) continue;

          const iou = computeIoU(track.normBbox, item.normBbox);
          const dist = Math.hypot(track.center.x - item.center.x, track.center.y - item.center.y);
          if (iou >= iouThreshold || dist <= maxCentroidDist) {
            const combinedScore = iou * 2.0 + Math.max(0, 1 - dist / maxCentroidDist) * 0.6;
            candidates.push({ trackId, detIdx, score: combinedScore });
          }
        }
      }

      candidates.sort((a, b) => b.score - a.score);
      for (const c of candidates) {
        if (matchedTrackIds.has(c.trackId) || matchedDetIndices.has(c.detIdx)) continue;
        matchedTrackIds.add(c.trackId);
        matchedDetIndices.add(c.detIdx);

        const track = this.tracks.get(c.trackId)!;
        const item = normalizedDets[c.detIdx];
        const dtSec = Math.max(0.016, (nowMs - track.lastSeenMs) / 1000);
        const displacement = Math.hypot(item.center.x - track.center.x, item.center.y - track.center.y);
        const velocity = displacement / dtSec;

        const isStationary = displacement < 0.012;
        const stationarySeconds = isStationary ? track.stationarySeconds + dtSec : 0;

        const updatedTrail = [...track.trail, item.center].slice(-28);

        this.tracks.set(c.trackId, {
          ...track,
          score: item.det.score,
          bbox: item.det.bbox,
          normBbox: item.normBbox,
          prevCenter: track.center,
          center: item.center,
          trail: updatedTrail,
          lastSeenMs: nowMs,
          lostFrames: 0,
          velocity,
          stationarySeconds,
        });
      }
    };

    associateGroup(highIndices, 0.22, 0.14);
    associateGroup(lowIndices, 0.15, 0.10);

    // Increment lostFrames for unmatched tracks and prune expired tracks
    for (const [trackId, track] of this.tracks.entries()) {
      if (!matchedTrackIds.has(trackId)) {
        const nextLost = track.lostFrames + 1;
        if (nextLost > maxLostFrames) {
          this.tracks.delete(trackId);
        } else {
          this.tracks.set(trackId, {
            ...track,
            lostFrames: nextLost,
          });
        }
      }
    }

    // Create new tracks for unmatched high-confidence detections
    normalizedDets.forEach((item, idx) => {
      if (matchedDetIndices.has(idx)) return;
      const trackId = this.nextId++;
      this.seenUniqueIds.add(trackId);
      this.tracks.set(trackId, {
        trackId,
        class: item.det.class,
        score: item.det.score,
        bbox: item.det.bbox,
        normBbox: item.normBbox,
        prevCenter: item.center,
        center: item.center,
        trail: [item.center],
        firstSeenMs: nowMs,
        lastSeenMs: nowMs,
        lostFrames: 0,
        velocity: 0,
        stationarySeconds: 0,
        insideZoneIds: [],
        zoneDwellSeconds: {},
      });
    });

    return Array.from(this.tracks.values()).filter((t) => t.lostFrames === 0);
  }
}
