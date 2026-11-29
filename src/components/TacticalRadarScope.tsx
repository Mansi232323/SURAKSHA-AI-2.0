import React, { useEffect, useRef } from 'react';
import type { CameraConfig, TrackedObject } from '../types/surveillance';

interface TacticalRadarScopeProps {
  cameras: CameraConfig[];
  selectedCameraId: string;
  tracks: TrackedObject[];
  isRunning: boolean;
  compact?: boolean;
}

/**
 * 360-degree Polar Perimeter Radar & Optical Track Fusion Scope.
 * Projects active COCO-SSD Track IDs relative to the selected camera's schematic bearing
 * and highlights restricted-zone breaches in real time.
 */
export const TacticalRadarScope: React.FC<TacticalRadarScopeProps> = ({
  cameras,
  selectedCameraId,
  tracks,
  isRunning,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sweepAngleRef = useRef(0);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const camerasRef = useRef(cameras);
  camerasRef.current = cameras;
  const selectedRef = useRef(selectedCameraId);
  selectedRef.current = selectedCameraId;
  const runningRef = useRef(isRunning);
  runningRef.current = isRunning;

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const size = canvas.width;
          const cx = size / 2;
          const cy = size / 2;
          const maxR = size * 0.43;

          ctx.clearRect(0, 0, size, size);
          ctx.fillStyle = '#070B14';
          ctx.fillRect(0, 0, size, size);

          // Concentric range rings
          [0.33, 0.66, 1.0].forEach((ratio, idx) => {
            ctx.strokeStyle = idx === 2 ? '#1e293b' : '#131d31';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, cy, maxR * ratio, 0, Math.PI * 2);
            ctx.stroke();
          });

          // Cardinal axes
          ctx.strokeStyle = '#131d31';
          ctx.beginPath();
          ctx.moveTo(cx - maxR, cy);
          ctx.lineTo(cx + maxR, cy);
          ctx.moveTo(cx, cy - maxR);
          ctx.lineTo(cx, cy + maxR);
          ctx.stroke();

          // Cardinal bearing labels
          ctx.fillStyle = '#64748b';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('000° N', cx, cy - maxR - 6);
          ctx.fillText('180° S', cx, cy + maxR + 14);
          ctx.textAlign = 'left';
          ctx.fillText('090°', cx + maxR + 4, cy + 3);
          ctx.textAlign = 'right';
          ctx.fillText('270°', cx - maxR - 4, cy + 3);

          // Camera sector bearings from schematic coordinates around center (50, 50)
          const cams = camerasRef.current;
          for (const cam of cams) {
            const dx = cam.map_x - 50;
            const dy = cam.map_y - 50;
            const bearing = Math.atan2(dy, dx);
            const distNorm = Math.min(0.85, Math.max(0.25, Math.hypot(dx, dy) / 55));
            const px = cx + Math.cos(bearing) * maxR * distNorm;
            const py = cy + Math.sin(bearing) * maxR * distNorm;
            const isSel = cam.id === selectedRef.current;

            // FOV cone toward perimeter
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, maxR * 0.96, bearing - 0.24, bearing + 0.24);
            ctx.closePath();
            ctx.fillStyle = isSel ? 'rgba(6, 182, 212, 0.09)' : 'rgba(16, 185, 129, 0.03)';
            ctx.fill();
            ctx.restore();

            ctx.fillStyle = isSel ? '#22d3ee' : '#10b981';
            ctx.beginPath();
            ctx.arc(px, py, isSel ? 4.5 : 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = isSel ? '#67e8f9' : '#64748b';
            ctx.font = '9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(cam.id, px + 6, py + 3);
          }

          // Animated sweep wedge
          if (runningRef.current) {
            sweepAngleRef.current = (sweepAngleRef.current + 0.032) % (Math.PI * 2);
          } else {
            sweepAngleRef.current = (sweepAngleRef.current + 0.008) % (Math.PI * 2);
          }
          const a = sweepAngleRef.current;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, maxR, a - 0.35, a);
          ctx.closePath();
          ctx.fillStyle = runningRef.current ? 'rgba(6, 182, 212, 0.16)' : 'rgba(6, 182, 212, 0.07)';
          ctx.fill();
          ctx.strokeStyle = runningRef.current ? 'rgba(34, 211, 238, 0.85)' : 'rgba(34, 211, 238, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
          ctx.stroke();
          ctx.restore();

          // Project real active optical tracks into selected camera FOV cone
          const selCam = cams.find((c) => c.id === selectedRef.current);
          const baseBearing = selCam ? Math.atan2(selCam.map_y - 50, selCam.map_x - 50) : -Math.PI / 2;

          for (const t of tracksRef.current) {
            // Map horizontal position [0..1] to +/- 22 deg FOV cone, vertical [0..1] to inverse range
            const azimuth = baseBearing + (t.center.x - 0.5) * 0.76;
            const rangeNorm = Math.max(0.18, Math.min(0.95, 1.0 - t.center.y * 0.72));
            const tx = cx + Math.cos(azimuth) * maxR * rangeNorm;
            const ty = cy + Math.sin(azimuth) * maxR * rangeNorm;
            const breach = t.insideZoneIds.length > 0;

            ctx.fillStyle = breach ? '#ef4444' : '#f59e0b';
            ctx.beginPath();
            ctx.arc(tx, ty, breach ? 5 : 3.8, 0, Math.PI * 2);
            ctx.fill();

            if (breach) {
              ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(tx, ty, 9, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.fillStyle = breach ? '#fca5a5' : '#fde68a';
            ctx.font = '9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`#${t.trackId} ${t.class}`, tx + 7, ty + 3);
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const sizePx = compact ? 260 : 340;

  return (
    <div className="flex flex-col items-center">
      <canvas
        ref={canvasRef}
        width={sizePx}
        height={sizePx}
        className="w-full max-w-[340px] h-auto rounded-lg border border-slate-800 bg-[#070B14]"
      />
      <div className="mt-2 w-full flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span>Active Node: {selectedCameraId}</span>
        <span>Projected Contacts: {tracks.length}</span>
      </div>
    </div>
  );
};
