import React, { useEffect, useRef } from 'react';
import type { MotionMetrics, OpticalFilterMode, Point2D, TrackedObject, ZoneConfig } from '../types/surveillance';
import { applyOpticalFilter } from '../engine/opticalEnhancer';

interface SurveillanceCanvasProps {
  sourceElement: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null;
  sourceWidth: number;
  sourceHeight: number;
  frameTick?: number;
  opticalFilter?: OpticalFilterMode;
  tracks: TrackedObject[];
  zones: ZoneConfig[];
  motion: MotionMetrics;
  showBoxes?: boolean;
  showTrails?: boolean;
  showMotionGrid?: boolean;
  showHeatmap?: boolean;
  heatmapSnapshot?: { cols: number; rows: number; values: number[]; max: number };
  showZones?: boolean;
  draftPoints?: Point2D[];
  draftMode?: 'none' | 'restricted_polygon' | 'restricted_rect' | 'perimeter_line';
  onCanvasClickPoint?: (pt: Point2D) => void;
  className?: string;
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  warning: '#f59e0b',
  informational: '#06b6d4',
};

export const SurveillanceCanvas: React.FC<SurveillanceCanvasProps> = ({
  sourceElement,
  sourceWidth,
  sourceHeight,
  frameTick = 0,
  opticalFilter = 'rgb',
  tracks,
  zones,
  motion,
  showBoxes = true,
  showTrails = true,
  showMotionGrid = false,
  showHeatmap = false,
  heatmapSnapshot,
  showZones = true,
  draftPoints = [],
  draftMode = 'none',
  onCanvasClickPoint,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Draw background if no active source
    if (!sourceElement) {
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Select a camera source or start inference to render live video stream.', w / 2, h / 2);
      return;
    }

    // Draw frame & apply optional pixel DSP optical filter
    ctx.drawImage(sourceElement, 0, 0, w, h);
    if (opticalFilter !== 'rgb') {
      applyOpticalFilter(ctx, w, h, opticalFilter);
    }

    // Subtle corner tactical framing ticks
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 1.5;
    const tk = 16;
    ctx.beginPath();
    ctx.moveTo(10, 10 + tk); ctx.lineTo(10, 10); ctx.lineTo(10 + tk, 10);
    ctx.moveTo(w - 10 - tk, 10); ctx.lineTo(w - 10, 10); ctx.lineTo(w - 10, 10 + tk);
    ctx.moveTo(10, h - 10 - tk); ctx.lineTo(10, h - 10); ctx.lineTo(10 + tk, h - 10);
    ctx.moveTo(w - 10 - tk, h - 10); ctx.lineTo(w - 10, h - 10); ctx.lineTo(w - 10, h - 10 - tk);
    ctx.stroke();

    // Subtle contrast vignette for HUD legibility
    const grad = ctx.createLinearGradient(0, h - 60, 0, h);
    grad.addColorStop(0, 'rgba(7, 11, 20, 0)');
    grad.addColorStop(1, 'rgba(7, 11, 20, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - 60, w, 60);

    // Spatial occupancy heatmap overlay
    if (showHeatmap && heatmapSnapshot && heatmapSnapshot.max > 0) {
      const { cols, rows, values, max } = heatmapSnapshot;
      const cellW = w / cols;
      const cellH = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const val = values[r * cols + c];
          if (val <= 0) continue;
          const norm = Math.min(1, val / max);
          const alpha = (0.14 + norm * 0.42).toFixed(2);
          const red = Math.round(255 * norm);
          const green = Math.round(180 * (1 - Math.abs(norm - 0.5) * 2));
          const blue = Math.round(220 * (1 - norm));
          ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha})`;
          ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
        }
      }
    }

    // Motion grid overlay
    if (showMotionGrid && motion.activeRegions.length > 0) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
      ctx.lineWidth = 1;
      for (const r of motion.activeRegions) {
        ctx.fillRect(r.x * w, r.y * h, r.w * w, r.h * h);
        ctx.strokeRect(r.x * w, r.y * h, r.w * w, r.h * h);
      }
    }

    // Virtual restricted zones & perimeter tripwires
    if (showZones) {
      for (const zone of zones) {
        if (!zone.enabled || zone.points.length < 2) continue;
        const color = SEVERITY_COLORS[zone.severity] || '#06b6d4';

        if (zone.zone_type === 'perimeter_line') {
          const p0 = zone.points[0];
          const p1 = zone.points[1];
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 5]);
          ctx.beginPath();
          ctx.moveTo(p0.x * w, p0.y * h);
          ctx.lineTo(p1.x * w, p1.y * h);
          ctx.stroke();
          ctx.restore();

          // Label
          const lx = ((p0.x + p1.x) / 2) * w;
          const ly = ((p0.y + p1.y) / 2) * h - 8;
          ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
          ctx.fillRect(lx - 58, ly - 13, 116, 18);
          ctx.fillStyle = color;
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${zone.name} (${zone.direction_mode})`, lx, ly);
        } else if (zone.points.length >= 3) {
          ctx.save();
          ctx.beginPath();
          zone.points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
            else ctx.lineTo(pt.x * w, pt.y * h);
          });
          ctx.closePath();
          ctx.fillStyle =
            zone.severity === 'critical'
              ? 'rgba(239, 68, 68, 0.14)'
              : zone.severity === 'warning'
              ? 'rgba(245, 158, 11, 0.14)'
              : 'rgba(6, 182, 212, 0.14)';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();

          const anchor = zone.points[0];
          ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
          ctx.fillRect(anchor.x * w, Math.max(4, anchor.y * h - 20), 178, 18);
          ctx.fillStyle = color;
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(zone.name, anchor.x * w + 6, Math.max(17, anchor.y * h - 7));
        }
      }
    }

    // Draft zone being drawn
    if (draftMode !== 'none' && draftPoints.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      draftPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      });
      if (draftMode !== 'perimeter_line' && draftPoints.length >= 3) {
        ctx.closePath();
        ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
        ctx.fill();
      }
      ctx.stroke();
      for (const pt of draftPoints) {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Track trails & detection bounding boxes
    for (const track of tracks) {
      const inZone = track.insideZoneIds.length > 0;
      const boxColor = inZone ? '#ef4444' : '#06b6d4';

      // Trail
      if (showTrails && track.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = inZone ? 'rgba(239, 68, 68, 0.75)' : 'rgba(16, 185, 129, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        track.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
          else ctx.lineTo(pt.x * w, pt.y * h);
        });
        ctx.stroke();
        ctx.restore();
      }

      if (showBoxes) {
        const [nx, ny, nw, nh] = track.normBbox;
        const rx = nx * w;
        const ry = ny * h;
        const rw = nw * w;
        const rh = nh * h;

        ctx.strokeStyle = boxColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rh);

        // Center dot
        ctx.fillStyle = boxColor;
        ctx.beginPath();
        ctx.arc(track.center.x * w, track.center.y * h, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Label strip
        const labelText = `#${track.trackId} ${track.class} ${(track.score * 100).toFixed(0)}%`;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const textW = ctx.measureText(labelText).width + 12;
        const labelY = Math.max(18, ry);
        ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
        ctx.fillRect(rx, labelY - 18, textW, 18);
        ctx.fillStyle = inZone ? '#fca5a5' : '#67e8f9';
        ctx.textAlign = 'left';
        ctx.fillText(labelText, rx + 6, labelY - 5);
      }
    }
  }, [sourceElement, sourceWidth, sourceHeight, frameTick, opticalFilter, tracks, zones, motion, showBoxes, showTrails, showMotionGrid, showHeatmap, heatmapSnapshot, showZones, draftPoints, draftMode]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onCanvasClickPoint || draftMode === 'none') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onCanvasClickPoint({ x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) });
  };

  return (
    <canvas
      ref={canvasRef}
      width={960}
      height={540}
      onClick={handleClick}
      className={`w-full h-auto block rounded-lg border border-slate-800 bg-[#0b1220] ${
        draftMode !== 'none' ? 'cursor-crosshair' : ''
      } ${className}`}
    />
  );
};
