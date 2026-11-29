import { jsPDF } from 'jspdf';
import type { EvidenceRecord, IncidentRecord } from '../types/surveillance';

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateIncidentsCsv(incidents: IncidentRecord[]): string {
  const headers = [
    'Incident ID',
    'Timestamp (UTC)',
    'Camera ID',
    'Zone Name',
    'Event Type',
    'Severity',
    'Object Class',
    'Track ID',
    'Confidence',
    'Experimental Rule',
    'Acknowledged',
    'CV Fact Summary',
    'Rule Interpretation',
    'Evidence ID',
  ];

  const rows = incidents.map((inc) =>
    [
      inc.id,
      inc.timestamp,
      inc.camera_id,
      inc.zone_name || 'Full Frame',
      inc.event_type,
      inc.severity,
      inc.object_class,
      inc.track_id,
      inc.confidence.toFixed(3),
      inc.experimental_flag ? 'Yes' : 'No',
      inc.acknowledged ? 'Yes' : 'No',
      inc.fact_summary,
      inc.rule_summary,
      inc.evidence_id || 'None',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function generateIncidentPdfReport(
  incidents: IncidentRecord[],
  evidence: EvidenceRecord[],
  operatorName: string
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  // Header band
  doc.setFillColor(11, 18, 34);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(6, 182, 212);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('SURAKSHA AI 2.0 — INCIDENT & ANALYTICS REPORT', 14, 14);

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${new Date().toISOString()}   |   Operator: ${operatorName}`, 14, 21);
  doc.text('Classification: Educational & Defence-Tech Research Prototype (Non-Operational)', 14, 26);

  y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Executive Event Summary (Recorded Observations Only)', 14, y);
  y += 7;

  const criticalCount = incidents.filter((i) => i.severity === 'critical').length;
  const warningCount = incidents.filter((i) => i.severity === 'warning').length;
  const infoCount = incidents.filter((i) => i.severity === 'informational').length;

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Total Logged Incidents: ${incidents.length}   |   Critical: ${criticalCount}   |   Warning: ${warningCount}   |   Informational: ${infoCount}   |   Evidence Frames: ${evidence.length}`,
    14,
    y
  );
  y += 8;

  // Class distribution
  const classCounts: Record<string, number> = {};
  for (const inc of incidents) {
    classCounts[inc.object_class] = (classCounts[inc.object_class] || 0) + 1;
  }
  const classLine =
    Object.keys(classCounts).length > 0
      ? Object.entries(classCounts)
          .map(([k, v]) => `${k}: ${v}`)
          .join('  ·  ')
      : 'No recorded object events yet.';
  doc.text(`Object Class Breakdown: ${classLine}`, 14, y, { maxWidth: pageWidth - 28 });
  y += 10;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Chronological Incident Log', 14, y);
  y += 7;

  if (incidents.length === 0) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'italic');
    doc.text('No incidents have been triggered in the current database. Run Live Surveillance or Video Intelligence to log events.', 14, y);
    y += 10;
  } else {
    const slice = incidents.slice(0, 30);
    for (const inc of slice) {
      if (y > 262) {
        doc.addPage();
        y = 18;
      }
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(
        `[${inc.severity.toUpperCase()}] ${inc.event_type} — ${inc.camera_id} · ${inc.object_class} (Track #${inc.track_id})`,
        14,
        y
      );
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`Time: ${inc.timestamp} · Zone: ${inc.zone_name || 'Full Frame'} · Conf: ${(inc.confidence * 100).toFixed(1)}%`, 14, y);
      y += 4.5;
      const wrapped = doc.splitTextToSize(`Observation: ${inc.fact_summary} | Rule: ${inc.rule_summary}`, pageWidth - 28);
      doc.text(wrapped, 14, y);
      y += wrapped.length * 4.2 + 3;
    }
  }

  if (evidence.length > 0) {
    if (y > 210) {
      doc.addPage();
      y = 18;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('3. Evidence Frame References (Latest Captures)', 14, y);
    y += 7;

    for (const ev of evidence.slice(0, 4)) {
      if (y > 220) {
        doc.addPage();
        y = 18;
      }
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`${ev.id} · ${ev.camera_id} · ${ev.event_type} · ${ev.timestamp}`, 14, y);
      y += 3;
      try {
        doc.addImage(ev.image_data_url, 'JPEG', 14, y, 72, 40.5);
        y += 46;
      } catch {
        y += 6;
      }
    }
  }

  // Responsible Use Disclaimer
  if (y > 255) {
    doc.addPage();
    y = 18;
  }
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, pageWidth - 14, y);
  y += 6;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Responsible-Use Statement: SURAKSHA AI 2.0 is an educational research prototype. It performs zero facial recognition, zero biometric identity matching, zero criminal-intent inference, and zero autonomous actuation. All metrics reflect recorded session observations only.',
    14,
    y,
    { maxWidth: pageWidth - 28 }
  );

  return doc;
}

export function generateMissionTelemetryJson(payload: {
  exportedAt: string;
  operator: string;
  cameras: unknown[];
  zones: unknown[];
  settings: unknown;
  incidents: IncidentRecord[];
  activeTracks: unknown[];
}): string {
  return JSON.stringify(
    {
      schema: 'suraksha-ai-2.0-mission-bundle',
      prototypeNotice: 'Educational & Defence Research Prototype — Non-Operational',
      ...payload,
    },
    null,
    2
  );
}
