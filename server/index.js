import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, seedDatabaseIfEmpty } from './db.js';
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
seedDatabaseIfEmpty();

const app = express();
app.use(express.json());

function parseHospitalRow(row) {
  if (!row) return null;
  return {
    ...row,
    specialties: JSON.parse(row.specialties || '[]'),
    active: Boolean(row.active),
  };
}

function getAllHospitalsMap() {
  const rows = db.prepare('SELECT * FROM hospitals').all();
  const map = new Map();
  for (const r of rows) {
    map.set(r.id, parseHospitalRow(r));
  }
  return map;
}

function hydrateCamp(row, hospitalsMap) {
  const partnerIds = JSON.parse(row.partner_hospital_ids || '[]');
  const regCountRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM registrations WHERE camp_id = ? AND attendance_status != 'cancelled'")
    .get(row.id);

  return {
    ...row,
    services: JSON.parse(row.services || '[]'),
    partner_hospital_ids: partnerIds,
    registration_open: Boolean(row.registration_open),
    published: Boolean(row.published),
    lead_hospital: hospitalsMap.get(row.lead_hospital_id) || null,
    partner_hospitals: partnerIds.map((id) => hospitalsMap.get(id)).filter(Boolean),
    registered_count: regCountRow ? regCountRow.cnt : 0,
  };
}

function getOptionalUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  return db
    .prepare('SELECT id, email, role, full_name, phone, village, blood_group, allergies, chronic_conditions, hospital_id FROM users WHERE id = ?')
    .get(payload.sub) || null;
}

const sseClients = new Set();
function broadcastRealtimeEvent(eventType, detail = {}) {
  const data = JSON.stringify({ eventType, detail, timestamp: new Date().toISOString() });
  for (const res of sseClients) {
    try {
      res.write(`event: update\ndata: ${data}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired session token' });

  const user = db
    .prepare('SELECT id, email, role, full_name, phone, village, blood_group, allergies, chronic_conditions, hospital_id FROM users WHERE id = ?')
    .get(payload.sub);
  if (!user) return res.status(401).json({ error: 'User account not found' });

  req.user = user;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: `Access denied. Requires ${role} privileges.` });
    }
    next();
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  if (process.env.VERCEL) {
    res.end();
    return;
  }
  sseClients.add(res);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.get('/api/config', (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  res.json({
    supabaseEnabled: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl,
    supabaseAnonKey,
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '',
  });
});

// ================= PUBLIC ENDPOINTS =================
app.get('/api/public/bootstrap', (_req, res) => {
  const settingsRows = db.prepare('SELECT key, value FROM site_settings').all();
  const settings = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const hospitals = db
    .prepare("SELECT * FROM hospitals WHERE active = 1 ORDER BY CASE WHEN tier = 'official_partner' THEN 0 ELSE 1 END, id ASC")
    .all()
    .map(parseHospitalRow);
  const villages = db.prepare('SELECT * FROM villages ORDER BY name ASC').all().map((v) => ({
    ...v,
    underserved: Boolean(v.underserved),
  }));
  const reports = db
    .prepare(
      `SELECT r.*, c.title AS camp_title, c.camp_date, c.rural_area, h.name AS hospital_name
       FROM camp_reports r
       JOIN camps c ON c.id = r.camp_id
       JOIN hospitals h ON h.id = r.hospital_id
       WHERE r.approved_for_public = 1
       ORDER BY c.camp_date DESC`
    )
    .all();

  res.json({ settings, hospitals, villages, reports });
});

app.get('/api/hospitals', (_req, res) => {
  const hospitals = db
    .prepare("SELECT * FROM hospitals WHERE active = 1 ORDER BY CASE WHEN tier = 'official_partner' THEN 0 ELSE 1 END, id ASC")
    .all();
  const camps = db.prepare('SELECT id, status, lead_hospital_id, partner_hospital_ids FROM camps WHERE published = 1').all();
  const doctors = db.prepare('SELECT * FROM doctors WHERE active = 1').all();

  const enriched = hospitals.map((h) => {
    const parsed = parseHospitalRow(h);
    let upcomingCount = 0;
    let completedCount = 0;
    for (const c of camps) {
      const pIds = JSON.parse(c.partner_hospital_ids || '[]');
      if (c.lead_hospital_id === h.id || pIds.includes(h.id)) {
        if (c.status === 'upcoming') upcomingCount += 1;
        else if (c.status === 'completed') completedCount += 1;
      }
    }
    return {
      ...parsed,
      upcoming_camps_count: upcomingCount,
      completed_camps_count: completedCount,
      doctors: doctors.filter((d) => d.hospital_id === h.id),
    };
  });

  res.json({ hospitals: enriched });
});

app.get('/api/villages', (_req, res) => {
  const villages = db.prepare('SELECT * FROM villages ORDER BY name ASC').all();
  const camps = db.prepare('SELECT id, status, rural_area, patients_treated FROM camps WHERE published = 1').all();
  const enriched = villages.map((v) => {
    const matched = camps.filter((c) => c.rural_area.toLowerCase() === v.name.toLowerCase());
    return {
      ...v,
      underserved: Boolean(v.underserved),
      upcoming_count: matched.filter((c) => c.status === 'upcoming').length,
      completed_count: matched.filter((c) => c.status === 'completed').length,
      total_treated: matched.reduce((acc, c) => acc + (c.patients_treated || 0), 0),
    };
  });
  res.json({ villages: enriched });
});

app.get('/api/camps', (req, res) => {
  const { status, area, hospitalId, specialty, dateFrom, dateTo, search } = req.query;
  const hospitalsMap = getAllHospitalsMap();
  const rows = db.prepare('SELECT * FROM camps WHERE published = 1 ORDER BY camp_date ASC, start_time ASC').all();
  let camps = rows.map((r) => hydrateCamp(r, hospitalsMap));

  if (status && ['upcoming', 'completed', 'cancelled'].includes(String(status))) {
    camps = camps.filter((c) => c.status === status);
  }
  if (area && area !== 'all') {
    camps = camps.filter((c) => c.rural_area.toLowerCase() === String(area).toLowerCase());
  }
  if (hospitalId && hospitalId !== 'all') {
    const hId = Number(hospitalId);
    camps = camps.filter((c) => c.lead_hospital_id === hId || c.partner_hospital_ids.includes(hId));
  }
  if (specialty && specialty !== 'all') {
    const sp = String(specialty).toLowerCase();
    camps = camps.filter((c) => c.services.some((s) => s.toLowerCase().includes(sp)));
  }
  if (dateFrom) {
    camps = camps.filter((c) => c.camp_date >= String(dateFrom));
  }
  if (dateTo) {
    camps = camps.filter((c) => c.camp_date <= String(dateTo));
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    camps = camps.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.rural_area.toLowerCase().includes(q) ||
        c.venue.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.services.some((s) => s.toLowerCase().includes(q)) ||
        c.partner_hospitals.some((h) => h.name.toLowerCase().includes(q))
    );
  }

  res.json({ camps });
});

app.get('/api/camps/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM camps WHERE id = ? AND published = 1').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Health camp not found' });
  res.json({ camp: hydrateCamp(row, getAllHospitalsMap()) });
});

app.post('/api/camps/:id/register', (req, res) => {
  const campId = Number(req.params.id);
  const camp = db.prepare('SELECT * FROM camps WHERE id = ?').get(campId);
  if (!camp) return res.status(404).json({ error: 'Health camp not found' });
  if (camp.status !== 'upcoming' || !camp.registration_open) {
    return res.status(400).json({ error: 'Registration is currently closed for this health camp.' });
  }

  const { patient_name, phone, age, gender, village, preferred_service, health_concern, blood_group, allergies, chronic_conditions } = req.body || {};
  if (!patient_name || !phone || !age || !gender || !village) {
    return res.status(400).json({ error: 'Full name, phone number, age, gender, and village are required.' });
  }

  const cleanPhone = String(phone).trim();
  if (cleanPhone.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  const regCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM registrations WHERE camp_id = ? AND attendance_status != 'cancelled'")
    .get(campId).cnt;

  if (regCount >= camp.capacity) {
    return res.status(400).json({ error: 'This camp has reached maximum capacity.' });
  }

  const duplicate = db
    .prepare("SELECT registration_code FROM registrations WHERE camp_id = ? AND phone = ? AND LOWER(patient_name) = LOWER(?) AND attendance_status != 'cancelled'")
    .get(campId, cleanPhone, String(patient_name).trim());

  if (duplicate) {
    return res.status(409).json({
      error: `Already registered for this camp with reference ID ${duplicate.registration_code}.`,
    });
  }

  const authUser = getOptionalUser(req);
  const matchedPatient =
    authUser?.role === 'patient'
      ? authUser
      : db.prepare("SELECT id, blood_group, allergies, chronic_conditions FROM users WHERE role = 'patient' AND phone = ?").get(cleanPhone);

  const code = `AC-${Math.floor(1000 + Math.random() * 9000)}`;
  const nowIso = new Date().toISOString();

  const finalBlood = String(blood_group || matchedPatient?.blood_group || '').trim();
  const finalAllergies = String(allergies || matchedPatient?.allergies || '').trim();
  const finalChronic = String(chronic_conditions || matchedPatient?.chronic_conditions || '').trim();

  if (matchedPatient) {
    db.prepare('UPDATE users SET blood_group = ?, allergies = ?, chronic_conditions = ? WHERE id = ?').run(
      finalBlood,
      finalAllergies,
      finalChronic,
      matchedPatient.id
    );
  }

  const info = db
    .prepare(
      `INSERT INTO registrations (
        camp_id, user_id, patient_name, phone, age, gender, village, preferred_service, health_concern,
        blood_group, allergies, chronic_conditions, registration_code, attendance_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`
    )
    .run(
      campId,
      matchedPatient ? matchedPatient.id : null,
      String(patient_name).trim(),
      cleanPhone,
      Number(age),
      String(gender).trim(),
      String(village).trim(),
      String(preferred_service || '').trim(),
      String(health_concern || '').trim(),
      finalBlood,
      finalAllergies,
      finalChronic,
      code,
      nowIso
    );

  const registration = db.prepare('SELECT * FROM registrations WHERE id = ?').get(Number(info.lastInsertRowid));
  broadcastRealtimeEvent('registration_created', { campId, registration_code: code });
  res.status(201).json({ registration });
});

app.get('/api/registrations/lookup', (req, res) => {
  const { code, phone } = req.query;
  if (!code && !phone) {
    return res.status(400).json({ error: 'Provide either a registration reference ID or phone number.' });
  }

  let rows = [];
  if (code) {
    rows = db
      .prepare(
        `SELECT r.registration_code, r.patient_name, r.village, r.preferred_service, r.attendance_status, r.created_at,
                c.title AS camp_title, c.camp_date, c.start_time, c.end_time, c.venue, c.rural_area
         FROM registrations r
         JOIN camps c ON c.id = r.camp_id
         WHERE UPPER(r.registration_code) = UPPER(?)`
      )
      .all(String(code).trim());
  } else {
    rows = db
      .prepare(
        `SELECT r.registration_code, r.patient_name, r.village, r.preferred_service, r.attendance_status, r.created_at,
                c.title AS camp_title, c.camp_date, c.start_time, c.end_time, c.venue, c.rural_area
         FROM registrations r
         JOIN camps c ON c.id = r.camp_id
         WHERE r.phone = ?
         ORDER BY r.id DESC`
      )
      .all(String(phone).trim());
  }

  res.json({ registrations: rows });
});

app.post('/api/enquiries', (req, res) => {
  const { name, phone, email, organisation, enquiry_type, message } = req.body || {};
  if (!name || !phone || !message) {
    return res.status(400).json({ error: 'Name, phone number, and message are required.' });
  }
  const info = db
    .prepare(
      `INSERT INTO enquiries (name, phone, email, organisation, enquiry_type, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'new', ?)`
    )
    .run(
      String(name).trim(),
      String(phone).trim(),
      String(email || '').trim(),
      String(organisation || '').trim(),
      String(enquiry_type || 'Camp Support').trim(),
      String(message).trim(),
      new Date().toISOString()
    );
  res.status(201).json({ enquiry: db.prepare('SELECT * FROM enquiries WHERE id = ?').get(Number(info.lastInsertRowid)) });
});

// ================= SEPARATE AUTHENTICATION =================
app.post('/api/auth/admin/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(String(email).trim());
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid admin email or password.' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({
      error: 'This is a Hospital Partner account. Please sign in via the separate Hospital Login page.',
    });
  }

  const token = signToken({ sub: user.id, role: user.role });
  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name, hospital: null },
  });
});

app.post('/api/auth/hospital/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Hospital email and password are required.' });

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(String(email).trim());
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid hospital login credentials.' });
  }
  if (user.role !== 'hospital') {
    return res.status(403).json({
      error: 'This is an Administrator account. Please sign in via the separate Admin Login page.',
    });
  }

  const hospitalRow = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(user.hospital_id);
  const token = signToken({ sub: user.id, role: user.role, hospital_id: user.hospital_id });
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      hospital: parseHospitalRow(hospitalRow),
    },
  });
});

app.post('/api/auth/patient/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(String(email).trim());
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid patient email or password.' });
  }
  if (user.role !== 'patient') {
    return res.status(403).json({
      error: `This account belongs to ${user.role}. Please sign in via the ${user.role === 'admin' ? 'Admin' : 'Hospital'} Login section.`,
    });
  }

  const token = signToken({ sub: user.id, role: user.role });
  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name, phone: user.phone, village: user.village, hospital: null },
  });
});

app.post('/api/auth/patient/register', (req, res) => {
  const { full_name, email, password, phone, village } = req.body || {};
  if (!full_name || !email || !password || !phone) {
    return res.status(400).json({ error: 'Full name, email, phone, and password are required.' });
  }
  try {
    const info = db
      .prepare('INSERT INTO users (email, password_hash, role, full_name, phone, village, hospital_id) VALUES (?, ?, ?, ?, ?, ?, NULL)')
      .run(String(email).trim(), hashPassword(String(password)), 'patient', String(full_name).trim(), String(phone).trim(), String(village || 'Kalaburagi').trim());
    const user = db.prepare('SELECT id, email, role, full_name, phone, village FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
    const token = signToken({ sub: user.id, role: user.role });
    res.status(201).json({ token, user: { ...user, hospital: null } });
  } catch (err) {
    res.status(409).json({ error: 'An account with this email already exists.' });
  }
});

// Verify Supabase JWT when Supabase project is configured
app.post('/api/auth/supabase-exchange', async (req, res) => {
  const { access_token, expected_role } = req.body || {};
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(400).json({ error: 'Supabase environment variables are not configured on the server.' });
  }
  if (!access_token) return res.status(400).json({ error: 'Missing Supabase access token.' });

  try {
    const supaRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${access_token}`,
        apikey: supabaseAnonKey,
      },
    });
    if (!supaRes.ok) {
      return res.status(401).json({ error: 'Invalid Supabase session token.' });
    }
    const supaUser = await supaRes.json();
    const email = supaUser.email;
    const metaRole = supaUser.user_metadata?.role || supaUser.app_metadata?.role || 'patient';

    let localUser = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    if (!localUser) {
      const assignedRole = ['admin', 'hospital', 'patient'].includes(metaRole) ? metaRole : 'patient';
      const info = db
        .prepare('INSERT INTO users (email, password_hash, role, full_name, phone, village, hospital_id) VALUES (?, ?, ?, ?, ?, ?, NULL)')
        .run(
          email,
          hashPassword(supaUser.id),
          assignedRole,
          supaUser.user_metadata?.full_name || email.split('@')[0],
          supaUser.user_metadata?.phone || '',
          supaUser.user_metadata?.village || 'Kalaburagi'
        );
      localUser = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
    }

    if (expected_role && localUser.role !== expected_role) {
      return res.status(403).json({
        error: `This Supabase account has role "${localUser.role}". Please use the ${localUser.role} login section.`,
      });
    }

    const hospital = localUser.hospital_id
      ? parseHospitalRow(db.prepare('SELECT * FROM hospitals WHERE id = ?').get(localUser.hospital_id))
      : null;
    const token = signToken({ sub: localUser.id, role: localUser.role, hospital_id: localUser.hospital_id });
    res.json({
      token,
      user: {
        id: localUser.id,
        email: localUser.email,
        role: localUser.role,
        full_name: localUser.full_name,
        phone: localUser.phone,
        village: localUser.village,
        hospital,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to verify Supabase user.' });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  let hospital = null;
  if (req.user.hospital_id) {
    hospital = parseHospitalRow(db.prepare('SELECT * FROM hospitals WHERE id = ?').get(req.user.hospital_id));
  }
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      full_name: req.user.full_name,
      phone: req.user.phone,
      village: req.user.village,
      blood_group: req.user.blood_group,
      allergies: req.user.allergies,
      chronic_conditions: req.user.chronic_conditions,
      hospital,
    },
  });
});

// ================= PATIENT PORTAL ROUTES =================
app.get('/api/patient/dashboard', authMiddleware, requireRole('patient'), (req, res) => {
  const registrations = db
    .prepare(
      `SELECT r.*, c.title AS camp_title, c.camp_date, c.start_time, c.end_time, c.venue, c.rural_area, c.status AS camp_status
       FROM registrations r
       JOIN camps c ON c.id = r.camp_id
       WHERE r.user_id = ? OR (r.phone != '' AND r.phone = ?) OR LOWER(r.patient_name) = LOWER(?)
       ORDER BY c.camp_date DESC, r.id DESC`
    )
    .all(req.user.id, req.user.phone || '', req.user.full_name);

  const hospitalsMap = getAllHospitalsMap();
  const upcomingCamps = db
    .prepare("SELECT * FROM camps WHERE status = 'upcoming' AND published = 1 ORDER BY camp_date ASC")
    .all()
    .map((r) => hydrateCamp(r, hospitalsMap));
  res.json({
    patient: req.user,
    registrations,
    upcoming_camps: upcomingCamps,
  });
});

app.put('/api/patient/profile', authMiddleware, requireRole('patient'), (req, res) => {
  const { full_name, phone, village, blood_group, allergies, chronic_conditions } = req.body || {};
  db.prepare(
    'UPDATE users SET full_name = ?, phone = ?, village = ?, blood_group = ?, allergies = ?, chronic_conditions = ? WHERE id = ?'
  ).run(
    full_name ?? req.user.full_name,
    phone ?? req.user.phone,
    village ?? req.user.village,
    blood_group ?? req.user.blood_group,
    allergies ?? req.user.allergies,
    chronic_conditions ?? req.user.chronic_conditions,
    req.user.id
  );
  const updated = db
    .prepare('SELECT id, email, role, full_name, phone, village, blood_group, allergies, chronic_conditions FROM users WHERE id = ?')
    .get(req.user.id);
  broadcastRealtimeEvent('patient_updated', { userId: req.user.id });
  res.json({ patient: updated });
});

// ================= SUPER ADMIN PORTAL ROUTES =================
app.get('/api/admin/overview', authMiddleware, requireRole('admin'), (_req, res) => {
  const hospitalsMap = getAllHospitalsMap();
  const camps = db.prepare('SELECT * FROM camps ORDER BY camp_date ASC').all().map((r) => hydrateCamp(r, hospitalsMap));
  const registrations = db
    .prepare(
      `SELECT r.*, c.title AS camp_title, c.camp_date, c.rural_area, c.start_time
       FROM registrations r
       JOIN camps c ON c.id = r.camp_id
       ORDER BY r.id DESC`
    )
    .all();
  const villages = db.prepare('SELECT * FROM villages ORDER BY name ASC').all().map((v) => ({
    ...v,
    underserved: Boolean(v.underserved),
  }));
  const doctors = db
    .prepare(
      `SELECT d.*, h.name AS hospital_name
       FROM doctors d
       JOIN hospitals h ON h.id = d.hospital_id
       ORDER BY h.id ASC, d.id ASC`
    )
    .all();
  const reports = db
    .prepare(
      `SELECT r.*, c.title AS camp_title, c.camp_date, c.rural_area, h.name AS hospital_name
       FROM camp_reports r
       JOIN camps c ON c.id = r.camp_id
       JOIN hospitals h ON h.id = r.hospital_id
       ORDER BY r.id DESC`
    )
    .all()
    .map((r) => ({ ...r, approved_for_public: Boolean(r.approved_for_public) }));
  const notifications = db.prepare('SELECT * FROM notifications ORDER BY id DESC').all();
  const enquiries = db.prepare('SELECT * FROM enquiries ORDER BY id DESC').all();
  const settingsRows = db.prepare('SELECT key, value FROM site_settings').all();
  const settings = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

  const totalTreated = camps
    .filter((c) => c.status === 'completed')
    .reduce((acc, c) => acc + (c.patients_treated || 0), 0);

  res.json({
    stats: {
      total_camps: camps.length,
      upcoming_camps: camps.filter((c) => c.status === 'upcoming').length,
      completed_camps: camps.filter((c) => c.status === 'completed').length,
      cancelled_camps: camps.filter((c) => c.status === 'cancelled').length,
      total_registrations: registrations.filter((r) => r.attendance_status !== 'cancelled').length,
      total_patients_treated: totalTreated,
      partner_hospitals: Array.from(hospitalsMap.values()).filter((h) => h.active).length,
      villages_covered: villages.length,
    },
    camps,
    registrations,
    hospitals: Array.from(hospitalsMap.values()),
    villages,
    doctors,
    reports,
    notifications,
    enquiries,
    settings,
  });
});

app.post('/api/admin/camps', authMiddleware, requireRole('admin'), (req, res) => {
  const {
    title,
    status = 'upcoming',
    camp_date,
    start_time,
    end_time,
    rural_area,
    venue,
    address_details,
    lead_hospital_id,
    partner_hospital_ids,
    services,
    capacity = 150,
    patients_treated = 0,
    medicines_distributed = 0,
    coordinator_name,
    coordinator_phone,
    description,
    hospital_notes = '',
    registration_open = true,
    repeat_count = 1,
    repeat_interval_days = 0,
  } = req.body || {};

  if (!title || !camp_date || !start_time || !end_time || !rural_area || !venue || !lead_hospital_id) {
    return res.status(400).json({ error: 'Title, date, times, rural area, venue, and lead hospital are required.' });
  }

  const villageRow = db.prepare('SELECT lat, lng FROM villages WHERE LOWER(name) = LOWER(?)').get(String(rural_area).trim());
  const lat = villageRow ? villageRow.lat : 17.3297;
  const lng = villageRow ? villageRow.lng : 76.8343;

  const leadId = Number(lead_hospital_id);
  const partnerSet = new Set(Array.isArray(partner_hospital_ids) ? partner_hospital_ids.map(Number) : []);
  partnerSet.add(leadId);

  const servicesList = Array.isArray(services)
    ? services
    : String(services || 'General Medicine, Free Medicines').split(',').map((s) => s.trim()).filter(Boolean);

  const count = Math.min(6, Math.max(1, Number(repeat_count) || 1));
  const interval = Math.max(0, Number(repeat_interval_days) || 0);
  const createdCamps = [];

  const insertStmt = db.prepare(
    `INSERT INTO camps (
      title, status, camp_date, start_time, end_time, rural_area, venue, address_details, lat, lng,
      lead_hospital_id, partner_hospital_ids, services, capacity, patients_treated, medicines_distributed,
      coordinator_name, coordinator_phone, description, hospital_notes, registration_open, published, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  );

  for (let i = 0; i < count; i++) {
    const [y, m, d] = String(camp_date).split('-').map(Number);
    const dt = new Date(y, m - 1, d + i * interval);
    const formattedDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

    const info = insertStmt.run(
      count > 1 ? `${String(title).trim()} (#${i + 1})` : String(title).trim(),
      ['upcoming', 'completed', 'cancelled'].includes(status) ? status : 'upcoming',
      formattedDate,
      String(start_time).trim(),
      String(end_time).trim(),
      String(rural_area).trim(),
      String(venue).trim(),
      String(address_details || venue).trim(),
      lat,
      lng,
      leadId,
      JSON.stringify(Array.from(partnerSet)),
      JSON.stringify(servicesList),
      Number(capacity) || 150,
      Number(patients_treated) || 0,
      Number(medicines_distributed) || 0,
      String(coordinator_name || 'Camp Coordinator').trim(),
      String(coordinator_phone || '+91 8472-245100').trim(),
      String(description || 'Rural health outreach camp serving Kalaburagi district villages.').trim(),
      String(hospital_notes || '').trim(),
      registration_open ? 1 : 0,
      new Date().toISOString()
    );
    createdCamps.push(hydrateCamp(db.prepare('SELECT * FROM camps WHERE id = ?').get(Number(info.lastInsertRowid)), getAllHospitalsMap()));
  }

  res.status(201).json({ camp: createdCamps[0], camps_created: createdCamps.length });
});

app.put('/api/admin/camps/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const campId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM camps WHERE id = ?').get(campId);
  if (!existing) return res.status(404).json({ error: 'Health camp not found' });

  const body = req.body || {};
  const leadId = body.lead_hospital_id ? Number(body.lead_hospital_id) : existing.lead_hospital_id;
  const partnerIds = Array.isArray(body.partner_hospital_ids)
    ? Array.from(new Set([...body.partner_hospital_ids.map(Number), leadId]))
    : JSON.parse(existing.partner_hospital_ids);
  const servicesList = Array.isArray(body.services)
    ? body.services
    : typeof body.services === 'string'
      ? body.services.split(',').map((s) => s.trim()).filter(Boolean)
      : JSON.parse(existing.services);

  db.prepare(
    `UPDATE camps SET
      title = ?, status = ?, camp_date = ?, start_time = ?, end_time = ?,
      rural_area = ?, venue = ?, address_details = ?,
      lead_hospital_id = ?, partner_hospital_ids = ?, services = ?,
      capacity = ?, patients_treated = ?, medicines_distributed = ?,
      coordinator_name = ?, coordinator_phone = ?, description = ?, hospital_notes = ?,
      registration_open = ?
     WHERE id = ?`
  ).run(
    body.title ?? existing.title,
    ['upcoming', 'completed', 'cancelled'].includes(body.status) ? body.status : existing.status,
    body.camp_date ?? existing.camp_date,
    body.start_time ?? existing.start_time,
    body.end_time ?? existing.end_time,
    body.rural_area ?? existing.rural_area,
    body.venue ?? existing.venue,
    body.address_details ?? existing.address_details,
    leadId,
    JSON.stringify(partnerIds),
    JSON.stringify(servicesList),
    body.capacity !== undefined ? Number(body.capacity) : existing.capacity,
    body.patients_treated !== undefined ? Number(body.patients_treated) : existing.patients_treated,
    body.medicines_distributed !== undefined ? Number(body.medicines_distributed) : existing.medicines_distributed,
    body.coordinator_name ?? existing.coordinator_name,
    body.coordinator_phone ?? existing.coordinator_phone,
    body.description ?? existing.description,
    body.hospital_notes ?? existing.hospital_notes,
    body.registration_open !== undefined ? (body.registration_open ? 1 : 0) : existing.registration_open,
    campId
  );

  res.json({ camp: hydrateCamp(db.prepare('SELECT * FROM camps WHERE id = ?').get(campId), getAllHospitalsMap()) });
});

app.delete('/api/admin/camps/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const info = db.prepare('DELETE FROM camps WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'Health camp not found' });
  res.json({ ok: true });
});

app.patch('/api/admin/registrations/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const { attendance_status } = req.body || {};
  if (!['confirmed', 'checked_in', 'absent', 'cancelled'].includes(attendance_status)) {
    return res.status(400).json({ error: 'Invalid attendance status' });
  }
  const info = db.prepare('UPDATE registrations SET attendance_status = ? WHERE id = ?').run(attendance_status, Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'Registration not found' });
  res.json({ registration: db.prepare('SELECT * FROM registrations WHERE id = ?').get(Number(req.params.id)) });
});

app.post('/api/admin/hospitals', authMiddleware, requireRole('admin'), (req, res) => {
  const { name, tier = 'partner', specialties, address, contact_phone, contact_email, description, login_email, login_password } = req.body || {};
  if (!name || !address || !contact_phone || !contact_email) {
    return res.status(400).json({ error: 'Hospital name, address, phone, and email are required.' });
  }
  const slug = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
  const badge = tier === 'official_partner' ? 'Official Partner' : 'Partner Hospital';
  const specList = Array.isArray(specialties)
    ? specialties
    : String(specialties || 'General Medicine').split(',').map((s) => s.trim()).filter(Boolean);

  try {
    const info = db
      .prepare(
        `INSERT INTO hospitals (slug, name, tier, badge_label, specialties, address, contact_phone, contact_email, description, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        slug,
        String(name).trim(),
        tier === 'official_partner' ? 'official_partner' : 'partner',
        badge,
        JSON.stringify(specList),
        String(address).trim(),
        String(contact_phone).trim(),
        String(contact_email).trim(),
        String(description || 'Collaborating partner hospital for Kalaburagi rural health camps.').trim()
      );
    const hospitalId = Number(info.lastInsertRowid);
    if (login_email && login_password) {
      db.prepare(`INSERT INTO users (email, password_hash, role, full_name, hospital_id) VALUES (?, ?, 'hospital', ?, ?)`)
        .run(String(login_email).trim(), hashPassword(String(login_password)), `${name} Coordinator`, hospitalId);
    }
    res.status(201).json({ hospital: parseHospitalRow(db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hospitalId)) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/admin/hospitals/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const hId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hId);
  if (!existing) return res.status(404).json({ error: 'Hospital not found' });
  const { active, tier } = req.body || {};
  const nextActive = active !== undefined ? (active ? 1 : 0) : existing.active;
  const nextTier = tier === 'official_partner' || tier === 'partner' ? tier : existing.tier;
  const nextBadge = nextTier === 'official_partner' ? 'Official Partner' : 'Partner Hospital';
  db.prepare('UPDATE hospitals SET active = ?, tier = ?, badge_label = ? WHERE id = ?').run(nextActive, nextTier, nextBadge, hId);
  res.json({ hospital: parseHospitalRow(db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hId)) });
});

app.post('/api/admin/villages', authMiddleware, requireRole('admin'), (req, res) => {
  const { name, taluk = 'Kalaburagi', cluster_type = 'Rural Village', population_estimate = 5000, lat = 17.33, lng = 76.83, underserved = false, notes = '' } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Village name is required' });
  try {
    const info = db
      .prepare('INSERT INTO villages (name, taluk, cluster_type, population_estimate, lat, lng, underserved, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(String(name).trim(), taluk, cluster_type, Number(population_estimate) || 5000, Number(lat) || 17.33, Number(lng) || 76.83, underserved ? 1 : 0, notes);
    res.status(201).json({ village: db.prepare('SELECT * FROM villages WHERE id = ?').get(Number(info.lastInsertRowid)) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/admin/villages/:id', authMiddleware, requireRole('admin'), (req, res) => {
  db.prepare('DELETE FROM villages WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/admin/doctors', authMiddleware, requireRole('admin'), (req, res) => {
  const { hospital_id, full_name, specialty, qualification, phone = '' } = req.body || {};
  if (!hospital_id || !full_name || !specialty) return res.status(400).json({ error: 'Hospital, doctor name, and specialty are required' });
  const info = db
    .prepare('INSERT INTO doctors (hospital_id, full_name, specialty, qualification, phone, active) VALUES (?, ?, ?, ?, ?, 1)')
    .run(Number(hospital_id), full_name, specialty, qualification || 'MBBS', phone);
  res.status(201).json({ doctor: db.prepare('SELECT * FROM doctors WHERE id = ?').get(Number(info.lastInsertRowid)) });
});

app.delete('/api/admin/doctors/:id', authMiddleware, requireRole('admin'), (req, res) => {
  db.prepare('DELETE FROM doctors WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.patch('/api/admin/reports/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const { approved_for_public } = req.body || {};
  db.prepare('UPDATE camp_reports SET approved_for_public = ? WHERE id = ?').run(approved_for_public ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/admin/notifications', authMiddleware, requireRole('admin'), (req, res) => {
  const { title, message, target_audience = 'all', channel = 'portal' } = req.body || {};
  if (!title || !message) return res.status(400).json({ error: 'Title and message are required' });
  const info = db
    .prepare('INSERT INTO notifications (title, message, target_audience, channel, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(title, message, target_audience, channel, req.user.full_name, new Date().toISOString());
  res.status(201).json({ notification: db.prepare('SELECT * FROM notifications WHERE id = ?').get(Number(info.lastInsertRowid)) });
});

app.patch('/api/admin/enquiries/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'reviewed'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  res.json({ ok: true });
});

app.put('/api/admin/settings', authMiddleware, requireRole('admin'), (req, res) => {
  const entries = Object.entries(req.body || {});
  const stmt = db.prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of entries) {
    stmt.run(String(k), String(v));
  }
  res.json({ ok: true });
});

// ================= STRICTLY ISOLATED HOSPITAL PORTAL ROUTES =================
app.get('/api/hospital/dashboard', authMiddleware, requireRole('hospital'), (req, res) => {
  const hospitalId = req.user.hospital_id;
  const hospitalsMap = getAllHospitalsMap();
  const hospital = hospitalsMap.get(hospitalId);
  if (!hospital) return res.status(404).json({ error: 'Hospital profile not found' });

  // Strict isolation: ONLY camps assigned to this hospital
  const allRows = db.prepare('SELECT * FROM camps ORDER BY camp_date ASC, start_time ASC').all();
  const assignedCamps = allRows
    .map((r) => hydrateCamp(r, hospitalsMap))
    .filter((c) => c.lead_hospital_id === hospitalId || c.partner_hospital_ids.includes(hospitalId));

  const assignedCampIds = assignedCamps.map((c) => c.id);
  let registrations = [];
  if (assignedCampIds.length > 0) {
    const placeholders = assignedCampIds.map(() => '?').join(',');
    registrations = db
      .prepare(
        `SELECT r.*, c.title AS camp_title, c.camp_date, c.rural_area, c.start_time
         FROM registrations r
         JOIN camps c ON c.id = r.camp_id
         WHERE r.camp_id IN (${placeholders})
         ORDER BY r.id DESC`
      )
      .all(...assignedCampIds);
  }

  const doctors = db.prepare('SELECT * FROM doctors WHERE hospital_id = ? ORDER BY id ASC').all(hospitalId);
  const reports = db
    .prepare(
      `SELECT r.*, c.title AS camp_title, c.camp_date, c.rural_area
       FROM camp_reports r
       JOIN camps c ON c.id = r.camp_id
       WHERE r.hospital_id = ?
       ORDER BY r.id DESC`
    )
    .all(hospitalId)
    .map((r) => ({ ...r, approved_for_public: Boolean(r.approved_for_public) }));
  const notifications = db
    .prepare("SELECT * FROM notifications WHERE target_audience IN ('all', 'hospitals') ORDER BY id DESC")
    .all();

  const villages = db.prepare('SELECT name FROM villages ORDER BY name ASC').all().map((v) => v.name);

  res.json({
    hospital,
    assigned_camps: assignedCamps,
    registrations,
    doctors,
    reports,
    notifications,
    villages,
  });
});

app.put('/api/hospital/profile', authMiddleware, requireRole('hospital'), (req, res) => {
  const hospitalId = req.user.hospital_id;
  const { address, contact_phone, contact_email, description } = req.body || {};
  const existing = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hospitalId);
  if (!existing) return res.status(404).json({ error: 'Hospital not found' });

  db.prepare('UPDATE hospitals SET address = ?, contact_phone = ?, contact_email = ?, description = ? WHERE id = ?').run(
    address ?? existing.address,
    contact_phone ?? existing.contact_phone,
    contact_email ?? existing.contact_email,
    description ?? existing.description,
    hospitalId
  );
  res.json({ hospital: parseHospitalRow(db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hospitalId)) });
});

app.post('/api/hospital/doctors', authMiddleware, requireRole('hospital'), (req, res) => {
  const hospitalId = req.user.hospital_id;
  const { full_name, specialty, qualification, phone = '' } = req.body || {};
  if (!full_name || !specialty) return res.status(400).json({ error: 'Doctor name and specialty are required' });
  const info = db
    .prepare('INSERT INTO doctors (hospital_id, full_name, specialty, qualification, phone, active) VALUES (?, ?, ?, ?, ?, 1)')
    .run(hospitalId, full_name, specialty, qualification || 'MBBS', phone);
  res.status(201).json({ doctor: db.prepare('SELECT * FROM doctors WHERE id = ?').get(Number(info.lastInsertRowid)) });
});

app.delete('/api/hospital/doctors/:id', authMiddleware, requireRole('hospital'), (req, res) => {
  const info = db.prepare('DELETE FROM doctors WHERE id = ? AND hospital_id = ?').run(Number(req.params.id), req.user.hospital_id);
  if (info.changes === 0) return res.status(404).json({ error: 'Doctor not found for your hospital' });
  res.json({ ok: true });
});

app.patch('/api/hospital/camps/:id/notes', authMiddleware, requireRole('hospital'), (req, res) => {
  const campId = Number(req.params.id);
  const hospitalId = req.user.hospital_id;
  const camp = db.prepare('SELECT * FROM camps WHERE id = ?').get(campId);
  if (!camp) return res.status(404).json({ error: 'Camp not found' });

  const partnerIds = JSON.parse(camp.partner_hospital_ids || '[]');
  if (camp.lead_hospital_id !== hospitalId && !partnerIds.includes(hospitalId)) {
    return res.status(403).json({ error: 'Access denied: your hospital is not assigned to this camp.' });
  }

  db.prepare('UPDATE camps SET hospital_notes = ? WHERE id = ?').run(String(req.body?.hospital_notes ?? ''), campId);
  res.json({ camp: hydrateCamp(db.prepare('SELECT * FROM camps WHERE id = ?').get(campId), getAllHospitalsMap()) });
});

app.patch('/api/hospital/registrations/:id/checkin', authMiddleware, requireRole('hospital'), (req, res) => {
  const regId = Number(req.params.id);
  const hospitalId = req.user.hospital_id;
  const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId);
  if (!reg) return res.status(404).json({ error: 'Registration not found' });

  const camp = db.prepare('SELECT * FROM camps WHERE id = ?').get(reg.camp_id);
  const partnerIds = JSON.parse(camp.partner_hospital_ids || '[]');
  if (camp.lead_hospital_id !== hospitalId && !partnerIds.includes(hospitalId)) {
    return res.status(403).json({ error: 'Access denied: this registration belongs to another hospital camp.' });
  }

  const { attendance_status } = req.body || {};
  if (!['confirmed', 'checked_in', 'absent', 'cancelled'].includes(attendance_status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  db.prepare('UPDATE registrations SET attendance_status = ? WHERE id = ?').run(attendance_status, regId);
  res.json({ registration: db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId) });
});

app.post('/api/hospital/registrations/checkin-code', authMiddleware, requireRole('hospital'), (req, res) => {
  const { registration_code } = req.body || {};
  if (!registration_code) return res.status(400).json({ error: 'Reference ID is required' });
  const reg = db.prepare('SELECT * FROM registrations WHERE UPPER(registration_code) = UPPER(?)').get(String(registration_code).trim());
  if (!reg) return res.status(404).json({ error: 'Registration code not found' });

  const camp = db.prepare('SELECT * FROM camps WHERE id = ?').get(reg.camp_id);
  const partnerIds = JSON.parse(camp.partner_hospital_ids || '[]');
  if (camp.lead_hospital_id !== req.user.hospital_id && !partnerIds.includes(req.user.hospital_id)) {
    return res.status(403).json({ error: 'This QR registration belongs to another hospital camp.' });
  }

  db.prepare("UPDATE registrations SET attendance_status = 'checked_in' WHERE id = ?").run(reg.id);
  broadcastRealtimeEvent('registration_updated', { registration_code: reg.registration_code });
  res.json({ registration: db.prepare('SELECT * FROM registrations WHERE id = ?').get(reg.id) });
});

// Doctor QR Scan: fetch current registration + ALL previous camp history & medical notes
app.get('/api/hospital/scan/:code', authMiddleware, requireRole('hospital'), (req, res) => {
  let rawCode = String(req.params.code || '').trim();
  if (rawCode.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawCode);
      rawCode = parsed.code || parsed.registration_code || rawCode;
    } catch {
      // Keep raw string
    }
  }

  const reg = db
    .prepare(
      `SELECT r.*, c.title AS camp_title, c.camp_date, c.start_time, c.end_time, c.venue, c.rural_area, c.lead_hospital_id, c.partner_hospital_ids
       FROM registrations r
       JOIN camps c ON c.id = r.camp_id
       WHERE UPPER(r.registration_code) = UPPER(?)`
    )
    .get(rawCode);

  if (!reg) return res.status(404).json({ error: `No registration found for code "${rawCode}".` });

  const partnerIds = JSON.parse(reg.partner_hospital_ids || '[]');
  if (reg.lead_hospital_id !== req.user.hospital_id && !partnerIds.includes(req.user.hospital_id)) {
    return res.status(403).json({ error: 'This QR pass belongs to a camp not assigned to your hospital.' });
  }

  const patientAccount = reg.user_id
    ? db.prepare('SELECT id, full_name, email, phone, village, blood_group, allergies, chronic_conditions FROM users WHERE id = ?').get(reg.user_id)
    : db.prepare("SELECT id, full_name, email, phone, village, blood_group, allergies, chronic_conditions FROM users WHERE role = 'patient' AND phone = ?").get(reg.phone);

  const previousVisits = db
    .prepare(
      `SELECT r.id, r.registration_code, r.camp_id, r.preferred_service, r.health_concern, r.vitals, r.doctor_notes,
              r.attendance_status, r.created_at, c.title AS camp_title, c.camp_date, c.rural_area, c.venue, h.name AS lead_hospital_name
       FROM registrations r
       JOIN camps c ON c.id = r.camp_id
       JOIN hospitals h ON h.id = c.lead_hospital_id
       WHERE r.id != ? AND ((r.user_id IS NOT NULL AND r.user_id = ?) OR (r.phone = ? AND LOWER(r.patient_name) = LOWER(?)))
       ORDER BY c.camp_date DESC, r.id DESC`
    )
    .all(reg.id, patientAccount?.id || -1, reg.phone, reg.patient_name);

  res.json({
    current_registration: reg,
    patient_profile: patientAccount || {
      full_name: reg.patient_name,
      phone: reg.phone,
      village: reg.village,
      blood_group: reg.blood_group,
      allergies: reg.allergies,
      chronic_conditions: reg.chronic_conditions,
    },
    previous_visits: previousVisits,
  });
});

// Doctor Consultation Update during scan/check-in
app.patch('/api/hospital/registrations/:id/consultation', authMiddleware, requireRole('hospital'), (req, res) => {
  const regId = Number(req.params.id);
  const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId);
  if (!reg) return res.status(404).json({ error: 'Registration not found' });

  const camp = db.prepare('SELECT * FROM camps WHERE id = ?').get(reg.camp_id);
  const partnerIds = JSON.parse(camp.partner_hospital_ids || '[]');
  if (camp.lead_hospital_id !== req.user.hospital_id && !partnerIds.includes(req.user.hospital_id)) {
    return res.status(403).json({ error: 'Not authorized for this camp.' });
  }

  const { vitals, doctor_notes, blood_group, allergies, chronic_conditions, attendance_status = 'checked_in' } = req.body || {};
  db.prepare(
    `UPDATE registrations SET vitals = ?, doctor_notes = ?, blood_group = ?, allergies = ?, chronic_conditions = ?, attendance_status = ? WHERE id = ?`
  ).run(
    vitals ?? reg.vitals,
    doctor_notes ?? reg.doctor_notes,
    blood_group ?? reg.blood_group,
    allergies ?? reg.allergies,
    chronic_conditions ?? reg.chronic_conditions,
    attendance_status,
    regId
  );

  if (reg.user_id) {
    db.prepare('UPDATE users SET blood_group = ?, allergies = ?, chronic_conditions = ? WHERE id = ?').run(
      blood_group ?? reg.blood_group,
      allergies ?? reg.allergies,
      chronic_conditions ?? reg.chronic_conditions,
      reg.user_id
    );
  }

  broadcastRealtimeEvent('consultation_updated', { registration_id: regId });
  res.json({ registration: db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId) });
});

// Hospital: Add New Camp & Update Assigned Camp Details
app.post('/api/hospital/camps', authMiddleware, requireRole('hospital'), (req, res) => {
  const hospitalId = req.user.hospital_id;
  const {
    title,
    status = 'upcoming',
    camp_date,
    start_time = '09:00 AM',
    end_time = '02:00 PM',
    rural_area,
    venue,
    address_details,
    services,
    capacity = 150,
    coordinator_name,
    coordinator_phone,
    description,
    hospital_notes = '',
  } = req.body || {};

  if (!title || !camp_date || !rural_area || !venue) {
    return res.status(400).json({ error: 'Title, date, rural area, and venue are required.' });
  }

  const villageRow = db.prepare('SELECT lat, lng FROM villages WHERE LOWER(name) = LOWER(?)').get(String(rural_area).trim());
  const lat = villageRow ? villageRow.lat : 17.3297;
  const lng = villageRow ? villageRow.lng : 76.8343;
  const servicesList = Array.isArray(services)
    ? services
    : String(services || 'General Medicine, Free Medicines').split(',').map((s) => s.trim()).filter(Boolean);

  const info = db
    .prepare(
      `INSERT INTO camps (
        title, status, camp_date, start_time, end_time, rural_area, venue, address_details, lat, lng,
        lead_hospital_id, partner_hospital_ids, services, capacity, patients_treated, medicines_distributed,
        coordinator_name, coordinator_phone, description, hospital_notes, registration_open, published, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, 1, 1, ?)`
    )
    .run(
      String(title).trim(),
      ['upcoming', 'completed', 'cancelled'].includes(status) ? status : 'upcoming',
      String(camp_date).trim(),
      String(start_time).trim(),
      String(end_time).trim(),
      String(rural_area).trim(),
      String(venue).trim(),
      String(address_details || venue).trim(),
      lat,
      lng,
      hospitalId,
      JSON.stringify([hospitalId]),
      JSON.stringify(servicesList),
      Number(capacity) || 150,
      String(coordinator_name || req.user.full_name).trim(),
      String(coordinator_phone || req.user.phone || '097806 31111').trim(),
      String(description || 'Hospital-led rural health outreach camp in Kalaburagi district.').trim(),
      String(hospital_notes || '').trim(),
      new Date().toISOString()
    );

  const created = hydrateCamp(db.prepare('SELECT * FROM camps WHERE id = ?').get(Number(info.lastInsertRowid)), getAllHospitalsMap());
  broadcastRealtimeEvent('camp_created', { campId: created.id });
  res.status(201).json({ camp: created });
});

app.put('/api/hospital/camps/:id', authMiddleware, requireRole('hospital'), (req, res) => {
  const campId = Number(req.params.id);
  const hospitalId = req.user.hospital_id;
  const existing = db.prepare('SELECT * FROM camps WHERE id = ?').get(campId);
  if (!existing) return res.status(404).json({ error: 'Camp not found' });

  const partnerIds = JSON.parse(existing.partner_hospital_ids || '[]');
  if (existing.lead_hospital_id !== hospitalId && !partnerIds.includes(hospitalId)) {
    return res.status(403).json({ error: 'Not authorized to update this camp.' });
  }

  const body = req.body || {};
  const servicesList = Array.isArray(body.services)
    ? body.services
    : typeof body.services === 'string'
      ? body.services.split(',').map((s) => s.trim()).filter(Boolean)
      : JSON.parse(existing.services);

  db.prepare(
    `UPDATE camps SET
      title = ?, status = ?, camp_date = ?, start_time = ?, end_time = ?, rural_area = ?,
      venue = ?, address_details = ?, services = ?, capacity = ?, patients_treated = ?,
      medicines_distributed = ?, coordinator_name = ?, coordinator_phone = ?, description = ?,
      hospital_notes = ?, registration_open = ?
     WHERE id = ?`
  ).run(
    body.title ?? existing.title,
    ['upcoming', 'completed', 'cancelled'].includes(body.status) ? body.status : existing.status,
    body.camp_date ?? existing.camp_date,
    body.start_time ?? existing.start_time,
    body.end_time ?? existing.end_time,
    body.rural_area ?? existing.rural_area,
    body.venue ?? existing.venue,
    body.address_details ?? existing.address_details,
    JSON.stringify(servicesList),
    body.capacity !== undefined ? Number(body.capacity) : existing.capacity,
    body.patients_treated !== undefined ? Number(body.patients_treated) : existing.patients_treated,
    body.medicines_distributed !== undefined ? Number(body.medicines_distributed) : existing.medicines_distributed,
    body.coordinator_name ?? existing.coordinator_name,
    body.coordinator_phone ?? existing.coordinator_phone,
    body.description ?? existing.description,
    body.hospital_notes ?? existing.hospital_notes,
    body.registration_open !== undefined ? (body.registration_open ? 1 : 0) : existing.registration_open,
    campId
  );

  const updated = hydrateCamp(db.prepare('SELECT * FROM camps WHERE id = ?').get(campId), getAllHospitalsMap());
  broadcastRealtimeEvent('camp_updated', { campId });
  res.json({ camp: updated });
});

app.post('/api/hospital/reports', authMiddleware, requireRole('hospital'), (req, res) => {
  const hospitalId = req.user.hospital_id;
  const { camp_id, people_registered, people_attended, screenings_done, referrals_count, medicines_distributed, summary } = req.body || {};
  if (!camp_id || !summary) return res.status(400).json({ error: 'Camp and summary are required' });

  const camp = db.prepare('SELECT * FROM camps WHERE id = ?').get(Number(camp_id));
  if (!camp) return res.status(404).json({ error: 'Camp not found' });
  const partnerIds = JSON.parse(camp.partner_hospital_ids || '[]');
  if (camp.lead_hospital_id !== hospitalId && !partnerIds.includes(hospitalId)) {
    return res.status(403).json({ error: 'Not authorized to submit a report for this camp.' });
  }

  const info = db
    .prepare(
      `INSERT INTO camp_reports (camp_id, hospital_id, people_registered, people_attended, screenings_done, referrals_count, medicines_distributed, summary, approved_for_public, submitted_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .run(
      Number(camp_id),
      hospitalId,
      Number(people_registered) || 0,
      Number(people_attended) || 0,
      Number(screenings_done) || 0,
      Number(referrals_count) || 0,
      Number(medicines_distributed) || 0,
      String(summary).trim(),
      req.user.full_name,
      new Date().toISOString()
    );

  res.status(201).json({ report: db.prepare('SELECT * FROM camp_reports WHERE id = ?').get(Number(info.lastInsertRowid)) });
});

// Serve built React app
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 3000;
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`ArogyaConnect Kalaburagi Health Camp Platform running on http://localhost:${PORT}`);
  });
}

export default app;
