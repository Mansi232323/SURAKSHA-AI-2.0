# PROJECT REPORT — SURAKSHA AI 2.0

## 1. Abstract
SURAKSHA AI 2.0 is a modular AI surveillance and situational-awareness research prototype uniting real-time computer vision, multi-object tracking, deterministic spatial geometry, and explainable decision support inside a command-and-control interface. Every alert preserves strict separation between observable computer-vision facts and human-configured rule interpretations.

## 2. Problem Statement
Conventional surveillance setups suffer from passive review and operator fatigue, while ungrounded AI demos frequently blur model detections with speculative intent inference or hide dependency limitations. SURAKSHA AI 2.0 provides an auditable, explainable, human-in-the-loop research platform suitable for iDEX / iDEAL internship technical evaluations.

## 3. System Architecture
- **Frontend & Real-Time CV Engine**: React 19, TypeScript, Tailwind CSS v4, TensorFlow.js (`@tensorflow/tfjs` + `@tensorflow-models/coco-ssd`), HTML5 Canvas luminance frame-differencing (`160x90`), ByteTrack-inspired two-stage tracker, and computational geometry module.
- **Backend & Persistence**: Node.js, Express, `better-sqlite3` (WAL mode), Node `crypto.scryptSync` password hashing, HMAC-SHA256 session tokens, and audit logging.
- **Reporting**: RFC-4180 CSV serialization and client-side `jsPDF` report generation with embedded JPEG evidence snapshots.

## 4. Algorithms
- **Ray-Casting Point-in-Polygon**: Evaluates whether a tracked object's normalized centroid falls inside an arbitrary user-drawn polygon.
- **Directional Line Crossing**: Tests 2D segment intersection between consecutive track centroids and a perimeter line, using the signed cross product to classify `entry` vs. `exit`.
- **Two-Stage Track Association**: Matches high-confidence detections first via IoU and centroid proximity, followed by a secondary recovery pass and `maxLostFrames` persistence.

## 5. Limitations & Responsible AI
- Zero facial recognition, biometric identification, or cross-camera identity matching.
- Zero criminal-intent inference or autonomous actuation.
- Experimental rules (e.g., stationary carryable item heuristic) are explicitly flagged and require operator verification.
- Schematic sector coordinates are manually entered for demonstration and never fabricate GPS telemetry.
