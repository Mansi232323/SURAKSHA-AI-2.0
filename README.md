# SURAKSHA AI 2.0

**Advanced AI-Powered Intelligent Defence Surveillance & Situational-Awareness Research Prototype (iDEX / iDEAL Evaluation)**

SURAKSHA AI 2.0 is a full-stack, modular defence surveillance prototype built with **React + TypeScript + TensorFlow.js (COCO-SSD)** on the frontend and **Node.js + Express + SQLite (WAL)** on the backend. It demonstrates real computer vision, ByteTrack-inspired multi-object tracking, EO/IR optical DSP filters, deterministic perimeter geometry, explainable rule evaluation, and ECE edge telemetry ingestion.

---

## Implemented 25 Features

1. **Live AI Surveillance** — Real-time TensorFlow.js COCO-SSD (`lite_mobilenet_v2`) inference on live webcams, sample CCTV perimeter nodes, and uploaded MP4/WebM videos with Start/Pause/Stop controls and measured FPS.
2. **Multi-Class Object Detection** — Detects people, cars, trucks, buses, motorcycles, bicycles, backpacks, suitcases, and handbags with configurable confidence thresholds and class filters.
3. **Multi-Object Tracking** — Two-stage IoU + centroid tracker preserving Track IDs across temporary occlusions, computing normalized velocities and movement trails.
4. **Virtual Restricted Zones & Perimeter Tripwires** — Interactive polygon, rectangle, and directional entry/exit line editor using ray-casting and 2D cross-product intersection geometry.
5. **Explainable Rule-Based Event Engine** — Separates raw computer-vision observations (`fact_summary`) from rule triggers (`rule_summary`) with per-track cooldowns.
6. **Loitering & Stationary Dwell Detection** — Flags tracked subjects dwelling inside zones beyond configurable dwell seconds.
7. **Abandoned-Object Candidate Heuristic (Experimental)** — Clearly labeled heuristic detecting stationary carryable baggage without a nearby person track.
8. **Rapid Displacement / Sprint Anomaly** — Flags high normalized velocity spikes relative to frame dimensions.
9. **Frame-Difference Luminance Motion Grid** — Real-time pixel differencing with configurable sensitivity delta and active motion cells overlay.
10. **EO/IR Spectrum DSP Modes** — Real-time pixel-level Thermal Ironbow, NVG Phosphor Green, and Sobel Edge Detection views on live canvas feeds.
11. **360° Polar Tactical Radar Scope** — Live bearing/range projection of tracked objects onto an SVG radar display with crimson zone-breach markers.
12. **10-Location Perimeter Matrix & Sector Schematic** — Interactive 10-location optical surveillance matrix (`CAM-01`–`CAM-10`) plus local webcam node (`CAM-11`) with drag/click schematic repositioning.
13. **Command Center & Tracking Analytics** — Real-time FPS/detection time series, object-class breakdown charts, and live tracker telemetry table.
14. **SQLite WAL Persistence** — Persistent storage (`data/suraksha.db`) for cameras, zones, incidents, JPEG evidence, settings, users, sessions, audit logs, and edge telemetry.
15. **Operator Authentication & RBAC** — `scrypt` password hashing, timing-safe comparison, Bearer session tokens (memory-only on client), and environment `ADMIN_PASSCODE` override.
16. **Security & Operator Audit Trail** — Immutable SQLite audit log recording authentication, configuration updates, and acknowledgements.
17. **Annotated Evidence Frame Capture** — Manual and automatic JPEG evidence capture with bounding boxes and timestamp burn-in.
18. **RFC-4180 CSV & Formatted jsPDF Reports** — One-click export of verified session incidents and embedded evidence frames.
19. **Honest Python 3.15.2 Compatibility Matrix & PowerShell Setup** — Transparent evaluation of `torch`/`ultralytics` wheel availability plus downloadable `setup_suraksha.ps1`.
20. **In-App 6-Case Verification Suite & iDEX Dossier** — Executable browser self-tests alongside ECE hardware blueprint, RoE matrix, and technical Q&A.
21. **Spatial Activity & Intrusion Heatmap Overlay** — Accumulates tracked-object centroids on a `24×14` occupancy grid rendered over the live viewport with reset support.
22. **Crowd / Personnel Density & Vehicle Count Rules** — Configurable frame-level `maxPersonDensity` and `maxVehicleCount` thresholds persisted in SQLite.
23. **Optical Low-Light / Blackout / Glare Tamper Monitor** — Computes frame luminance mean and standard deviation in `MotionDetector` to flag obstructed/blackout or blinded/glare camera feeds.
24. **Interactive Incident Evidence Inspector & JSON Mission Telemetry Bundle** — Inline JPEG evidence inspection in the Incident Timeline plus full mission state export (`suraksha_mission_bundle_*.json`).
25. **Edge Hardware & Sensor Telemetry Bridge (`POST /api/edge-telemetry`)** — REST endpoint and SQLite table allowing external Jetson Orin Nano, Raspberry Pi, or 24 GHz FMCW radar nodes to stream range/bearing/thermal/power packets into System Diagnostics.

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Verification & Testing

```bash
npm run lint    # TypeScript static type check
npm test        # Run standalone deterministic unit tests (tests/run_tests.ts)
npm run build   # Build production Vite bundle
```

---

## Edge Hardware Telemetry REST Example

Authenticated external hardware nodes (Jetson, Raspberry Pi, ESP32) can push telemetry packets directly to SQLite:

```bash
curl -X POST http://localhost:3000/api/edge-telemetry \
  -H "Authorization: Bearer <OPERATOR_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "node_id": "JETSON-NANO-01",
    "sensor_type": "24GHz_FMCW_RADAR",
    "range_m": 42.5,
    "bearing_deg": 135,
    "cpu_temp_c": 49.2,
    "power_w": 7.4,
    "notes": "East perimeter Doppler ping"
  }'
```

---

## Deployment Guide

### Option A — Direct GitHub Pages from `main` Root (No GitHub Actions Needed)

The repository root already includes the pre-built production `index.html`, `404.html`, `.nojekyll`, `assets/`, and `src/assets/images/` (automatically refreshed whenever `npm run build` runs). It runs all 10 surveillance locations, TensorFlow.js COCO-SSD AI detection, tracking, zones, heatmaps, evidence capture, and CSV/PDF/JSON exports directly in your browser using `localStorage`.

1. Upload the project files to your GitHub repository.
2. Open **Settings → Pages**.
3. Under **Build and deployment → Source**, keep **Deploy from a branch**.
4. Select branch **`main`** and folder **`/(root)`**, then click **Save**.
5. Wait ~1 minute and open your GitHub Pages URL (`https://<your-username>.github.io/SURAKSHA-AI-2.0/`).

### Option B — Full-Stack Deployment with SQLite (Render / Railway / Cloud Run)

- **Build Command**: `npm install && npm run build`
- **Start Command**: `NODE_ENV=production npm start`
- **Port**: Reads `process.env.PORT` automatically (defaults to `3000`).

---

## Responsible-Use Statement

This system is strictly an educational and defence-technology research prototype:
- Performs **no** facial recognition or biometric identity matching.
- Performs **no** criminal-intent inference.
- Contains **no** autonomous targeting or weapon-control actuation logic.
- Tested exclusively on authorized cameras, uploaded test clips, and sample frames.

Licensed under the [MIT License](./LICENSE).
