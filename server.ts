import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import Database from 'better-sqlite3';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'suraksha.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize SQLite schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'operator', 'analyst')),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cameras (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    source_type TEXT NOT NULL CHECK(source_type IN ('webcam', 'video', 'sample', 'rtsp_proxy')),
    source_url TEXT NOT NULL,
    location_label TEXT NOT NULL,
    map_x REAL NOT NULL,
    map_y REAL NOT NULL,
    status TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS zones (
    id TEXT PRIMARY KEY,
    camera_id TEXT NOT NULL,
    name TEXT NOT NULL,
    zone_type TEXT NOT NULL CHECK(zone_type IN ('restricted_polygon', 'restricted_rect', 'perimeter_line')),
    points_json TEXT NOT NULL,
    direction_mode TEXT NOT NULL DEFAULT 'bidirectional',
    severity TEXT NOT NULL CHECK(severity IN ('informational', 'warning', 'critical')),
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS evidence (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL,
    camera_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    event_type TEXT NOT NULL,
    object_class TEXT NOT NULL,
    track_id INTEGER NOT NULL,
    image_data_url TEXT NOT NULL,
    metadata_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    timestamp TEXT NOT NULL,
    camera_id TEXT NOT NULL,
    zone_id TEXT NOT NULL DEFAULT '',
    zone_name TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK(severity IN ('informational', 'warning', 'critical')),
    object_class TEXT NOT NULL,
    track_id INTEGER NOT NULL,
    confidence REAL NOT NULL,
    explanation TEXT NOT NULL,
    fact_summary TEXT NOT NULL,
    rule_summary TEXT NOT NULL,
    experimental_flag INTEGER NOT NULL DEFAULT 0,
    evidence_id TEXT NOT NULL DEFAULT '',
    acknowledged INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    details TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS edge_telemetry (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    node_id TEXT NOT NULL,
    sensor_type TEXT NOT NULL,
    range_m REAL,
    bearing_deg REAL,
    cpu_temp_c REAL,
    power_w REAL,
    notes TEXT NOT NULL DEFAULT ''
  );
`);

// Ensure core modular defence camera profiles and sample zones exist (never fabricate incidents or telemetry)
const oldCam3 = db.prepare("SELECT source_type FROM cameras WHERE id = 'CAM-03'").get() as { source_type: string } | undefined;
if (oldCam3 && oldCam3.source_type === 'webcam') {
  db.prepare("DELETE FROM cameras WHERE id = 'CAM-03'").run();
}
const oldCam5 = db.prepare("SELECT source_type FROM cameras WHERE id = 'CAM-05'").get() as { source_type: string } | undefined;
if (oldCam5 && oldCam5.source_type === 'webcam') {
  db.prepare("DELETE FROM cameras WHERE id = 'CAM-05'").run();
}

const seedNow = new Date().toISOString();
const insertCamIgnore = db.prepare(`
  INSERT OR IGNORE INTO cameras (id, name, source_type, source_url, location_label, map_x, map_y, status, notes, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
insertCamIgnore.run(
  'CAM-01',
  'North Vehicle Gate',
  'sample',
  '/src/assets/images/sample_gate_feed_1795934158706.jpg',
  'Sector A · Vehicle Entry Barrier (North Gate)',
  24,
  30,
  'ready',
  'Daylight vehicle entry gate with barrier arm, sedan, delivery truck, motorcycle, and pedestrians.',
  seedNow
);
insertCamIgnore.run(
  'CAM-02',
  'Research Courtyard Plaza',
  'sample',
  '/src/assets/images/sample_courtyard_feed_1795934158889.jpg',
  'Sector B · Central Pedestrian Plaza',
  72,
  34,
  'ready',
  'Daylight courtyard plaza with pedestrians, bicycle, and unattended suitcase candidate.',
  seedNow
);
insertCamIgnore.run(
  'CAM-03',
  'Airfield Apron Perimeter',
  'sample',
  '/src/assets/images/sample_airbase_apron_1795936898151.jpg',
  'Sector C · Hangar Tarmac & Apron',
  76,
  74,
  'ready',
  'Defence airfield apron with utility truck, service van, tarmac safety markings, and technicians.',
  seedNow
);
insertCamIgnore.run(
  'CAM-04',
  'Forward Fence Sector',
  'sample',
  '/src/assets/images/sample_perimeter_fence_1795936898731.jpg',
  'Sector D · Outer Razor-Wire Perimeter',
  22,
  74,
  'ready',
  'Outer boundary fence feed with patrol sedan, motorcycle, guard booth, and pedestrian with backpack.',
  seedNow
);
insertCamIgnore.run(
  'CAM-05',
  'Tactical Helipad Deck',
  'sample',
  '/src/assets/images/sample_helipad_deck_1795937819910.jpg',
  'Sector E · South Helipad Landing Zone',
  48,
  18,
  'ready',
  'Helipad apron with utility pickup truck, two ground crew personnel, and equipment case.',
  seedNow
);
insertCamIgnore.run(
  'CAM-06',
  'Naval Supply Jetty',
  'sample',
  '/src/assets/images/sample_harbor_dock_1795937821216.jpg',
  'Sector F · Coastal Supply Pier & Quay',
  88,
  52,
  'ready',
  'Coastal jetty with cargo truck, two dockworkers with backpacks, shipping containers, and patrol craft.',
  seedNow
);
insertCamIgnore.run(
  'CAM-07',
  'Convoy Highway Checkpoint',
  'sample',
  '/src/assets/images/sample_convoy_highway_1795937820079.jpg',
  'Sector G · Logistics Highway Approach',
  48,
  86,
  'ready',
  'Highway logistics checkpoint with box truck, sedans, service van, motorcycle rider, and guard.',
  seedNow
);
insertCamIgnore.run(
  'CAM-08',
  'Radar & Telemetry Compound',
  'sample',
  '/src/assets/images/sample_radar_compound_1795937822239.jpg',
  'Sector H · High-Ground Radome Ridge',
  86,
  20,
  'ready',
  'Hillside radome station with SUV, service van, security booth, and field engineers.',
  seedNow
);
insertCamIgnore.run(
  'CAM-09',
  'Rail Freight & Munitions Yard',
  'sample',
  '/src/assets/images/sample_rail_depot_1795937821101.jpg',
  'Sector I · Rail Logistics Siding',
  12,
  50,
  'ready',
  'Rail freight siding platform with logistics truck, car, and three workers with backpacks.',
  seedNow
);
insertCamIgnore.run(
  'CAM-10',
  'River Bridge Chokepoint',
  'sample',
  '/src/assets/images/sample_bridge_crossing_1795937822049.jpg',
  'Sector J · Tactical Bridge Approach',
  86,
  86,
  'ready',
  'River bridge checkpoint with intercity bus, sedan, cyclist, pedestrian, and guard kiosk.',
  seedNow
);
insertCamIgnore.run(
  'CAM-11',
  'Local Optical Webcam Node',
  'webcam',
  'device:default',
  'Sector K · Operator Desk Sensor',
  50,
  52,
  'standby',
  'Authorized local webcam feed via browser MediaDevices API.',
  seedNow
);

const insertZoneIgnore = db.prepare(`
  INSERT OR IGNORE INTO zones (id, camera_id, name, zone_type, points_json, direction_mode, severity, enabled, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
insertZoneIgnore.run(
  'ZONE-GATE-INNER',
  'CAM-01',
  'Restricted Barrier Buffer',
  'restricted_polygon',
  JSON.stringify([
    { x: 0.34, y: 0.42 },
    { x: 0.72, y: 0.42 },
    { x: 0.76, y: 0.78 },
    { x: 0.30, y: 0.78 },
  ]),
  'bidirectional',
  'critical',
  1,
  seedNow
);
insertZoneIgnore.run(
  'LINE-GATE-ENTRY',
  'CAM-01',
  'Gate Entry Tripwire',
  'perimeter_line',
  JSON.stringify([
    { x: 0.22, y: 0.62 },
    { x: 0.78, y: 0.48 },
  ]),
  'entry',
  'warning',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-PLAZA-PILLAR',
  'CAM-02',
  'East Walkway Sterile Zone',
  'restricted_rect',
  JSON.stringify([
    { x: 0.68, y: 0.52 },
    { x: 0.88, y: 0.52 },
    { x: 0.88, y: 0.86 },
    { x: 0.68, y: 0.86 },
  ]),
  'bidirectional',
  'warning',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-APRON-HANGAR',
  'CAM-03',
  'Hangar 3 Sterile Apron',
  'restricted_polygon',
  JSON.stringify([
    { x: 0.45, y: 0.46 },
    { x: 0.86, y: 0.46 },
    { x: 0.86, y: 0.78 },
    { x: 0.45, y: 0.78 },
  ]),
  'bidirectional',
  'critical',
  1,
  seedNow
);
insertZoneIgnore.run(
  'LINE-APRON-TAXIWAY',
  'CAM-03',
  'Tarmac Safety Line',
  'perimeter_line',
  JSON.stringify([
    { x: 0.28, y: 0.76 },
    { x: 0.78, y: 0.64 },
  ]),
  'entry',
  'warning',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-FENCE-BUFFER',
  'CAM-04',
  'Perimeter Fence Sterile Strip',
  'restricted_polygon',
  JSON.stringify([
    { x: 0.36, y: 0.48 },
    { x: 0.74, y: 0.48 },
    { x: 0.74, y: 0.88 },
    { x: 0.36, y: 0.88 },
  ]),
  'bidirectional',
  'critical',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-HELIPAD-PAD',
  'CAM-05',
  'Helipad Landing Clear Zone',
  'restricted_polygon',
  JSON.stringify([
    { x: 0.28, y: 0.28 },
    { x: 0.78, y: 0.28 },
    { x: 0.84, y: 0.68 },
    { x: 0.24, y: 0.68 },
  ]),
  'bidirectional',
  'critical',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-JETTY-QUAY',
  'CAM-06',
  'Naval Quay Loading Exclusion',
  'restricted_rect',
  JSON.stringify([
    { x: 0.40, y: 0.36 },
    { x: 0.75, y: 0.36 },
    { x: 0.75, y: 0.75 },
    { x: 0.40, y: 0.75 },
  ]),
  'bidirectional',
  'warning',
  1,
  seedNow
);
insertZoneIgnore.run(
  'LINE-CONVOY-GATE',
  'CAM-07',
  'Checkpoint Barrier Tripwire',
  'perimeter_line',
  JSON.stringify([
    { x: 0.38, y: 0.64 },
    { x: 0.86, y: 0.64 },
  ]),
  'entry',
  'critical',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-RADAR-FENCE',
  'CAM-08',
  'Radome Inner Security Apron',
  'restricted_polygon',
  JSON.stringify([
    { x: 0.22, y: 0.54 },
    { x: 0.68, y: 0.54 },
    { x: 0.68, y: 0.84 },
    { x: 0.22, y: 0.84 },
  ]),
  'bidirectional',
  'critical',
  1,
  seedNow
);
insertZoneIgnore.run(
  'ZONE-RAIL-PLATFORM',
  'CAM-09',
  'Munitions Loading Bay Strip',
  'restricted_rect',
  JSON.stringify([
    { x: 0.48, y: 0.46 },
    { x: 0.88, y: 0.46 },
    { x: 0.88, y: 0.84 },
    { x: 0.48, y: 0.84 },
  ]),
  'bidirectional',
  'warning',
  1,
  seedNow
);
insertZoneIgnore.run(
  'LINE-BRIDGE-APPROACH',
  'CAM-10',
  'Bridge Checkpoint Stop Line',
  'perimeter_line',
  JSON.stringify([
    { x: 0.30, y: 0.60 },
    { x: 0.72, y: 0.46 },
  ]),
  'entry',
  'warning',
  1,
  seedNow
);

const settingsCountRow = db.prepare('SELECT COUNT(*) as cnt FROM settings').get() as { cnt: number };
if (settingsCountRow.cnt === 0) {
  const defaultSettings = {
    confidenceThreshold: 0.45,
    loiteringSeconds: 6,
    abandonedSeconds: 8,
    motionSensitivity: 22,
    maxLostFrames: 12,
    maxPersonDensity: 4,
    maxVehicleCount: 3,
    enableTamperMonitor: true,
    autoCaptureEvidence: true,
    enabledClasses: ['person', 'car', 'truck', 'bus', 'motorcycle', 'bicycle', 'backpack', 'suitcase', 'handbag'],
  };
  db.prepare('INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
    'detection_rules',
    JSON.stringify(defaultSettings),
    new Date().toISOString()
  );
}

// Crypto helpers
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashToken(token: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(token).digest('hex');
}

function writeAudit(actor: string, action: string, target: string, details: string) {
  db.prepare('INSERT INTO audit_logs (timestamp, actor, action, target, details) VALUES (?, ?, ?, ?, ?)').run(
    new Date().toISOString(),
    actor,
    action,
    target,
    details
  );
}

interface AuthUser {
  username: string;
  displayName: string;
  role: 'admin' | 'operator' | 'analyst';
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

function getBearerUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare('SELECT username, display_name, role, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { username: string; display_name: string; role: 'admin' | 'operator' | 'analyst'; expires_at: number } | undefined;
  if (!row) return null;
  if (Date.now() > row.expires_at) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return { username: row.username, displayName: row.display_name, role: row.role };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = getBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Operator authentication required. Please sign in or claim workspace access.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required for this action.' });
    return;
  }
  next();
}

const app = express();
app.use(express.json({ limit: '4mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  const counts = {
    cameras: (db.prepare('SELECT COUNT(*) as c FROM cameras').get() as { c: number }).c,
    zones: (db.prepare('SELECT COUNT(*) as c FROM zones').get() as { c: number }).c,
    incidents: (db.prepare('SELECT COUNT(*) as c FROM incidents').get() as { c: number }).c,
    evidence: (db.prepare('SELECT COUNT(*) as c FROM evidence').get() as { c: number }).c,
  };
  res.json({
    ok: true,
    nodeVersion: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    database: 'SQLite (better-sqlite3 WAL)',
    counts,
  });
});

// Auth status & bootstrap
app.get('/api/auth/status', (req, res) => {
  const adminExists = Boolean(
    db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()
  );
  const envOverrideActive = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const user = getBearerUser(req);
  res.json({
    claimed: adminExists,
    envOverrideActive,
    authenticated: Boolean(user),
    user,
  });
});

app.post('/api/auth/claim', (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    res.status(409).json({ error: 'Workspace is governed by configured ADMIN_PASSCODE secret. Sign in directly.' });
    return;
  }
  const existingAdmin = db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get();
  if (existingAdmin) {
    res.status(409).json({ error: 'Workspace administrator has already been claimed. Please sign in.' });
    return;
  }

  const username = String(req.body?.username || 'admin').trim().toLowerCase().slice(0, 32);
  const displayName = String(req.body?.displayName || 'Lead Research Operator').trim().slice(0, 64);
  const password = String(req.body?.password || '');

  if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–32 alphanumeric characters.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (username, display_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(
    username,
    displayName,
    'admin',
    passwordHash,
    now
  );

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token_hash, username, display_name, role, expires_at) VALUES (?, ?, ?, ?, ?)').run(
    hashToken(token),
    username,
    displayName,
    'admin',
    expiresAt
  );

  writeAudit(username, 'WORKSPACE_CLAIMED', username, 'Initial administrator credentials registered with scrypt hash.');

  res.json({
    token,
    user: { username, displayName, role: 'admin' },
  });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && username === 'admin') {
    const a = Buffer.from(password);
    const b = Buffer.from(envPasscode);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
      db.prepare('INSERT INTO sessions (token_hash, username, display_name, role, expires_at) VALUES (?, ?, ?, ?, ?)').run(
        hashToken(token),
        'admin',
        'Environment Admin',
        'admin',
        expiresAt
      );
      writeAudit('admin', 'LOGIN_SUCCESS', 'session', 'Authenticated via environment passcode.');
      res.json({
        token,
        user: { username: 'admin', displayName: 'Environment Admin', role: 'admin' },
      });
      return;
    }
  }

  const row = db
    .prepare('SELECT username, display_name, role, password_hash FROM users WHERE username = ?')
    .get(username) as { username: string; display_name: string; role: 'admin' | 'operator' | 'analyst'; password_hash: string } | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    writeAudit(username || 'unknown', 'LOGIN_FAILED', 'session', 'Invalid credentials submitted.');
    res.status(401).json({ error: 'Invalid operator credentials.' });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token_hash, username, display_name, role, expires_at) VALUES (?, ?, ?, ?, ?)').run(
    hashToken(token),
    row.username,
    row.display_name,
    row.role,
    expiresAt
  );

  writeAudit(row.username, 'LOGIN_SUCCESS', 'session', `Authenticated as ${row.role}.`);
  res.json({
    token,
    user: { username: row.username, displayName: row.display_name, role: row.role },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization;
  const user = getBearerUser(req);
  if (header && header.startsWith('Bearer ')) {
    const tokenHash = hashToken(header.slice(7).trim());
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }
  if (user) {
    writeAudit(user.username, 'LOGOUT', 'session', 'Operator signed out.');
  }
  res.json({ ok: true });
});

app.get('/api/auth/users', requireAuth, requireAdmin, (_req, res) => {
  const users = db.prepare('SELECT id, username, display_name, role, created_at FROM users ORDER BY id ASC').all();
  res.json({ users });
});

app.post('/api/auth/users', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase().slice(0, 32);
  const displayName = String(req.body?.displayName || '').trim().slice(0, 64);
  const role = String(req.body?.role || 'operator');
  const password = String(req.body?.password || '');

  if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–32 alphanumeric characters.' });
    return;
  }
  if (!['admin', 'operator', 'analyst'].includes(role)) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  try {
    db.prepare('INSERT INTO users (username, display_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(
      username,
      displayName || username,
      role,
      hashPassword(password),
      new Date().toISOString()
    );
    writeAudit(req.authUser!.username, 'USER_CREATED', username, `Created ${role} account.`);
    res.status(201).json({ ok: true });
  } catch {
    res.status(409).json({ error: 'Username already exists.' });
  }
});

app.get('/api/audit-logs', requireAuth, (_req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
  res.json({ logs });
});

// Cameras
app.get('/api/cameras', (_req, res) => {
  const cameras = db.prepare('SELECT * FROM cameras ORDER BY id ASC').all();
  res.json({ cameras });
});

app.post('/api/cameras', requireAuth, (req: AuthedRequest, res) => {
  const id = String(req.body?.id || '').trim().toUpperCase().slice(0, 24);
  const name = String(req.body?.name || '').trim().slice(0, 80);
  const sourceType = String(req.body?.source_type || 'sample');
  const sourceUrl = String(req.body?.source_url || '').trim().slice(0, 300);
  const locationLabel = String(req.body?.location_label || 'Manual Schematic Sector').trim().slice(0, 120);
  const mapX = Math.max(4, Math.min(96, Number(req.body?.map_x ?? 50)));
  const mapY = Math.max(4, Math.min(96, Number(req.body?.map_y ?? 50)));
  const status = String(req.body?.status || 'standby').slice(0, 24);
  const notes = String(req.body?.notes || '').trim().slice(0, 300);

  if (!id || !name || !['webcam', 'video', 'sample', 'rtsp_proxy'].includes(sourceType)) {
    res.status(400).json({ error: 'Valid camera ID, name, and source type are required.' });
    return;
  }

  db.prepare(`
    INSERT INTO cameras (id, name, source_type, source_url, location_label, map_x, map_y, status, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      source_type = excluded.source_type,
      source_url = excluded.source_url,
      location_label = excluded.location_label,
      map_x = excluded.map_x,
      map_y = excluded.map_y,
      status = excluded.status,
      notes = excluded.notes,
      updated_at = excluded.updated_at
  `).run(id, name, sourceType, sourceUrl, locationLabel, mapX, mapY, status, notes, new Date().toISOString());

  writeAudit(req.authUser!.username, 'CAMERA_UPSERT', id, `Saved camera ${name} (${sourceType}).`);
  res.json({ ok: true });
});

app.delete('/api/cameras/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = String(req.params.id || '');
  db.prepare('DELETE FROM cameras WHERE id = ?').run(id);
  writeAudit(req.authUser!.username, 'CAMERA_DELETE', id, 'Removed camera configuration.');
  res.json({ ok: true });
});

// Zones & Perimeter Lines
app.get('/api/zones', (_req, res) => {
  const rows = db.prepare('SELECT * FROM zones ORDER BY created_at DESC').all() as Array<{
    id: string;
    camera_id: string;
    name: string;
    zone_type: string;
    points_json: string;
    direction_mode: string;
    severity: string;
    enabled: number;
    created_at: string;
  }>;
  const zones = rows.map((r) => ({
    ...r,
    points: JSON.parse(r.points_json),
    enabled: Boolean(r.enabled),
  }));
  res.json({ zones });
});

app.post('/api/zones', requireAuth, (req: AuthedRequest, res) => {
  const id = String(req.body?.id || `ZONE-${Date.now()}`).slice(0, 48);
  const cameraId = String(req.body?.camera_id || 'CAM-01').slice(0, 24);
  const name = String(req.body?.name || 'Unnamed Zone').trim().slice(0, 80);
  const zoneType = String(req.body?.zone_type || 'restricted_polygon');
  const points = Array.isArray(req.body?.points) ? req.body.points : [];
  const directionMode = String(req.body?.direction_mode || 'bidirectional');
  const severity = String(req.body?.severity || 'warning');
  const enabled = req.body?.enabled !== false ? 1 : 0;

  if (!['restricted_polygon', 'restricted_rect', 'perimeter_line'].includes(zoneType)) {
    res.status(400).json({ error: 'Invalid zone type.' });
    return;
  }
  if (!['informational', 'warning', 'critical'].includes(severity)) {
    res.status(400).json({ error: 'Invalid severity level.' });
    return;
  }
  if (points.length < 2) {
    res.status(400).json({ error: 'Zone requires at least 2 normalized points.' });
    return;
  }

  const sanitizedPoints = points.slice(0, 16).map((p: { x: unknown; y: unknown }) => ({
    x: Math.max(0, Math.min(1, Number(p.x) || 0)),
    y: Math.max(0, Math.min(1, Number(p.y) || 0)),
  }));

  db.prepare(`
    INSERT INTO zones (id, camera_id, name, zone_type, points_json, direction_mode, severity, enabled, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      camera_id = excluded.camera_id,
      name = excluded.name,
      zone_type = excluded.zone_type,
      points_json = excluded.points_json,
      direction_mode = excluded.direction_mode,
      severity = excluded.severity,
      enabled = excluded.enabled
  `).run(id, cameraId, name, zoneType, JSON.stringify(sanitizedPoints), directionMode, severity, enabled, new Date().toISOString());

  writeAudit(req.authUser!.username, 'ZONE_SAVED', id, `Configured ${zoneType} "${name}" on ${cameraId}.`);
  res.json({ ok: true, id });
});

app.delete('/api/zones/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = String(req.params.id || '');
  db.prepare('DELETE FROM zones WHERE id = ?').run(id);
  writeAudit(req.authUser!.username, 'ZONE_DELETED', id, 'Deleted virtual zone.');
  res.json({ ok: true });
});

// Incidents & Evidence
app.get('/api/incidents', (_req, res) => {
  const incidents = db.prepare('SELECT * FROM incidents ORDER BY timestamp DESC LIMIT 250').all();
  res.json({ incidents });
});

app.post('/api/incidents', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body || {};
  const id = String(body.id || `INC-${Date.now()}-${Math.floor(Math.random() * 1000)}`).slice(0, 64);
  const severity = ['informational', 'warning', 'critical'].includes(body.severity) ? body.severity : 'informational';

  db.prepare(`
    INSERT OR IGNORE INTO incidents (
      id, timestamp, camera_id, zone_id, zone_name, event_type, severity,
      object_class, track_id, confidence, explanation, fact_summary, rule_summary,
      experimental_flag, evidence_id, acknowledged
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    id,
    String(body.timestamp || new Date().toISOString()),
    String(body.camera_id || 'CAM-01').slice(0, 24),
    String(body.zone_id || '').slice(0, 48),
    String(body.zone_name || '').slice(0, 80),
    String(body.event_type || 'RULE_EVENT').slice(0, 64),
    severity,
    String(body.object_class || 'unknown').slice(0, 40),
    Number(body.track_id || 0),
    Number(body.confidence || 0),
    String(body.explanation || '').slice(0, 400),
    String(body.fact_summary || '').slice(0, 240),
    String(body.rule_summary || '').slice(0, 240),
    body.experimental_flag ? 1 : 0,
    String(body.evidence_id || '').slice(0, 64)
  );
  res.json({ ok: true, id });
});

app.patch('/api/incidents/:id/ack', requireAuth, (req: AuthedRequest, res) => {
  const id = String(req.params.id || '');
  db.prepare('UPDATE incidents SET acknowledged = 1 WHERE id = ?').run(id);
  writeAudit(req.authUser!.username, 'INCIDENT_ACK', id, 'Acknowledged incident alert.');
  res.json({ ok: true });
});

app.delete('/api/incidents', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM incidents').run();
  db.prepare('DELETE FROM evidence').run();
  writeAudit(req.authUser!.username, 'INCIDENTS_CLEARED', 'incidents', 'Cleared stored incident and evidence records.');
  res.json({ ok: true });
});

app.get('/api/evidence', (_req, res) => {
  const evidence = db.prepare('SELECT * FROM evidence ORDER BY timestamp DESC LIMIT 100').all();
  res.json({ evidence });
});

app.post('/api/evidence', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body || {};
  const id = String(body.id || `EVD-${Date.now()}`).slice(0, 64);
  const dataUrl = String(body.image_data_url || '');
  if (!dataUrl.startsWith('data:image/jpeg;base64,') && !dataUrl.startsWith('data:image/png;base64,')) {
    res.status(400).json({ error: 'Evidence snapshot must be a valid JPEG or PNG data URL.' });
    return;
  }
  if (dataUrl.length > 2_500_000) {
    res.status(413).json({ error: 'Evidence snapshot exceeds 2.5MB limit.' });
    return;
  }

  db.prepare(`
    INSERT OR IGNORE INTO evidence (id, incident_id, camera_id, timestamp, event_type, object_class, track_id, image_data_url, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(body.incident_id || '').slice(0, 64),
    String(body.camera_id || 'CAM-01').slice(0, 24),
    String(body.timestamp || new Date().toISOString()),
    String(body.event_type || 'MANUAL_SNAPSHOT').slice(0, 64),
    String(body.object_class || 'frame').slice(0, 40),
    Number(body.track_id || 0),
    dataUrl,
    JSON.stringify(body.metadata || {})
  );
  writeAudit(req.authUser!.username, 'EVIDENCE_CAPTURED', id, `Captured frame from ${body.camera_id || 'CAM-01'}.`);
  res.json({ ok: true, id });
});

app.delete('/api/evidence/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = String(req.params.id || '');
  db.prepare('DELETE FROM evidence WHERE id = ?').run(id);
  writeAudit(req.authUser!.username, 'EVIDENCE_DELETED', id, 'Deleted evidence frame.');
  res.json({ ok: true });
});

// Detection & Rule Settings
app.get('/api/settings', (_req, res) => {
  const row = db.prepare("SELECT value_json FROM settings WHERE key = 'detection_rules'").get() as { value_json: string } | undefined;
  res.json({ settings: row ? JSON.parse(row.value_json) : {} });
});

app.put('/api/settings', requireAuth, (req: AuthedRequest, res) => {
  const s = req.body?.settings || {};
  const clean = {
    confidenceThreshold: Math.max(0.15, Math.min(0.95, Number(s.confidenceThreshold ?? 0.45))),
    loiteringSeconds: Math.max(2, Math.min(120, Number(s.loiteringSeconds ?? 6))),
    abandonedSeconds: Math.max(3, Math.min(180, Number(s.abandonedSeconds ?? 8))),
    motionSensitivity: Math.max(5, Math.min(80, Number(s.motionSensitivity ?? 22))),
    maxLostFrames: Math.max(2, Math.min(60, Number(s.maxLostFrames ?? 12))),
    maxPersonDensity: Math.max(0, Math.min(50, Number(s.maxPersonDensity ?? 4))),
    maxVehicleCount: Math.max(0, Math.min(50, Number(s.maxVehicleCount ?? 3))),
    enableTamperMonitor: Boolean(s.enableTamperMonitor ?? true),
    autoCaptureEvidence: Boolean(s.autoCaptureEvidence ?? true),
    enabledClasses: Array.isArray(s.enabledClasses)
      ? s.enabledClasses.map((c: unknown) => String(c)).slice(0, 30)
      : ['person', 'car', 'truck', 'bus', 'motorcycle', 'bicycle', 'backpack', 'suitcase', 'handbag'],
  };
  db.prepare('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
    'detection_rules',
    JSON.stringify(clean),
    new Date().toISOString()
  );
  writeAudit(req.authUser!.username, 'SETTINGS_UPDATED', 'detection_rules', `Threshold=${clean.confidenceThreshold}, Loiter=${clean.loiteringSeconds}s`);
  res.json({ ok: true, settings: clean });
});

// Hardware / Edge Node Telemetry Bridge (ECE Jetson / Raspberry Pi / Radar / PIR nodes)
app.get('/api/edge-telemetry', (_req, res) => {
  const telemetry = db.prepare('SELECT * FROM edge_telemetry ORDER BY id DESC LIMIT 50').all();
  res.json({ telemetry });
});

app.post('/api/edge-telemetry', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const nodeId = String(b.node_id || 'EDGE-NPU-01').trim().toUpperCase().slice(0, 32);
  const sensorType = String(b.sensor_type || 'JETSON_ORIN_NANO').trim().slice(0, 48);
  const rangeM = b.range_m !== undefined && b.range_m !== null ? Number(b.range_m) : null;
  const bearingDeg = b.bearing_deg !== undefined && b.bearing_deg !== null ? Number(b.bearing_deg) : null;
  const cpuTempC = b.cpu_temp_c !== undefined && b.cpu_temp_c !== null ? Number(b.cpu_temp_c) : null;
  const powerW = b.power_w !== undefined && b.power_w !== null ? Number(b.power_w) : null;
  const notes = String(b.notes || '').trim().slice(0, 200);

  db.prepare(`
    INSERT INTO edge_telemetry (timestamp, node_id, sensor_type, range_m, bearing_deg, cpu_temp_c, power_w, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    new Date().toISOString(),
    nodeId,
    sensorType,
    Number.isFinite(rangeM) ? rangeM : null,
    Number.isFinite(bearingDeg) ? bearingDeg : null,
    Number.isFinite(cpuTempC) ? cpuTempC : null,
    Number.isFinite(powerW) ? powerW : null,
    notes
  );
  writeAudit(req.authUser!.username, 'EDGE_TELEMETRY_INGESTED', nodeId, `${sensorType} packet stored.`);
  res.status(201).json({ ok: true });
});

app.delete('/api/edge-telemetry', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM edge_telemetry').run();
  writeAudit(req.authUser!.username, 'EDGE_TELEMETRY_CLEARED', 'edge_telemetry', 'Cleared stored edge telemetry packets.');
  res.json({ ok: true });
});

function buildZipArchive(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf-8');
    const isEmpty = entry.data.length === 0;
    const method = isEmpty ? 0 : 8;
    const crc = zlib.crc32(entry.data) >>> 0;
    const compressed = isEmpty ? entry.data : zlib.deflateRawSync(entry.data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function collectDirEntries(
  baseDir: string,
  zipPrefix: string,
  entries: Array<{ name: string; data: Buffer }>
): void {
  if (!fs.existsSync(baseDir)) return;
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const full = path.join(baseDir, entry.name);
    const rel = `${zipPrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      collectDirEntries(full, rel, entries);
    } else if (entry.isFile()) {
      entries.push({ name: rel, data: fs.readFileSync(full) });
    }
  }
}

app.get('/api/export-github-pages-zip', (req, res) => {
  try {
    const rootDir = process.cwd();
    const distDir = path.join(rootDir, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    const distAssetsDir = path.join(distDir, 'assets');
    const assetsOnly = req.query.scope === 'assets';

    if (!fs.existsSync(distIndexPath) || !fs.existsSync(distAssetsDir)) {
      execSync('npm run build', { cwd: rootDir, stdio: 'pipe' });
    }

    const indexHtml = fs.readFileSync(distIndexPath);
    const entries: Array<{ name: string; data: Buffer }> = [
      { name: 'index.html', data: indexHtml },
      { name: '404.html', data: indexHtml },
      { name: '.nojekyll', data: Buffer.alloc(0) },
    ];

    if (fs.existsSync(distAssetsDir)) {
      for (const file of fs.readdirSync(distAssetsDir)) {
        const full = path.join(distAssetsDir, file);
        if (fs.statSync(full).isFile()) {
          entries.push({ name: `assets/${file}`, data: fs.readFileSync(full) });
        }
      }
    }

    if (!assetsOnly) {
      collectDirEntries(path.join(rootDir, 'src'), 'src', entries);
      collectDirEntries(path.join(rootDir, 'tests'), 'tests', entries);

      const rootFiles = [
        '.env.example',
        '.gitignore',
        'CONTRIBUTING.md',
        'LICENSE',
        'PROJECT_REPORT.md',
        'README.md',
        'index.template.html',
        'metadata.json',
        'package.json',
        'server.ts',
        'tsconfig.json',
        'vite.config.ts',
      ];
      for (const f of rootFiles) {
        const full = path.join(rootDir, f);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          entries.push({ name: f, data: fs.readFileSync(full) });
        }
      }
    }

    const filename = assetsOnly ? 'suraksha-assets-and-index.zip' : 'suraksha-github-pages-complete.zip';
    const zipBuffer = buildZipArchive(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build GitHub Pages bundle.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SURAKSHA AI 2.0 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
