import type { OpticalFilterMode } from '../types/surveillance';

// Precomputed 256-entry Ironbow thermal false-color lookup table [R, G, B]
const IRONBOW_LUT = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let r = 0;
  let g = 0;
  let b = 0;

  if (t < 0.25) {
    const k = t / 0.25;
    r = Math.round(12 + k * 70);
    g = Math.round(14 + k * 10);
    b = Math.round(45 + k * 115);
  } else if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    r = Math.round(82 + k * 125);
    g = Math.round(24 + k * 25);
    b = Math.round(160 - k * 75);
  } else if (t < 0.78) {
    const k = (t - 0.5) / 0.28;
    r = Math.round(207 + k * 48);
    g = Math.round(49 + k * 145);
    b = Math.round(85 - k * 75);
  } else {
    const k = (t - 0.78) / 0.22;
    r = 255;
    g = Math.round(194 + k * 61);
    b = Math.round(10 + k * 225);
  }

  IRONBOW_LUT[i * 3] = Math.min(255, Math.max(0, r));
  IRONBOW_LUT[i * 3 + 1] = Math.min(255, Math.max(0, g));
  IRONBOW_LUT[i * 3 + 2] = Math.min(255, Math.max(0, b));
}

let scratchCanvas: HTMLCanvasElement | null = null;

/**
 * Applies real-time pixel-level DSP optical enhancement on a canvas context.
 */
export function applyOpticalFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: OpticalFilterMode
): void {
  if (mode === 'rgb') return;

  // Downsample processing buffer for smooth 30fps+ interactive Sobel/LUT execution
  const procW = mode === 'sobel_edge' ? 480 : 640;
  const procH = Math.round((height / width) * procW);

  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
  }
  scratchCanvas.width = procW;
  scratchCanvas.height = procH;
  const sctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!sctx) return;

  sctx.drawImage(ctx.canvas, 0, 0, procW, procH);
  const imgData = sctx.getImageData(0, 0, procW, procH);
  const data = imgData.data;

  if (mode === 'thermal_ironbow') {
    for (let i = 0; i < data.length; i += 4) {
      const luma = Math.min(255, Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]));
      const lutIdx = luma * 3;
      data[i] = IRONBOW_LUT[lutIdx];
      data[i + 1] = IRONBOW_LUT[lutIdx + 1];
      data[i + 2] = IRONBOW_LUT[lutIdx + 2];
    }
    sctx.putImageData(imgData, 0, 0);
    ctx.drawImage(scratchCanvas, 0, 0, width, height);
    return;
  }

  if (mode === 'nvg_phosphor') {
    for (let i = 0; i < data.length; i += 4) {
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const boosted = Math.min(255, luma * 1.38 + 12);
      data[i] = Math.round(boosted * 0.16);
      data[i + 1] = Math.round(boosted);
      data[i + 2] = Math.round(boosted * 0.28);
    }
    sctx.putImageData(imgData, 0, 0);
    ctx.drawImage(scratchCanvas, 0, 0, width, height);
    return;
  }

  if (mode === 'sobel_edge') {
    const total = procW * procH;
    const gray = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    }

    for (let y = 1; y < procH - 1; y++) {
      for (let x = 1; x < procW - 1; x++) {
        const idx = y * procW + x;
        const tl = gray[idx - procW - 1];
        const tc = gray[idx - procW];
        const tr = gray[idx - procW + 1];
        const ml = gray[idx - 1];
        const mr = gray[idx + 1];
        const bl = gray[idx + procW - 1];
        const bc = gray[idx + procW];
        const br = gray[idx + procW + 1];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.min(255, Math.round(Math.sqrt(gx * gx + gy * gy) * 0.85));

        const out = idx * 4;
        data[out] = Math.round(mag * 0.08);
        data[out + 1] = Math.min(255, Math.round(mag * 0.9 + 8));
        data[out + 2] = Math.min(255, Math.round(mag + 18));
      }
    }
    sctx.putImageData(imgData, 0, 0);
    ctx.drawImage(scratchCanvas, 0, 0, width, height);
  }
}
