import type { MotionMetrics, MotionRegion } from '../types/surveillance';

/**
 * Lightweight frame-differencing motion detector & optical tamper monitor
 * operating on a 160x90 luminance grid.
 */
export class MotionDetector {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private prevLuma: Uint8Array | null = null;
  private readonly gridW = 160;
  private readonly gridH = 90;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.gridW;
    this.canvas.height = this.gridH;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  public reset(): void {
    this.prevLuma = null;
  }

  public analyze(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    sensitivityDelta = 22
  ): MotionMetrics {
    if (!this.ctx) {
      return { activityPercent: 0, activeRegions: [], meanLuma: 128, lumaStdDev: 40, tamperState: 'nominal' };
    }

    this.ctx.drawImage(source, 0, 0, this.gridW, this.gridH);
    const frame = this.ctx.getImageData(0, 0, this.gridW, this.gridH).data;
    const totalPixels = this.gridW * this.gridH;
    const currLuma = new Uint8Array(totalPixels);

    let lumaSum = 0;
    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const yVal = Math.round(0.299 * frame[idx] + 0.587 * frame[idx + 1] + 0.114 * frame[idx + 2]);
      currLuma[i] = yVal;
      lumaSum += yVal;
    }

    const meanLuma = lumaSum / totalPixels;
    let sqDiffSum = 0;
    for (let i = 0; i < totalPixels; i++) {
      const d = currLuma[i] - meanLuma;
      sqDiffSum += d * d;
    }
    const lumaStdDev = Math.sqrt(sqDiffSum / totalPixels);

    let tamperState: 'nominal' | 'blackout' | 'glare' = 'nominal';
    if (meanLuma < 18 && lumaStdDev < 8) {
      tamperState = 'blackout';
    } else if (meanLuma > 240 && lumaStdDev < 12) {
      tamperState = 'glare';
    }

    if (!this.prevLuma) {
      this.prevLuma = currLuma;
      return {
        activityPercent: 0,
        activeRegions: [],
        meanLuma: Number(meanLuma.toFixed(1)),
        lumaStdDev: Number(lumaStdDev.toFixed(1)),
        tamperState,
      };
    }

    const cellCols = 16;
    const cellRows = 9;
    const cellW = this.gridW / cellCols;
    const cellH = this.gridH / cellRows;
    const cellHits = new Uint16Array(cellCols * cellRows);
    let changedPixels = 0;

    for (let y = 0; y < this.gridH; y++) {
      const rowCell = Math.floor(y / cellH);
      for (let x = 0; x < this.gridW; x++) {
        const pIdx = y * this.gridW + x;
        const diff = Math.abs(currLuma[pIdx] - this.prevLuma[pIdx]);
        if (diff >= sensitivityDelta) {
          changedPixels++;
          const colCell = Math.floor(x / cellW);
          cellHits[rowCell * cellCols + colCell]++;
        }
      }
    }

    this.prevLuma = currLuma;

    const activeRegions: MotionRegion[] = [];
    const minHitsPerCell = cellW * cellH * 0.14;
    for (let r = 0; r < cellRows; r++) {
      for (let c = 0; c < cellCols; c++) {
        if (cellHits[r * cellCols + c] >= minHitsPerCell) {
          activeRegions.push({
            x: c / cellCols,
            y: r / cellRows,
            w: 1 / cellCols,
            h: 1 / cellRows,
          });
        }
      }
    }

    const activityPercent = Number(((changedPixels / totalPixels) * 100).toFixed(2));
    return {
      activityPercent,
      activeRegions,
      meanLuma: Number(meanLuma.toFixed(1)),
      lumaStdDev: Number(lumaStdDev.toFixed(1)),
      tamperState,
    };
  }
}
