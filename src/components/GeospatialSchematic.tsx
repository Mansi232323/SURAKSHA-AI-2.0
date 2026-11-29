import React from 'react';
import type { CameraConfig } from '../types/surveillance';

interface GeospatialSchematicProps {
  cameras: CameraConfig[];
  selectedCameraId: string;
  onSelectCamera: (camId: string) => void;
  onPlaceCamera?: (camId: string, x: number, y: number) => void;
  placementMode?: boolean;
}

export const GeospatialSchematic: React.FC<GeospatialSchematicProps> = ({
  cameras,
  selectedCameraId,
  onSelectCamera,
  onPlaceCamera,
  placementMode = false,
}) => {
  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!placementMode || !onPlaceCamera) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1))));
    const y = Math.max(5, Math.min(95, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1))));
    onPlaceCamera(selectedCameraId, x, y);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Demonstration Schematic Grid · Manually Configured Coordinates (No Fabricated GPS)
        </span>
        {placementMode && (
          <span className="font-mono text-cyan-300">
            Click schematic to reposition {selectedCameraId}
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 800 360"
        onClick={handleSvgClick}
        className={`w-full h-auto rounded-lg border border-slate-800 bg-[#070B14] ${
          placementMode ? 'cursor-crosshair' : ''
        }`}
      >
        {/* Coordinate grid */}
        {[100, 200, 300, 400, 500, 600, 700].map((x) => (
          <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={360} stroke="#111b2e" strokeWidth="1" />
        ))}
        {[60, 120, 180, 240, 300].map((y) => (
          <line key={`hy-${y}`} x1={0} y1={y} x2={800} y2={y} stroke="#111b2e" strokeWidth="1" />
        ))}

        {/* Schematic compound outline */}
        <rect x="80" y="45" width="640" height="270" fill="none" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="6 4" />
        <rect x="210" y="105" width="160" height="110" fill="rgba(15, 23, 42, 0.7)" stroke="#334155" strokeWidth="1" />
        <text x="290" y="164" textAnchor="middle" fill="#64748b" fontSize="11" fontFamily="JetBrains Mono">
          RESEARCH BLOCK A
        </text>

        <rect x="440" y="115" width="190" height="130" fill="rgba(15, 23, 42, 0.7)" stroke="#334155" strokeWidth="1" />
        <text x="535" y="182" textAnchor="middle" fill="#64748b" fontSize="11" fontFamily="JetBrains Mono">
          COURTYARD SECTOR B
        </text>

        {/* Camera nodes */}
        {cameras.map((cam) => {
          const cx = (cam.map_x / 100) * 800;
          const cy = (cam.map_y / 100) * 360;
          const isSelected = cam.id === selectedCameraId;
          const ringColor = isSelected ? '#22d3ee' : cam.status === 'unavailable' ? '#ef4444' : '#10b981';

          return (
            <g
              key={cam.id}
              onClick={(e) => {
                if (placementMode) return;
                e.stopPropagation();
                onSelectCamera(cam.id);
              }}
              className="cursor-pointer"
            >
              <circle cx={cx} cy={cy} r={22} fill="rgba(6, 182, 212, 0.08)" stroke={ringColor} strokeWidth="1" strokeDasharray="3 3" />
              <circle cx={cx} cy={cy} r={7} fill={ringColor} />
              <rect x={cx - 48} y={cy + 12} width="96" height="18" rx="3" fill="#0e1525" stroke="#334155" strokeWidth="1" />
              <text
                x={cx}
                y={cy + 24}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="10"
                fontFamily="JetBrains Mono"
              >
                {cam.id} ({cam.map_x},{cam.map_y})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
