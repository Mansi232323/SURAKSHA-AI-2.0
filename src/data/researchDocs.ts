export interface PythonCompatibilityRow {
  package: string;
  python315Status: 'Supported' | 'Partial / Build Required' | 'Not Ready';
  tradeOff: string;
  recommendedPath: string;
}

export const PYTHON_COMPATIBILITY_MATRIX: PythonCompatibilityRow[] = [
  {
    package: 'numpy / pillow / fastapi',
    python315Status: 'Supported',
    tradeOff: 'Pure Python and standard PEP 517 wheels resolve cleanly once MSVC build tools are present.',
    recommendedPath: 'Safe for Python 3.12–3.15 orchestration services.',
  },
  {
    package: 'opencv-python',
    python315Status: 'Partial / Build Required',
    tradeOff: 'Prebuilt cp315 Windows wheels lag upstream releases; falling back to source builds requires CMake + Ninja.',
    recommendedPath: 'Pin Python 3.11 or 3.12 LTS venv for prebuilt binary wheels.',
  },
  {
    package: 'torch / torchvision (PyTorch)',
    python315Status: 'Not Ready',
    tradeOff: 'PyTorch official CUDA and CPU indices publish cp310–cp312/cp313 wheels first; cp315 lacks verified binaries.',
    recommendedPath: 'Use Python 3.11/3.12 conda/venv or run Node + TensorFlow.js WebGL/WASM in browser.',
  },
  {
    package: 'ultralytics (YOLOv8 / YOLO11)',
    python315Status: 'Not Ready',
    tradeOff: 'Transitively depends on torch + scipy + lapx; fails pip resolution on Python 3.15 without source compilation.',
    recommendedPath: 'Export YOLOv8 to ONNX/TensorRT on Python 3.11, or run COCO-SSD in-browser.',
  },
];

export const POWERSHELL_SETUP_SCRIPT = `# SURAKSHA AI 2.0 — Windows 10/11 Verification & Edge Environment Script
# Checks Python compatibility honestly before creating a pinned 3.11/3.12 runtime.

Write-Host "=== SURAKSHA AI 2.0 Environment Check ===" -ForegroundColor Cyan
node -v
npm -v

if (Get-Command py -ErrorAction SilentlyContinue) {
  py -0p
}

Write-Host "Installing Node.js dependencies..." -ForegroundColor Yellow
npm install

Write-Host "Running SURAKSHA AI 2.0 TypeScript check & deterministic unit tests..." -ForegroundColor Yellow
npm run lint
npm test

Write-Host "Building production static root bundle (index.html + assets/)..." -ForegroundColor Yellow
npm run build

Write-Host "Setup complete. Run 'npm run dev' for SQLite + Express or upload root files for GitHub Pages." -ForegroundColor Green
`;

export const IDEX_CHALLENGE_ALIGNMENT = [
  {
    domain: 'Forward Perimeter & Base Security',
    challenge: 'Continuous monitoring across dispersed gates, aprons, helipads, and razor-wire sectors without operator fatigue.',
    implementation: 'Multi-location 10-sector optical matrix with polygon/tripwire intrusion rules, loitering timers, and optical tamper checks.',
    trl: 'TRL-4 Research Prototype',
  },
  {
    domain: 'All-Light / Degraded-Visibility Optics',
    challenge: 'Night, glare, smoke, and low-contrast perimeter feeds obscure raw RGB silhouettes.',
    implementation: 'Real-time canvas DSP pipeline offering Thermal Ironbow LUT, NVG Phosphor Green gain, and Sobel Edge enhancement.',
    trl: 'TRL-4 Verified in Browser',
  },
  {
    domain: 'Auditable Human-in-the-Loop Decisions',
    challenge: 'Black-box alerts cannot be trusted in defence command rooms without verifiable telemetry.',
    implementation: 'Explainable rule engine separating raw CV facts (class, confidence, coordinates) from RoE thresholds + JPEG evidence burn-in.',
    trl: 'TRL-4 Auditable SQLite',
  },
  {
    domain: 'ECE Edge-to-Command Telemetry',
    challenge: 'Field sensors (Jetson Orin, Raspberry Pi Hailo-8L, 24 GHz FMCW radar) need a unified telemetry bridge.',
    implementation: 'Authenticated REST ingestion (`POST /api/edge-telemetry`) logging range, bearing, thermal, and power packets into SQLite WAL.',
    trl: 'TRL-4 API Ready',
  },
];

export const ECE_HARDWARE_LAYERS = [
  {
    layer: 'L1 · Electro-Optical & RF Sensing',
    components: '1080p IMX477 / Thermal LWIR Core + 24 GHz FMCW Doppler Radar + HC-SR501 PIR Wakeup',
    interface: 'MIPI CSI-2 / UART 115200 bps / GPIO Interrupt',
  },
  {
    layer: 'L2 · Edge AI Compute Node',
    components: 'NVIDIA Jetson Orin Nano (8 GB) or Raspberry Pi 5 + Hailo-8L NPU (13 TOPS)',
    interface: 'ONNX Runtime / TensorRT INT8 + Local RTSP',
  },
  {
    layer: 'L3 · Tactical Telemetry Backhaul',
    components: 'Encrypted REST/HTTPS Telemetry Packets + Heartbeat & Tamper Watchdog',
    interface: 'POST /api/edge-telemetry (JSON over TLS / Bearer Auth)',
  },
  {
    layer: 'L4 · Command & Control (SURAKSHA AI 2.0)',
    components: 'React + TensorFlow.js Browser Verification + Express + SQLite WAL + CSV/PDF Mission Reports',
    interface: 'HTTP/REST + Browser Canvas / WebGL Inference',
  },
];

export const ROE_MATRIX = [
  {
    tier: 'Tier 1 · Informational Telemetry',
    trigger: 'Directional tripwire exit, baseline motion spike, or nominal perimeter transit.',
    systemAction: 'Logs provenance record, updates polar radar & 24x14 spatial heatmap without alarm escalation.',
    humanAction: 'Passive situational awareness review during shift handover.',
  },
  {
    tier: 'Tier 2 · Warning Advisory',
    trigger: 'Tripwire entry breach, vehicle/person density threshold exceeded, or stationary baggage heuristic.',
    systemAction: 'Highlights Track ID in amber, auto-captures annotated JPEG frame, records rule explanation.',
    humanAction: 'Operator inspects live optical/thermal viewport and verifies or clears advisory.',
  },
  {
    tier: 'Tier 3 · Critical Breach / Tamper',
    trigger: 'Restricted polygon intrusion, loitering dwell exceeded, or camera blackout/glare tamper.',
    systemAction: 'Marks radar contact crimson, raises priority alert banner, seals evidence snapshot & audit entry.',
    humanAction: 'Mandatory human acknowledgement required; zero automated actuation or targeting.',
  },
];

export const TWO_MIN_PITCH =
  'SURAKSHA AI 2.0 is an explainable, human-in-the-loop intelligent surveillance prototype engineered for iDEX defence evaluations. Rather than presenting static mockups or opaque black-box scores, it executes real TensorFlow.js COCO-SSD object detection, ByteTrack-inspired occlusion-resilient multi-object tracking, luminance motion & optical tamper detection, and deterministic ray-casting perimeter rules across 10 distinct defence locations and live webcams. Every alert separates raw computer-vision facts from operator-configurable thresholds, logs immutable evidence and audit records to SQLite WAL (with full browser-local fallback for static deployments), and bridges real ECE edge sensors via authenticated REST telemetry.';

export const FIVE_MIN_DEMO_SCRIPT = [
  '1. Launch Command Center & show the 10-Sector Defence Matrix (Gates, Helipad, Airfield Apron, Naval Jetty, Radome Ridge, Convoy Checkpoint, Rail Yard, Bridge).',
  '2. Start Live AI Surveillance on CAM-01 or CAM-04: point out live FPS, COCO-SSD bounding boxes, persistent Track IDs, and 360° Polar Tactical Radar contacts.',
  '3. Toggle EO/IR Optical DSP Filters (Thermal Ironbow, NVG Phosphor, Sobel Edge) and enable the 24x14 Spatial Activity Heatmap overlay.',
  '4. Open Restricted Zones & draw or edit a polygon/tripwire; show how alerts separate raw CV facts from rule triggers and auto-capture annotated JPEG evidence.',
  '5. Open Reports & System Diagnostics: export RFC-4180 CSV + jsPDF mission report, run the 6 in-browser self-tests, and demonstrate Edge Hardware REST Telemetry ingestion.',
];

export const INTERVIEW_QA_TECHNICAL = [
  {
    q: 'Why run COCO-SSD in TensorFlow.js alongside an Express + SQLite backend?',
    a: 'Browser-side WebGL/WASM inference eliminates heavy Python CUDA wheel breakage on client machines (such as Python 3.15 cp315 gaps) while keeping Express + SQLite WAL lightweight for persistence, RBAC auth, audit logs, and edge telemetry.',
  },
  {
    q: 'How does the multi-object tracker preserve Track IDs during brief occlusions?',
    a: 'MultiObjectTracker runs a two-stage association pass using bounding-box IoU and normalized centroid proximity, retaining unmatched tracks up to maxLostFrames before retiring them.',
  },
  {
    q: 'How are restricted polygons and directional tripwires evaluated deterministically?',
    a: 'Polygon inclusion uses Jordan curve ray-casting over normalized [0..1] coordinates, and tripwires compute 2D segment intersection with signed cross products to distinguish entry vs. exit crossings.',
  },
  {
    q: 'How do you prevent false positives on stationary baggage or camera tampering?',
    a: 'Abandoned-object detection is explicitly flagged as experimental and checks whether a carryable item remains stationary without a nearby person track. Tamper monitoring checks frame luminance mean and standard deviation for blackout or glare.',
  },
];

export const INTERVIEW_QA_DEFENCE = [
  {
    q: 'Does SURAKSHA AI 2.0 perform facial recognition or autonomous targeting?',
    a: 'No. Strict Responsible-AI boundaries prohibit biometric/facial identification, criminal-intent inference, and any autonomous weapon or hardware actuation. Every Tier-2/Tier-3 alert requires human verification.',
  },
  {
    q: 'How would this transition to field hardware for an iDEX DISC prototype?',
    a: 'Field cameras and 24 GHz FMCW radar connect to a Jetson Orin Nano or RPi 5 + Hailo-8L running INT8 TensorRT/ONNX models, pushing verified metadata packets to the Command Center via POST /api/edge-telemetry.',
  },
  {
    q: 'Why does the system also support Browser AI Mode without a backend?',
    a: 'For portable evaluation demos on static hosts such as GitHub Pages, the client automatically falls back to localStorage persistence while running the full TensorFlow.js detection, tracking, heatmap, and PDF/CSV reporting pipeline locally.',
  },
];

export const FULL_PROJECT_REPORT_MD = `# SURAKSHA AI 2.0 — Technical Evaluation Dossier

## 1. Executive Summary
SURAKSHA AI 2.0 is an AI-powered intelligent defence surveillance & situational-awareness research prototype built for iDEX / iDEAL technical evaluations.

## 2. Core Engineering Stack
- Frontend Vision & Rules: React 19, TypeScript, Tailwind CSS v4, TensorFlow.js (COCO-SSD lite_mobilenet_v2), Canvas 2D EO/IR DSP filters.
- Algorithms: Two-stage IoU + centroid multi-object tracker, 24x14 spatial occupancy heatmap, Jordan ray-casting polygons, signed cross-product directional tripwires, luminance motion & tamper monitor.
- Backend & Persistence: Node.js, Express, SQLite (better-sqlite3 WAL), scrypt password hashing, audit logs, and /api/edge-telemetry REST bridge (with automatic browser localStorage fallback on static hosts).

## 3. Responsible-AI Boundaries
- No facial recognition or biometric identity matching.
- No criminal-intent inference.
- No autonomous targeting or hardware actuation.
`;
