import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Play,
  Plus,
  Radio,
  Trash2,
  AlertTriangle,
  Eye,
} from 'lucide-react';
import type {
  AuditLogRecord,
  AuthStatus,
  CameraConfig,
  EdgeTelemetryRecord,
  EvidenceRecord,
  IncidentRecord,
  PipelineMetrics,
  RuleSettings,
  TrackedObject,
  ZoneConfig,
} from '../types/surveillance';
import { GeospatialSchematic } from './GeospatialSchematic';
import {
  downloadTextFile,
  generateIncidentPdfReport,
  generateIncidentsCsv,
  generateMissionTelemetryJson,
} from '../engine/reportGenerator';
import { runVerificationSuite, type VerificationTestResult } from '../engine/selfTests';
import {
  ECE_HARDWARE_LAYERS,
  FIVE_MIN_DEMO_SCRIPT,
  FULL_PROJECT_REPORT_MD,
  IDEX_CHALLENGE_ALIGNMENT,
  INTERVIEW_QA_DEFENCE,
  INTERVIEW_QA_TECHNICAL,
  POWERSHELL_SETUP_SCRIPT,
  PYTHON_COMPATIBILITY_MATRIX,
  ROE_MATRIX,
  TWO_MIN_PITCH,
} from '../data/researchDocs';

const ALL_COCO_CLASSES = [
  'person',
  'car',
  'truck',
  'bus',
  'motorcycle',
  'bicycle',
  'backpack',
  'suitcase',
  'handbag',
  'laptop',
  'cell phone',
];

export const AlertManagementView: React.FC<{
  settings: RuleSettings;
  onSaveSettings: (next: RuleSettings) => Promise<void>;
}> = ({ settings, onSaveSettings }) => {
  const [draft, setDraft] = useState<RuleSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const toggleClass = (cls: string) => {
    const exists = draft.enabledClasses.includes(cls);
    const next = exists
      ? draft.enabledClasses.filter((c) => c !== cls)
      : [...draft.enabledClasses, cls];
    setDraft({ ...draft, enabledClasses: next });
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveSettings(draft);
      setSavedMsg('Rule configuration saved to SQLite.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Alert Rules & Threshold Management</h2>
          <p className="text-xs text-slate-400">
            Configure transparent, explainable decision rules. All alerts separate raw CV facts from rule triggers.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Rule Configuration'}
        </button>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-md bg-emerald-950/50 border border-emerald-800 text-xs text-emerald-300">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <h3 className="font-display text-sm font-semibold text-white">Temporal & Spatial Thresholds</h3>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Minimum Detection Confidence</span>
              <span className="font-mono text-cyan-300 tabular-nums">
                {(draft.confidenceThreshold * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={0.85}
              step={0.05}
              value={draft.confidenceThreshold}
              onChange={(e) => setDraft({ ...draft, confidenceThreshold: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Loitering Dwell Threshold (seconds)</span>
              <span className="font-mono text-amber-300 tabular-nums">{draft.loiteringSeconds}s</span>
            </div>
            <input
              type="range"
              min={2}
              max={60}
              step={1}
              value={draft.loiteringSeconds}
              onChange={(e) => setDraft({ ...draft, loiteringSeconds: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Abandoned-Object Candidate Threshold (Experimental)</span>
              <span className="font-mono text-amber-300 tabular-nums">{draft.abandonedSeconds}s</span>
            </div>
            <input
              type="range"
              min={3}
              max={60}
              step={1}
              value={draft.abandonedSeconds}
              onChange={(e) => setDraft({ ...draft, abandonedSeconds: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Experimental heuristic: flags stationary carryable items (backpack/suitcase/handbag) with no nearby person track.
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Tracker Occlusion Tolerance (max lost frames)</span>
              <span className="font-mono text-slate-300 tabular-nums">{draft.maxLostFrames} frames</span>
            </div>
            <input
              type="range"
              min={2}
              max={40}
              step={1}
              value={draft.maxLostFrames}
              onChange={(e) => setDraft({ ...draft, maxLostFrames: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Max Personnel Density</span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {draft.maxPersonDensity === 0 ? 'Disabled' : `${draft.maxPersonDensity} persons`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={draft.maxPersonDensity}
                onChange={(e) => setDraft({ ...draft, maxPersonDensity: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Max Vehicle Count</span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {draft.maxVehicleCount === 0 ? 'Disabled' : `${draft.maxVehicleCount} vehicles`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={draft.maxVehicleCount}
                onChange={(e) => setDraft({ ...draft, maxVehicleCount: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-200 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enableTamperMonitor}
              onChange={(e) => setDraft({ ...draft, enableTamperMonitor: e.target.checked })}
              className="accent-cyan-400"
            />
            Enable Optical Tamper / Blackout / Glare Monitor (luminance mean &amp; contrast guard)
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoCaptureEvidence}
              onChange={(e) => setDraft({ ...draft, autoCaptureEvidence: e.target.checked })}
              className="accent-cyan-400"
            />
            Automatically capture annotated JPEG evidence frames on Warning/Critical alerts
          </label>
        </div>

        <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <h3 className="font-display text-sm font-semibold text-white">Enabled COCO-SSD Detection Classes</h3>
          <p className="text-xs text-slate-400">
            Filter which object categories are surfaced by the computer-vision pipeline and passed to the rule engine.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {ALL_COCO_CLASSES.map((cls) => {
              const active = draft.enabledClasses.includes(cls);
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => toggleClass(cls)}
                  className={`px-3 py-2 text-xs font-medium rounded-md border text-left capitalize transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200'
                      : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {cls}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const IncidentTimelineView: React.FC<{
  incidents: IncidentRecord[];
  evidence: EvidenceRecord[];
  onAcknowledge: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}> = ({ incidents, evidence, onAcknowledge, onClearAll }) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'informational'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [expandedIncidentId, setExpandedIncidentId] = useState<string | null>(null);

  const filtered = incidents.filter((inc) => {
    if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
    if (dateFilter && !inc.timestamp.startsWith(dateFilter)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        inc.event_type.toLowerCase().includes(q) ||
        inc.object_class.toLowerCase().includes(q) ||
        inc.camera_id.toLowerCase().includes(q) ||
        inc.zone_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Incident Timeline & Explainability Log</h2>
          <p className="text-xs text-slate-400">
            Chronological log distinguishing raw detection observations from rule interpretations.
          </p>
        </div>

        <button
          onClick={onClearAll}
          disabled={incidents.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 border border-rose-800/70 hover:bg-rose-950/40 rounded-md disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Stored Incidents
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#0E1525] border border-slate-800">
        <div className="flex items-center gap-1 bg-[#070B14] p-1 rounded-md border border-slate-800">
          {(['all', 'critical', 'warning', 'informational'] as const).map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer ${
                severityFilter === sev ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="date"
            aria-label="Filter incidents by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
          />
          {dateFilter && (
            <button
              onClick={() => setDateFilter('')}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Clear Date
            </button>
          )}
          <input
            type="text"
            placeholder="Search camera, zone, object class, event..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-64 px-3 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-lg bg-[#0E1525] border border-dashed border-slate-800 text-center text-sm text-slate-400">
          No incidents match the current filter. Run Live Surveillance to capture real rule events.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inc) => {
            const linkedEvidence = inc.evidence_id
              ? evidence.find((e) => e.id === inc.evidence_id || e.incident_id === inc.id)
              : evidence.find((e) => e.incident_id === inc.id);
            const isExpanded = expandedIncidentId === inc.id;
            return (
              <div key={inc.id} className="p-4 rounded-lg bg-[#0E1525] border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono font-semibold ${
                        inc.severity === 'critical'
                          ? 'text-rose-400'
                          : inc.severity === 'warning'
                          ? 'text-amber-400'
                          : 'text-cyan-400'
                      }`}
                    >
                      [{inc.severity.toUpperCase()}]
                    </span>
                    <span className="font-semibold text-white">{inc.event_type}</span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono text-slate-300">{inc.camera_id}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">{inc.zone_name || 'Full Frame'}</span>
                    {Boolean(inc.experimental_flag) && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span className="text-amber-300 font-mono">Experimental Heuristic</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono text-slate-400 tabular-nums">{inc.timestamp}</span>
                    {linkedEvidence && (
                      <button
                        onClick={() => setExpandedIncidentId(isExpanded ? null : inc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-800/70 rounded cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        {isExpanded ? 'Hide Evidence' : 'Inspect Evidence'}
                      </button>
                    )}
                    {!inc.acknowledged ? (
                      <button
                        onClick={() => onAcknowledge(inc.id)}
                        className="px-2.5 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span className="text-emerald-400 font-mono text-[11px]">Acknowledged</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                  <div>
                    <div className="text-slate-400 mb-0.5">Computer-Vision Observation</div>
                    <div className="text-slate-200">{inc.fact_summary}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 mb-0.5">Rule Interpretation</div>
                    <div className="text-slate-200">{inc.rule_summary}</div>
                  </div>
                </div>
                <div className="text-xs text-slate-400">{inc.explanation}</div>

                {isExpanded && linkedEvidence && (
                  <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-5 rounded overflow-hidden border border-slate-700 bg-black">
                      <img
                        src={linkedEvidence.image_data_url}
                        alt={`Evidence frame for ${inc.id}`}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-video object-cover"
                      />
                    </div>
                    <div className="md:col-span-7 space-y-2 text-xs">
                      <div className="font-mono text-cyan-300">Evidence ID: {linkedEvidence.id}</div>
                      <div className="text-slate-300">
                        Captured at {linkedEvidence.timestamp} on {linkedEvidence.camera_id} · Track #
                        {linkedEvidence.track_id} ({linkedEvidence.object_class})
                      </div>
                      <div className="p-2.5 rounded bg-[#070B14] border border-slate-800 font-mono text-[11px] text-slate-400 break-all">
                        Metadata: {linkedEvidence.metadata_json}
                      </div>
                      <a
                        href={linkedEvidence.image_data_url}
                        download={`${linkedEvidence.id}.jpg`}
                        className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Annotated JPEG Snapshot
                      </a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const EvidenceGalleryView: React.FC<{
  evidence: EvidenceRecord[];
  onDeleteEvidence: (id: string) => Promise<void>;
}> = ({ evidence, onDeleteEvidence }) => {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Evidence Frame Gallery</h2>
        <p className="text-xs text-slate-400">
          Annotated JPEG event snapshots stored in SQLite with timestamp, camera ID, and Track ID metadata.
        </p>
      </div>

      {evidence.length === 0 ? (
        <div className="p-10 rounded-lg bg-[#0E1525] border border-dashed border-slate-800 text-center text-sm text-slate-400">
          No evidence frames captured yet. Use "Capture Snapshot" in Live Surveillance or enable auto-capture on alerts.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {evidence.map((ev) => (
            <div key={ev.id} className="rounded-lg bg-[#0E1525] border border-slate-800 overflow-hidden">
              <img
                src={ev.image_data_url}
                alt={`${ev.event_type} snapshot on ${ev.camera_id}`}
                referrerPolicy="no-referrer"
                className="w-full aspect-video object-cover bg-black"
              />
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{ev.event_type}</span>
                  <span className="font-mono text-cyan-300">{ev.camera_id}</span>
                </div>
                <div className="text-slate-400 font-mono tabular-nums">
                  {ev.timestamp} · Track #{ev.track_id} ({ev.object_class})
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                  <a
                    href={ev.image_data_url}
                    download={`${ev.id}.jpg`}
                    className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download JPEG
                  </a>
                  <button
                    onClick={() => onDeleteEvidence(ev.id)}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ReportsView: React.FC<{
  incidents: IncidentRecord[];
  evidence: EvidenceRecord[];
  cameras: CameraConfig[];
  zones: ZoneConfig[];
  settings: RuleSettings;
  tracks: TrackedObject[];
  authStatus: AuthStatus;
}> = ({ incidents, evidence, cameras, zones, settings, tracks, authStatus }) => {
  const handleCsv = () => {
    const csv = generateIncidentsCsv(incidents);
    downloadTextFile(`suraksha_incidents_${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handlePdf = () => {
    const doc = generateIncidentPdfReport(
      incidents,
      evidence,
      authStatus.user?.displayName || 'Research Evaluator'
    );
    doc.save(`suraksha_report_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleJsonBundle = () => {
    const json = generateMissionTelemetryJson({
      exportedAt: new Date().toISOString(),
      operator: authStatus.user?.displayName || 'Research Evaluator',
      cameras,
      zones,
      settings,
      incidents,
      activeTracks: tracks,
    });
    downloadTextFile(
      `suraksha_mission_bundle_${new Date().toISOString().slice(0, 10)}.json`,
      json,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Incident Report & Mission Bundle Generator</h2>
        <p className="text-xs text-slate-400">
          Export verified session incidents, evidence references, and full mission configuration as CSV, PDF, or JSON telemetry bundles.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
          <div>
            <h3 className="font-display text-base font-semibold text-white">RFC-4180 CSV Export</h3>
            <p className="text-xs text-slate-400 mt-1">
              Exports all {incidents.length} recorded incidents with timestamps, camera IDs, Track IDs, confidence scores,
              CV observations, and rule summaries.
            </p>
          </div>
          <button
            onClick={handleCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV Dataset
          </button>
        </div>

        <div className="p-6 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <FileText className="w-6 h-6 text-cyan-400" />
          <div>
            <h3 className="font-display text-base font-semibold text-white">Formatted PDF Research Report</h3>
            <p className="text-xs text-slate-400 mt-1">
              Generates an executive incident summary, object-class breakdown, chronological table, up to 4 embedded
              evidence snapshots, and responsible-use statement.
            </p>
          </div>
          <button
            onClick={handlePdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Generate &amp; Download PDF
          </button>
        </div>

        <div className="p-6 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <FileJson className="w-6 h-6 text-amber-400" />
          <div>
            <h3 className="font-display text-base font-semibold text-white">JSON Mission Telemetry Bundle</h3>
            <p className="text-xs text-slate-400 mt-1">
              Snapshots all {cameras.length} camera nodes, {zones.length} virtual zones, active rule thresholds, live
              tracks, and {incidents.length} incidents for post-mission debriefs.
            </p>
          </div>
          <button
            onClick={handleJsonBundle}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON Bundle
          </button>
        </div>
      </div>
    </div>
  );
};

export const CameraConfigView: React.FC<{
  cameras: CameraConfig[];
  selectedCameraId: string;
  onSelectCamera: (id: string) => void;
  onSaveCamera: (cam: Omit<CameraConfig, 'updated_at'>) => Promise<void>;
  onDeleteCamera: (id: string) => Promise<void>;
}> = ({ cameras, selectedCameraId, onSelectCamera, onSaveCamera, onDeleteCamera }) => {
  const [camId, setCamId] = useState('CAM-12');
  const [name, setName] = useState('Perimeter West Gate');
  const [sourceType, setSourceType] = useState<'webcam' | 'video' | 'sample' | 'rtsp_proxy'>('webcam');
  const [sourceUrl, setSourceUrl] = useState('device:default');
  const [locationLabel, setLocationLabel] = useState('Manual Sector L (Demo Coordinate)');
  const [placementMode, setPlacementMode] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveCamera({
      id: camId.trim().toUpperCase(),
      name: name.trim(),
      source_type: sourceType,
      source_url: sourceUrl.trim(),
      location_label: locationLabel.trim(),
      map_x: 50,
      map_y: 50,
      status: sourceType === 'rtsp_proxy' ? 'unavailable' : 'standby',
      notes: 'User-configured camera node.',
    });
  };

  const handlePlaceCamera = async (id: string, x: number, y: number) => {
    const target = cameras.find((c) => c.id === id);
    if (!target) return;
    await onSaveCamera({
      ...target,
      map_x: x,
      map_y: y,
    });
    setPlacementMode(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Multi-Camera Architecture & Geospatial Schematic</h2>
        <p className="text-xs text-slate-400">
          Modular camera registry supporting local webcams, video files, and sample frames. Unavailable RTSP streams fail gracefully without crashing the console.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-sm font-semibold text-white">Schematic Placement</h3>
            <button
              onClick={() => setPlacementMode(!placementMode)}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                placementMode ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {placementMode ? `Click Map to Place ${selectedCameraId}` : `Reposition ${selectedCameraId}`}
            </button>
          </div>
          <GeospatialSchematic
            cameras={cameras}
            selectedCameraId={selectedCameraId}
            onSelectCamera={onSelectCamera}
            placementMode={placementMode}
            onPlaceCamera={handlePlaceCamera}
          />
        </div>

        <form onSubmit={handleAdd} className="lg:col-span-5 p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
          <h3 className="font-display text-sm font-semibold text-white">Add / Update Camera Node</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Camera ID</label>
              <input
                type="text"
                value={camId}
                onChange={(e) => setCamId(e.target.value)}
                required
                className="w-full px-3 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Source Type</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as 'webcam' | 'video' | 'sample' | 'rtsp_proxy')}
                className="w-full px-2.5 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white"
              >
                <option value="webcam">Local Webcam</option>
                <option value="sample">Sample Frame</option>
                <option value="video">Video File</option>
                <option value="rtsp_proxy">RTSP Bridge (Requires Edge Proxy)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Camera Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Source Identifier / URL</label>
            <input
              type="text"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Manual Sector Location Label</label>
            <input
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-[#070B14] border border-slate-700 rounded text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Camera Node
          </button>
        </form>
      </div>

      {/* Camera Table */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-4">Camera ID</th>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Source Type</th>
              <th className="py-2 pr-4">Manual Location</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {cameras.map((cam) => (
              <tr key={cam.id}>
                <td className="py-2.5 pr-4 font-mono text-cyan-300">{cam.id}</td>
                <td className="py-2.5 pr-4 text-white font-medium">{cam.name}</td>
                <td className="py-2.5 pr-4 font-mono text-slate-300">{cam.source_type}</td>
                <td className="py-2.5 pr-4 text-slate-400">{cam.location_label}</td>
                <td className="py-2.5 pr-4 font-mono text-emerald-400">{cam.status}</td>
                <td className="py-2.5 text-right space-x-3">
                  <button
                    onClick={() => onSelectCamera(cam.id)}
                    className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Select
                  </button>
                  {!['CAM-01', 'CAM-02', 'CAM-03'].includes(cam.id) && (
                    <button
                      onClick={() => onDeleteCamera(cam.id)}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SystemDiagnosticsView: React.FC<{
  backendMode?: 'sqlite' | 'static-browser';
  metrics: PipelineMetrics;
  auditLogs: AuditLogRecord[];
  authStatus: AuthStatus;
  edgeTelemetry: EdgeTelemetryRecord[];
  onIngestEdgeTelemetry: (packet: {
    node_id: string;
    sensor_type: string;
    range_m: number | null;
    bearing_deg: number | null;
    cpu_temp_c: number | null;
    power_w: number | null;
    notes: string;
  }) => Promise<void>;
  onClearEdgeTelemetry: () => Promise<void>;
}> = ({ backendMode = 'sqlite', metrics, auditLogs, authStatus, edgeTelemetry, onIngestEdgeTelemetry, onClearEdgeTelemetry }) => {
  const [testResults, setTestResults] = useState<VerificationTestResult[]>([]);
  const [runningTests, setRunningTests] = useState(false);
  const [downloadingPagesZip, setDownloadingPagesZip] = useState(false);

  const [edgeNodeId, setEdgeNodeId] = useState('JETSON-NANO-01');
  const [edgeSensorType, setEdgeSensorType] = useState('24GHz_FMCW_RADAR');
  const [edgeRange, setEdgeRange] = useState('42.5');
  const [edgeBearing, setEdgeBearing] = useState('135');
  const [edgeTemp, setEdgeTemp] = useState('49.2');
  const [edgePower, setEdgePower] = useState('7.4');
  const [edgeNotes, setEdgeNotes] = useState('Sector East perimeter Doppler ping');
  const [edgeSubmitting, setEdgeSubmitting] = useState(false);

  const handleRunTests = async () => {
    setRunningTests(true);
    try {
      const res = await runVerificationSuite();
      setTestResults(res);
    } finally {
      setRunningTests(false);
    }
  };

  const handleDownloadPagesBundle = async () => {
    setDownloadingPagesZip(true);
    try {
      const res = await fetch('/api/export-github-pages-zip');
      if (!res.ok) throw new Error('Failed to build GitHub Pages bundle.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'suraksha-github-pages-complete.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingPagesZip(false);
    }
  };

  const handleEdgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEdgeSubmitting(true);
    try {
      await onIngestEdgeTelemetry({
        node_id: edgeNodeId,
        sensor_type: edgeSensorType,
        range_m: edgeRange ? Number(edgeRange) : null,
        bearing_deg: edgeBearing ? Number(edgeBearing) : null,
        cpu_temp_c: edgeTemp ? Number(edgeTemp) : null,
        power_w: edgePower ? Number(edgePower) : null,
        notes: edgeNotes,
      });
    } finally {
      setEdgeSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">System Diagnostics & Compatibility Verification</h2>
          <p className="text-xs text-slate-400">
            Live runtime telemetry, executable self-test suite, audit logs, and honest Python 3.15.2 compatibility matrix.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {backendMode === 'sqlite' && (
            <button
              onClick={handleDownloadPagesBundle}
              disabled={downloadingPagesZip}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-400 hover:bg-emerald-300 text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPagesZip ? 'Packaging Complete ZIP...' : 'Download Complete GitHub ZIP (main root)'}
            </button>
          )}

          <button
            onClick={handleRunTests}
            disabled={runningTests}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {runningTests ? 'Running Suite...' : 'Run 6-Case Verification Suite'}
          </button>
        </div>
      </div>

      {/* Runtime Health Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400">TF.js Backend</div>
          <div className="font-mono text-base font-bold text-white mt-1">
            {metrics.modelLoaded ? metrics.backendName.toUpperCase() : 'STANDBY'}
          </div>
        </div>
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400">Measured FPS</div>
          <div className="font-mono text-base font-bold text-emerald-400 tabular-nums mt-1">
            {metrics.fps.toFixed(1)} FPS
          </div>
        </div>
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400">Inference Latency</div>
          <div className="font-mono text-base font-bold text-cyan-300 tabular-nums mt-1">
            {metrics.inferenceMs.toFixed(1)} ms
          </div>
        </div>
        <div className="p-4 rounded-lg bg-[#0E1525] border border-slate-800">
          <div className="text-xs text-slate-400">Auth / Persistence</div>
          <div className="font-mono text-base font-bold text-white mt-1">
            {authStatus.authenticated ? `SIGNED IN (${authStatus.user?.role})` : 'READ-ONLY SESSION'}
          </div>
        </div>
      </div>

      {/* Executable Test Results */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
        <h3 className="font-display text-sm font-semibold text-white">Executable Verification Results</h3>
        {testResults.length === 0 ? (
          <p className="text-xs text-slate-400">
            Click "Run 6-Case Verification Suite" above to execute deterministic tests on geometry, tracking, rule triggers, CSV/PDF export, and SQLite health.
          </p>
        ) : (
          <div className="divide-y divide-slate-800 text-xs">
            {testResults.map((t) => (
              <div key={t.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {t.status === 'passed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="font-mono text-slate-300">{t.id}</span>
                  <span className="font-medium text-white">{t.name}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">{t.details}</span>
                </div>
                <span className="font-mono tabular-nums text-slate-400">{t.durationMs} ms</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Python 3.15.2 Honest Compatibility Report */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Python 3.15.2 Dependency Compatibility Matrix (Honest Evaluation)
            </h3>
            <p className="text-xs text-slate-400">
              Evaluated against Windows 10/11 target requirements. Never falsely claims wheel support where PyTorch/Ultralytics lack cp315 binaries.
            </p>
          </div>
          <button
            onClick={() => downloadTextFile('setup_suraksha.ps1', POWERSHELL_SETUP_SCRIPT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            Download PowerShell Setup
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4">Dependency</th>
                <th className="py-2 pr-4">Python 3.15.2 Status</th>
                <th className="py-2 pr-4">Verified Trade-Off</th>
                <th className="py-2">Recommended Path</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {PYTHON_COMPATIBILITY_MATRIX.map((row) => (
                <tr key={row.package}>
                  <td className="py-3 pr-4 font-mono text-cyan-300 align-top">{row.package}</td>
                  <td className="py-3 pr-4 font-mono align-top">
                    <span
                      className={
                        row.python315Status === 'Supported'
                          ? 'text-emerald-400'
                          : row.python315Status === 'Partial / Build Required'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }
                    >
                      {row.python315Status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-slate-300 align-top">{row.tradeOff}</td>
                  <td className="py-3 text-slate-400 align-top">{row.recommendedPath}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edge Hardware / Sensor Telemetry Bridge */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-400" />
              Edge Hardware &amp; Sensor Telemetry Bridge (REST Ingestion)
            </h3>
            <p className="text-xs text-slate-400">
              Persist hardware telemetry and radar/PIR range-bearing packets from Jetson Orin Nano, Raspberry Pi, or ESP32 nodes into SQLite via <code className="font-mono text-cyan-300">POST /api/edge-telemetry</code>.
            </p>
          </div>
          {edgeTelemetry.length > 0 && (
            <button
              onClick={onClearEdgeTelemetry}
              className="px-3 py-1.5 text-xs text-rose-300 border border-rose-800/70 hover:bg-rose-950/40 rounded cursor-pointer"
            >
              Clear Packets
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleEdgeSubmit} className="lg:col-span-5 p-4 rounded bg-[#070B14] border border-slate-800 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Node ID</label>
                <input
                  type="text"
                  value={edgeNodeId}
                  onChange={(e) => setEdgeNodeId(e.target.value)}
                  required
                  className="w-full px-2.5 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Sensor / SoC Type</label>
                <select
                  value={edgeSensorType}
                  onChange={(e) => setEdgeSensorType(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white font-mono"
                >
                  <option value="24GHz_FMCW_RADAR">24GHz_FMCW_RADAR</option>
                  <option value="JETSON_ORIN_NANO">JETSON_ORIN_NANO</option>
                  <option value="RPI5_HAILO8L">RPI5_HAILO8L</option>
                  <option value="PIR_ULTRASONIC_NODE">PIR_ULTRASONIC_NODE</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Range (m)</label>
                <input
                  type="number"
                  step="0.1"
                  value={edgeRange}
                  onChange={(e) => setEdgeRange(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Bearing (°)</label>
                <input
                  type="number"
                  step="1"
                  value={edgeBearing}
                  onChange={(e) => setEdgeBearing(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Temp (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={edgeTemp}
                  onChange={(e) => setEdgeTemp(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Power (W)</label>
                <input
                  type="number"
                  step="0.1"
                  value={edgePower}
                  onChange={(e) => setEdgePower(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Packet Notes</label>
              <input
                type="text"
                value={edgeNotes}
                onChange={(e) => setEdgeNotes(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#0E1525] border border-slate-700 rounded text-white"
              />
            </div>

            <button
              type="submit"
              disabled={edgeSubmitting}
              className="w-full px-3 py-2 font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded cursor-pointer disabled:opacity-50"
            >
              {edgeSubmitting ? 'Ingesting Packet...' : 'Log Hardware Telemetry Packet'}
            </button>

            <div className="pt-2 border-t border-slate-800 text-[11px] font-mono text-slate-400 overflow-x-auto">
              curl -X POST /api/edge-telemetry -H &quot;Authorization: Bearer &lt;TOKEN&gt;&quot; -H &quot;Content-Type: application/json&quot; -d &apos;&#123;&quot;node_id&quot;:&quot;JETSON-01&quot;,&quot;sensor_type&quot;:&quot;24GHz_FMCW_RADAR&quot;,&quot;range_m&quot;:42.5,&quot;bearing_deg&quot;:135&#125;&apos;
            </div>
          </form>

          <div className="lg:col-span-7 overflow-x-auto max-h-[280px]">
            {edgeTelemetry.length === 0 ? (
              <div className="p-8 rounded bg-[#070B14] border border-dashed border-slate-800 text-center text-xs text-slate-400">
                No external hardware telemetry packets logged yet. Submit a test packet on the left or POST from an edge device.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 pr-3">Node ID</th>
                    <th className="py-2 pr-3">Sensor</th>
                    <th className="py-2 pr-3 text-right">Range / Brg</th>
                    <th className="py-2 pr-3 text-right">Thermal / Power</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                  {edgeTelemetry.map((pkt) => (
                    <tr key={pkt.id}>
                      <td className="py-2 pr-3 text-slate-400">{pkt.timestamp.slice(11, 19)}</td>
                      <td className="py-2 pr-3 text-cyan-300">{pkt.node_id}</td>
                      <td className="py-2 pr-3 text-white">{pkt.sensor_type}</td>
                      <td className="py-2 pr-3 text-right text-slate-300">
                        {pkt.range_m !== null ? `${pkt.range_m}m` : '-'} / {pkt.bearing_deg !== null ? `${pkt.bearing_deg}°` : '-'}
                      </td>
                      <td className="py-2 pr-3 text-right text-emerald-300">
                        {pkt.cpu_temp_c !== null ? `${pkt.cpu_temp_c}°C` : '-'} · {pkt.power_w !== null ? `${pkt.power_w}W` : '-'}
                      </td>
                      <td className="py-2 font-sans text-slate-300">{pkt.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
        <h3 className="font-display text-sm font-semibold text-white">Security & Operator Audit Log</h3>
        {!authStatus.authenticated ? (
          <p className="text-xs text-slate-400">
            Sign in with operator credentials to inspect SQLite audit trail entries.
          </p>
        ) : auditLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No audit entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto max-h-[240px]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-4">Timestamp</th>
                  <th className="py-2 pr-4">Actor</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Target</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-4 text-slate-400">{log.timestamp.slice(0, 19)}</td>
                    <td className="py-2 pr-4 text-cyan-300">{log.actor}</td>
                    <td className="py-2 pr-4 text-white">{log.action}</td>
                    <td className="py-2 pr-4 text-slate-300">{log.target}</td>
                    <td className="py-2 font-sans text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AboutProjectView: React.FC = () => {
  const [tab, setTab] = useState<'idex' | 'overview' | 'interview' | 'pitch'>('idex');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">About SURAKSHA AI 2.0 & iDEX Evaluation Dossier</h2>
          <p className="text-xs text-slate-400">
            iDEX challenge alignment, ECE+AI edge blueprint, 2-minute panel pitch, 5-minute demo script, and technical interview Q&A.
          </p>
        </div>

        <button
          onClick={() => downloadTextFile('PROJECT_REPORT.md', FULL_PROJECT_REPORT_MD, 'text/markdown;charset=utf-8')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Download PROJECT_REPORT.md
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#0E1525] border border-slate-800 w-fit">
        <button
          onClick={() => setTab('idex')}
          className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
            tab === 'idex' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          iDEX Mission & ECE Blueprint
        </button>
        <button
          onClick={() => setTab('overview')}
          className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
            tab === 'overview' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Research Abstract & Scope
        </button>
        <button
          onClick={() => setTab('pitch')}
          className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
            tab === 'pitch' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          2-Min Pitch & 5-Min Demo
        </button>
        <button
          onClick={() => setTab('interview')}
          className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
            tab === 'interview' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Technical & Panel Q&A
        </button>
      </div>

      {tab === 'idex' && (
        <div className="space-y-6">
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              iDEX / DISC Defence Capability Alignment
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-4">Operational Domain</th>
                    <th className="py-2 pr-4">Field Problem</th>
                    <th className="py-2 pr-4">Implemented Prototype Mechanism</th>
                    <th className="py-2">Readiness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {IDEX_CHALLENGE_ALIGNMENT.map((row) => (
                    <tr key={row.domain}>
                      <td className="py-3 pr-4 font-semibold text-white align-top">{row.domain}</td>
                      <td className="py-3 pr-4 text-slate-400 align-top">{row.challenge}</td>
                      <td className="py-3 pr-4 text-slate-200 align-top">{row.implementation}</td>
                      <td className="py-3 font-mono text-cyan-300 align-top whitespace-nowrap">{row.trl}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
              <h3 className="font-display text-base font-semibold text-white">
                ECE Hardware-Software Edge Co-Design Blueprint
              </h3>
              <div className="space-y-3">
                {ECE_HARDWARE_LAYERS.map((l) => (
                  <div key={l.layer} className="p-3 rounded bg-[#070B14] border border-slate-800 space-y-1 text-xs">
                    <div className="font-mono text-cyan-300">{l.layer}</div>
                    <div className="text-slate-200">{l.components}</div>
                    <div className="font-mono text-slate-400">Bus / Protocol: {l.interface}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
              <h3 className="font-display text-base font-semibold text-white">
                Human-in-the-Loop Rules of Engagement (RoE) Matrix
              </h3>
              <div className="space-y-3">
                {ROE_MATRIX.map((r) => (
                  <div key={r.tier} className="p-3 rounded bg-[#070B14] border border-slate-800 space-y-1 text-xs">
                    <div className="font-semibold text-white">{r.tier}</div>
                    <div className="text-slate-400">Trigger: {r.trigger}</div>
                    <div className="text-slate-300">System: {r.systemAction}</div>
                    <div className="text-emerald-300">Operator: {r.humanAction}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3 text-sm text-slate-300 leading-relaxed">
            <h3 className="font-display text-base font-semibold text-white">Abstract & Engineering Objective</h3>
            <p>
              SURAKSHA AI 2.0 is an intelligent surveillance and situational-awareness research prototype built for
              iDEX / iDEAL internship technical evaluations. It bridges real-time computer vision, multi-object
              tracking, spatial computational geometry, and explainable decision support inside a single executable
              command-center platform.
            </p>
            <p>
              Every alert preserves full provenance: the exact object class, confidence score, normalized coordinates,
              and Track ID observed by the neural network alongside the specific rule threshold that triggered the
              event.
            </p>
          </div>

          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3 text-sm text-slate-300 leading-relaxed">
            <h3 className="font-display text-base font-semibold text-white">Strict Responsible-AI Boundaries</h3>
            <ul className="space-y-2 text-xs">
              <li>• No facial recognition, biometric identification, or person re-identification across cameras.</li>
              <li>• No criminal-intent inference or automated threat scoring against individuals.</li>
              <li>• No autonomous targeting, actuation, or operational defence-deployment claims.</li>
              <li>• Experimental rules (abandoned-object heuristic) are explicitly flagged for human review.</li>
            </ul>
          </div>
        </div>
      )}

      {tab === 'pitch' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
            <h3 className="font-display text-base font-semibold text-white">2-Minute Panel Explanation</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{TWO_MIN_PITCH}</p>
          </div>

          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-3">
            <h3 className="font-display text-base font-semibold text-white">5-Minute Live Demo Script</h3>
            <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              {FIVE_MIN_DEMO_SCRIPT.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {tab === 'interview' && (
        <div className="space-y-6">
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Core Technical Q&A</h3>
            <div className="divide-y divide-slate-800">
              {INTERVIEW_QA_TECHNICAL.map((item) => (
                <div key={item.q} className="py-3 space-y-1">
                  <div className="text-sm font-medium text-cyan-300">{item.q}</div>
                  <div className="text-xs text-slate-300 leading-relaxed">{item.a}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Defence & Deep-Tech Panel Q&A</h3>
            <div className="divide-y divide-slate-800">
              {INTERVIEW_QA_DEFENCE.map((item) => (
                <div key={item.q} className="py-3 space-y-1">
                  <div className="text-sm font-medium text-emerald-300">{item.q}</div>
                  <div className="text-xs text-slate-300 leading-relaxed">{item.a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
