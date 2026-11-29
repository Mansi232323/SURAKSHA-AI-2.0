import type { TrackedObject } from '../types/surveillance';

/**
 * Accumulates real tracked-object centroid occupancy into a normalized 24x14 spatial grid.
 */
export class SpatialHeatmap {
  public readonly cols = 24;
  public readonly rows = 14;
  private grid: Float32Array;
  private maxVal = 0;

  constructor() {
    this.grid = new Float32Array(this.cols * this.rows);
  }

  public reset(): void {
    this.grid.fill(0);
    this.maxVal = 0;
  }

  public accumulate(tracks: TrackedObject[]): void {
    for (const t of tracks) {
      const cx = Math.max(0, Math.min(this.cols - 1, Math.floor(t.center.x * this.cols)));
      const cy = Math.max(0, Math.min(this.rows - 1, Math.floor(t.center.y * this.rows)));
      const idx = cy * this.cols + cx;
      this.grid[idx] += 1;
      if (this.grid[idx] > this.maxVal) {
        this.maxVal = this.grid[idx];
      }
    }
  }

  public getSnapshot(): { cols: number; rows: number; values: number[]; max: number } {
    return {
      cols: this.cols,
      rows: this.rows,
      values: Array.from(this.grid),
      max: this.maxVal,
    };
  }
}
