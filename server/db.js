import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'arogyaconnect-data')
  : path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'health_camp.db');

function openDatabase() {
  const instance = new DatabaseSync(dbPath);
  instance.exec('PRAGMA foreign_keys = ON;');
  return instance;
}

export let db = openDatabase();

function ensureSchema() {
  const hasVillages = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='villages'")
    .get();
  const hasHospitals = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hospitals'")
    .get();
  const usersSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")
    .get();

  // Upgrade schema cleanly when new roles/tables are added
  if ((hasHospitals && !hasVillages) || (usersSql && !usersSql.sql.includes("'patient'"))) {
    db.close();
    fs.unlinkSync(dbPath);
    db = openDatabase();
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'partner',
      badge_label TEXT NOT NULL DEFAULT 'Partner Hospital',
      specialties TEXT NOT NULL DEFAULT '[]',
      address TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      website TEXT NOT NULL DEFAULT '',
      hours TEXT NOT NULL DEFAULT 'Open 24 hours',
      plus_code TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 4.5,
      review_count INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      lat REAL NOT NULL DEFAULT 17.3297,
      lng REAL NOT NULL DEFAULT 76.8343,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'hospital', 'patient')),
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL DEFAULT '',
      blood_group TEXT NOT NULL DEFAULT '',
      allergies TEXT NOT NULL DEFAULT '',
      chronic_conditions TEXT NOT NULL DEFAULT '',
      hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS villages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      taluk TEXT NOT NULL DEFAULT 'Kalaburagi',
      cluster_type TEXT NOT NULL DEFAULT 'Rural Village',
      population_estimate INTEGER NOT NULL DEFAULT 5000,
      lat REAL NOT NULL DEFAULT 17.33,
      lng REAL NOT NULL DEFAULT 76.83,
      underserved INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      qualification TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS camps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('upcoming', 'completed', 'cancelled')),
      camp_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      rural_area TEXT NOT NULL,
      venue TEXT NOT NULL,
      address_details TEXT NOT NULL,
      lat REAL NOT NULL DEFAULT 17.3297,
      lng REAL NOT NULL DEFAULT 76.8343,
      lead_hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
      partner_hospital_ids TEXT NOT NULL DEFAULT '[]',
      services TEXT NOT NULL DEFAULT '[]',
      capacity INTEGER NOT NULL DEFAULT 150,
      patients_treated INTEGER NOT NULL DEFAULT 0,
      medicines_distributed INTEGER NOT NULL DEFAULT 0,
      coordinator_name TEXT NOT NULL,
      coordinator_phone TEXT NOT NULL,
      description TEXT NOT NULL,
      hospital_notes TEXT NOT NULL DEFAULT '',
      registration_open INTEGER NOT NULL DEFAULT 1,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camp_id INTEGER NOT NULL REFERENCES camps(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      patient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      village TEXT NOT NULL,
      preferred_service TEXT NOT NULL DEFAULT '',
      health_concern TEXT NOT NULL DEFAULT '',
      blood_group TEXT NOT NULL DEFAULT '',
      allergies TEXT NOT NULL DEFAULT '',
      chronic_conditions TEXT NOT NULL DEFAULT '',
      vitals TEXT NOT NULL DEFAULT '',
      doctor_notes TEXT NOT NULL DEFAULT '',
      registration_code TEXT UNIQUE NOT NULL,
      attendance_status TEXT NOT NULL DEFAULT 'confirmed' CHECK(attendance_status IN ('confirmed', 'checked_in', 'absent', 'cancelled')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS camp_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camp_id INTEGER NOT NULL REFERENCES camps(id) ON DELETE CASCADE,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      people_registered INTEGER NOT NULL DEFAULT 0,
      people_attended INTEGER NOT NULL DEFAULT 0,
      screenings_done INTEGER NOT NULL DEFAULT 0,
      referrals_count INTEGER NOT NULL DEFAULT 0,
      medicines_distributed INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      approved_for_public INTEGER NOT NULL DEFAULT 1,
      submitted_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      target_audience TEXT NOT NULL DEFAULT 'all',
      channel TEXT NOT NULL DEFAULT 'portal',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      organisation TEXT NOT NULL DEFAULT '',
      enquiry_type TEXT NOT NULL DEFAULT 'Camp Support',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewed')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const hospitalCols = db.prepare('PRAGMA table_info(hospitals)').all().map((c) => c.name);
  if (!hospitalCols.includes('website')) {
    db.exec("ALTER TABLE hospitals ADD COLUMN website TEXT NOT NULL DEFAULT ''");
  }
  if (!hospitalCols.includes('hours')) {
    db.exec("ALTER TABLE hospitals ADD COLUMN hours TEXT NOT NULL DEFAULT 'Open 24 hours'");
  }
  if (!hospitalCols.includes('plus_code')) {
    db.exec("ALTER TABLE hospitals ADD COLUMN plus_code TEXT NOT NULL DEFAULT ''");
  }
  if (!hospitalCols.includes('rating')) {
    db.exec('ALTER TABLE hospitals ADD COLUMN rating REAL NOT NULL DEFAULT 4.5');
  }
  if (!hospitalCols.includes('review_count')) {
    db.exec('ALTER TABLE hospitals ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0');
  }

  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('blood_group')) db.exec("ALTER TABLE users ADD COLUMN blood_group TEXT NOT NULL DEFAULT ''");
  if (!userCols.includes('allergies')) db.exec("ALTER TABLE users ADD COLUMN allergies TEXT NOT NULL DEFAULT ''");
  if (!userCols.includes('chronic_conditions')) db.exec("ALTER TABLE users ADD COLUMN chronic_conditions TEXT NOT NULL DEFAULT ''");

  const regCols = db.prepare('PRAGMA table_info(registrations)').all().map((c) => c.name);
  if (!regCols.includes('user_id')) db.exec('ALTER TABLE registrations ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL');
  if (!regCols.includes('blood_group')) db.exec("ALTER TABLE registrations ADD COLUMN blood_group TEXT NOT NULL DEFAULT ''");
  if (!regCols.includes('allergies')) db.exec("ALTER TABLE registrations ADD COLUMN allergies TEXT NOT NULL DEFAULT ''");
  if (!regCols.includes('chronic_conditions')) db.exec("ALTER TABLE registrations ADD COLUMN chronic_conditions TEXT NOT NULL DEFAULT ''");
  if (!regCols.includes('vitals')) db.exec("ALTER TABLE registrations ADD COLUMN vitals TEXT NOT NULL DEFAULT ''");
  if (!regCols.includes('doctor_notes')) db.exec("ALTER TABLE registrations ADD COLUMN doctor_notes TEXT NOT NULL DEFAULT ''");
}

ensureSchema();

export function seedDatabaseIfEmpty() {
  const hospitalCount = db.prepare('SELECT COUNT(*) AS cnt FROM hospitals').get().cnt;
  if (hospitalCount > 0) {
    syncOfficialHospitalDetails();
    ensureAdditionalRuralAreasAndCamps();
    return;
  }

  const insertHospital = db.prepare(`
    INSERT INTO hospitals (slug, name, tier, badge_label, specialties, address, contact_phone, contact_email, website, hours, plus_code, rating, review_count, description, lat, lng, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const hospitalsSeed = [
    [
      'oxylife-hospital',
      'Oxylife Hospitals',
      'official_partner',
      'Official Partner',
      JSON.stringify(['General Medicine', 'Pulmonology', 'Emergency & Critical Care', 'Diagnostics & Lab', 'Mobile Rural Outreach']),
      '112, MSK Mill Rd, Shanti Nagar, Kalaburagi, Karnataka 585103',
      '097806 31111',
      'outreach@oxylifehospitals.com',
      'https://oxylifehospitals.com/',
      'Open 24 hours',
      '8RG9+MQ Kalaburagi, Karnataka',
      4.3,
      32,
      'Official Partner leading the ArogyaConnect Kalaburagi Rural Health Camp Network with 24-hour multi-specialty care, mobile diagnostic vans, and free essential medicine kits across rural Kalaburagi.',
      17.3267,
      76.8195,
    ],
    [
      'qp-hospital',
      'Q P Multispeciality Hospital',
      'partner',
      'Partner Hospital',
      JSON.stringify(['General Medicine', 'Pediatrics', 'Orthopedics', 'Dental Care', 'Preventive Screening']),
      'Shop No 01, Qp Multispeciality Hospital, Main Road, Misbaha Colony, Kalaburagi, Karnataka 585103',
      '095388 35741',
      'camps@qpmultispecialityhospital.com',
      'http://qpmultispecialityhospital.com/',
      'Open 24 hours',
      '8RQ5+67 Kalaburagi, Karnataka',
      4.3,
      86,
      'Collaborating multi-specialty partner hospital in Misbaha Colony providing general physicians, pediatricians, orthopedics, and community health outreach across rural Kalaburagi.',
      17.3381,
      76.8082,
    ],
    [
      'basaveshwar-hospital',
      'Basaweshwar Teaching and General Hospital - BTGH',
      'partner',
      'Partner Hospital',
      JSON.stringify(['Ophthalmology & Eye Care', 'Maternal & Child Health', 'OB-GYN', 'ENT', 'General Surgery Screening']),
      '8VG3+435, Sedam Rd, Rajapur, Kalaburagi, Karnataka 585105',
      '084722 47955',
      'community@btghkalaburagi.org',
      '',
      'Open 24 hours',
      '8VG3+435 Kalaburagi, Karnataka',
      3.1,
      136,
      'Teaching and general hospital on Sedam Road supporting ophthalmology, cataract screening, maternal wellness, pediatric nutrition, and specialist referrals from rural camps.',
      17.3253,
      76.8527,
    ],
    [
      'united-hospital',
      'United Hospital Gulbarga',
      'partner',
      'Partner Hospital',
      JSON.stringify(['Cardiology', 'Diabetology', 'Hypertension Care', 'ECG & Blood Screening', 'Geriatric Care']),
      'opp. Siddharth Law College, near Sardar Vallabhbhai Patel Chowk, Nagargum, Kalaburagi, Karnataka 585102',
      '084722 55006',
      'ruralcare@unitedhospitalgulbarga.com',
      '',
      'Open 24 hours',
      '8RCG+8Q Kalaburagi, Karnataka',
      4.8,
      2226,
      '24-hour multi-specialty hospital near Sardar Vallabhbhai Patel Chowk conducting cardiac ECG checks, diabetes monitoring, and preventive follow-ups across Kalaburagi rural hubs.',
      17.3208,
      76.8269,
    ],
  ];

  const hospitalIds = {};
  for (const row of hospitalsSeed) {
    const info = insertHospital.run(...row);
    hospitalIds[row[0]] = Number(info.lastInsertRowid);
  }

  // Users (separate admin, hospital, and patient accounts)
  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, role, full_name, phone, village, hospital_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run('admin@arogyaconnect.org', hashPassword('Admin@2026'), 'admin', 'District Super Admin', '+91 8472-245100', 'Kalaburagi', null);
  insertUser.run('admin@kalaburagihc.org', hashPassword('Admin@2026'), 'admin', 'Kalaburagi Camp Coordinator', '+91 8472-245100', 'Kalaburagi', null);
  insertUser.run('oxylife@arogyaconnect.org', hashPassword('Oxylife@2026'), 'hospital', 'Oxylife Outreach Desk', '+91 8472-245100', 'Kalaburagi', hospitalIds['oxylife-hospital']);
  insertUser.run('oxylife@kalaburagihc.org', hashPassword('Oxylife@2026'), 'hospital', 'Oxylife Outreach Desk', '+91 8472-245100', 'Kalaburagi', hospitalIds['oxylife-hospital']);
  insertUser.run('qp@arogyaconnect.org', hashPassword('QP@2026'), 'hospital', 'QP Hospital Rural Team', '+91 8472-261420', 'Kalaburagi', hospitalIds['qp-hospital']);
  insertUser.run('basaveshwar@arogyaconnect.org', hashPassword('Basaveshwar@2026'), 'hospital', 'Basaveshwar Community Unit', '+91 8472-227900', 'Kalaburagi', hospitalIds['basaveshwar-hospital']);
  insertUser.run('united@arogyaconnect.org', hashPassword('United@2026'), 'hospital', 'United Cardiac Outreach', '+91 8472-255880', 'Kalaburagi', hospitalIds['united-hospital']);
  insertUser.run('patient@arogyaconnect.org', hashPassword('Patient@2026'), 'patient', 'Sharanappa Gouda', '9845012341', 'Nandoor', null);

  // Villages & rural coverage areas
  const insertVillage = db.prepare(`
    INSERT INTO villages (name, taluk, cluster_type, population_estimate, lat, lng, underserved, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const villagesSeed = [
    ['Nandoor', 'Kalaburagi', 'Rural Village & Industrial Belt', 14200, 17.2435, 76.8980, 0, 'Primary Health Centre & Gram Panchayat Hub (Nandoor B & K)'],
    ['Kamalapur', 'Kamalapur', 'Taluk Rural Center', 18500, 17.5681, 76.9762, 0, 'Community Health Centre & Market Yard serving surrounding tandas'],
    ['Nandikur RTC', 'Kalaburagi', 'RTC Rural Corridor', 9800, 17.2890, 76.7850, 0, 'Nandikur village & RTC rural bus terminal junction'],
    ['Jewargi Road RTC', 'Kalaburagi', 'RTC Rural Corridor', 11400, 17.2740, 76.8120, 0, 'Rural commuter & agricultural workers hub along Jewargi Road'],
    ['Aland Road RTC', 'Kalaburagi', 'RTC Rural Corridor', 8600, 17.3920, 76.7740, 1, 'Outer rural stop serving Aland checkpost villages; needs frequent vision & BP camps'],
    ['Shahabad Rural', 'Shahabad', 'Rural Cluster', 12300, 17.1310, 76.9390, 1, 'Underserved stone-belt settlements needing respiratory & pediatric outreach'],
  ];
  for (const v of villagesSeed) {
    insertVillage.run(...v);
  }

  // Doctors
  const insertDoctor = db.prepare(`
    INSERT INTO doctors (hospital_id, full_name, specialty, qualification, phone, active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  const doctorsSeed = [
    [hospitalIds['oxylife-hospital'], 'Dr. Anand Kulkarni', 'General Medicine', 'MD (General Medicine)', '+91 98451 11204'],
    [hospitalIds['oxylife-hospital'], 'Dr. Farheen Sultana', 'Pulmonology', 'MD (Respiratory Medicine)', '+91 98451 11208'],
    [hospitalIds['qp-hospital'], 'Dr. Rajeshwari Hiremath', 'Pediatrics', 'MD (Pediatrics)', '+91 97405 66218'],
    [hospitalIds['qp-hospital'], 'Dr. Praveen Jamadar', 'Orthopedics', 'MS (Ortho)', '+91 97405 66221'],
    [hospitalIds['basaveshwar-hospital'], 'Dr. Suma Patil', 'Ophthalmology', 'MS (Ophthalmology)', '+91 98802 44190'],
    [hospitalIds['basaveshwar-hospital'], 'Dr.Kavita Deshpande', 'OB-GYN & Maternal Care', 'MS (OBG)', '+91 98802 44199'],
    [hospitalIds['united-hospital'], 'Dr. Irfan Deshmukh', 'Cardiology', 'DM (Cardiology)', '+91 99012 77315'],
    [hospitalIds['united-hospital'], 'Dr. Vinayak Reddy', 'Diabetology', 'MD (Internal Medicine)', '+91 99012 77320'],
  ];
  for (const d of doctorsSeed) {
    insertDoctor.run(...d);
  }

  // Camps (Dec 2026 & Jan 2027 upcoming + Nov/Dec 2026 completed + 1 postponed example for calendar color coding)
  const insertCamp = db.prepare(`
    INSERT INTO camps (
      title, status, camp_date, start_time, end_time, rural_area, venue, address_details, lat, lng,
      lead_hospital_id, partner_hospital_ids, services, capacity, patients_treated, medicines_distributed,
      coordinator_name, coordinator_phone, description, hospital_notes, registration_open, published, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const nowIso = new Date().toISOString();
  const campsSeed = [
    [
      'Nandoor General & Multi-Specialty Health Camp',
      'upcoming',
      '2026-12-20',
      '09:00 AM',
      '02:00 PM',
      'Nandoor',
      'Nandoor Primary Health Centre & Panchayat Ground',
      'Near Nandoor K Bus Stop, Shahabad Road, Nandoor, Kalaburagi',
      17.2435,
      76.8980,
      hospitalIds['oxylife-hospital'],
      JSON.stringify([hospitalIds['oxylife-hospital'], hospitalIds['qp-hospital']]),
      JSON.stringify(['General Physician', 'Blood Sugar & BP Check', 'Pediatric Care', 'Pulmonology', 'Free Medicines']),
      220,
      0,
      0,
      'Dr. Anand Kulkarni',
      '+91 98451 11204',
      'Flagship general & specialist camp led by Official Partner Oxylife Hospital with QP Hospital serving Nandoor B, Nandoor K, and farm settlements.',
      'Oxylife mobile lab van and 4 specialist doctors confirmed.',
      1,
      nowIso,
    ],
    [
      'Kamalapur Eye, Vision & Maternal Care Camp',
      'upcoming',
      '2026-12-23',
      '10:00 AM',
      '03:00 PM',
      'Kamalapur',
      'Kamalapur Community Health Centre Courtyard',
      'Main Market Road, Near Taluk Office, Kamalapur',
      17.5681,
      76.9762,
      hospitalIds['qp-hospital'],
      JSON.stringify([hospitalIds['qp-hospital'], hospitalIds['basaveshwar-hospital']]),
      JSON.stringify(['Eye & Vision Screening', 'Cataract Evaluation', 'Maternal Checkup', 'Free Spectacles']),
      180,
      0,
      0,
      'Dr. Rajeshwari Hiremath',
      '+91 97405 66218',
      'Collaborative eye screening and women-child wellness camp by QP Hospital and Basaveshwar Hospital.',
      '120 reading glass kits and pediatric supplement packs allocated.',
      1,
      nowIso,
    ],
    [
      'Nandikur RTC General & Specialist Outreach Camp',
      'upcoming',
      '2026-12-28',
      '09:30 AM',
      '01:30 PM',
      'Nandikur RTC',
      'Nandikur RTC Bus Stand & Govt School Grounds',
      'Nandikur RTC Rural Junction, Kalaburagi Rural',
      17.2890,
      76.7850,
      hospitalIds['basaveshwar-hospital'],
      JSON.stringify([hospitalIds['basaveshwar-hospital'], hospitalIds['oxylife-hospital']]),
      JSON.stringify(['General Medicine', 'Eye & ENT Screening', 'Orthopedic Consultation', 'Free Medicines']),
      200,
      0,
      0,
      'Dr. Suma Patil',
      '+91 98802 44190',
      'Multi-specialty rural outreach camp at Nandikur RTC serving villagers, school families, and rural bus commuters.',
      'Shaded registration counters confirmed with Panchayat.',
      1,
      nowIso,
    ],
    [
      'Jewargi Road RTC Cardiac & Diabetes Screening Camp',
      'upcoming',
      '2026-12-30',
      '08:30 AM',
      '01:30 PM',
      'Jewargi Road RTC',
      'Kalaburagi Rural RTC Depot Welfare Shed',
      'Jewargi Road RTC Rural Hub, Kalaburagi',
      17.2740,
      76.8120,
      hospitalIds['united-hospital'],
      JSON.stringify([hospitalIds['united-hospital'], hospitalIds['oxylife-hospital']]),
      JSON.stringify(['ECG & Cardiac Screening', 'Diabetes & HbA1c', 'Hypertension Clinic', 'Lifestyle Counseling']),
      190,
      0,
      0,
      'Dr. Irfan Deshmukh',
      '+91 99012 77315',
      'Early-morning heart & diabetes screening camp for RTC drivers, commuters, and nearby rural families.',
      'Two portable ECG machines assigned.',
      1,
      nowIso,
    ],
    [
      'Aland Road RTC Preventive & Respiratory Camp',
      'upcoming',
      '2027-01-05',
      '09:00 AM',
      '02:00 PM',
      'Aland Road RTC',
      'Aland Checkpost RTC Rural Bus Bay',
      'Aland Road RTC Rural Terminal, Kalaburagi',
      17.3920,
      76.7740,
      hospitalIds['oxylife-hospital'],
      JSON.stringify([hospitalIds['oxylife-hospital'], hospitalIds['united-hospital']]),
      JSON.stringify(['Pulmonology & Asthma Care', 'BP & Sugar Check', 'General Medicine', 'Free Inhalers & Medicines']),
      160,
      0,
      0,
      'Dr. Farheen Sultana',
      '+91 98451 11208',
      'Focused outreach for underserved Aland Road rural settlements with respiratory & cardiac screening.',
      'Spirometry station ready.',
      1,
      nowIso,
    ],
    [
      'Kamalapur New Year Mega Diagnostic Camp',
      'upcoming',
      '2027-01-10',
      '09:00 AM',
      '02:30 PM',
      'Kamalapur',
      'Kamalapur APMC Market Yard Hall',
      'Humnabad Highway Touch, Kamalapur',
      17.5710,
      76.9790,
      hospitalIds['oxylife-hospital'],
      JSON.stringify([hospitalIds['oxylife-hospital'], hospitalIds['qp-hospital'], hospitalIds['basaveshwar-hospital']]),
      JSON.stringify(['Full Blood Profile', 'General Medicine', 'Dental & Ortho', 'Eye Screening', 'Free Pharmacy']),
      250,
      0,
      0,
      'Dr. Anand Kulkarni',
      '+91 98451 11204',
      'Three-hospital joint diagnostic camp led by Official Partner Oxylife Hospital across Kamalapur taluk.',
      'Joint roster locked across Oxylife, QP, and Basaveshwar.',
      1,
      nowIso,
    ],
    [
      'Shahabad Rural Bone & Pediatric Outreach (Rescheduled)',
      'cancelled',
      '2026-12-26',
      '09:30 AM',
      '02:00 PM',
      'Shahabad Rural',
      'Shahabad Gram Sabha Hall',
      'Station Bazar Road, Shahabad Rural',
      17.1310,
      76.9390,
      hospitalIds['qp-hospital'],
      JSON.stringify([hospitalIds['qp-hospital']]),
      JSON.stringify(['Orthopedics', 'Pediatrics', 'General Medicine']),
      140,
      0,
      0,
      'Dr. Praveen Jamadar',
      '+91 97405 66221',
      'Postponed due to local Gram Sabha schedule clash; new January date will be announced shortly.',
      'Rescheduling in progress with local panchayat.',
      0,
      nowIso,
    ],

    // COMPLETED CAMPS
    [
      'Nandoor Winter Fever & Blood Lab Camp',
      'completed',
      '2026-12-12',
      '09:00 AM',
      '02:30 PM',
      'Nandoor',
      'Nandoor PHC & Panchayat Ground',
      'Shahabad Road, Nandoor Rural',
      17.2435,
      76.8980,
      hospitalIds['oxylife-hospital'],
      JSON.stringify([hospitalIds['oxylife-hospital'], hospitalIds['qp-hospital']]),
      JSON.stringify(['Viral Fever Clinic', 'Blood Lab Screening', 'Pediatrics', 'Free Medicines']),
      400,
      412,
      380,
      'Dr. Anand Kulkarni',
      '+91 98451 11204',
      'Served 412 rural residents across Nandoor with rapid blood tests and 380 free medicine kits.',
      '14 patients referred to Oxylife Hospital for follow-up diagnostics.',
      0,
      nowIso,
    ],
    [
      'Kamalapur Maternal & Child Wellness Camp',
      'completed',
      '2026-12-05',
      '09:30 AM',
      '02:30 PM',
      'Kamalapur',
      'Kamalapur Community Health Centre',
      'Main Market Road, Kamalapur',
      17.5681,
      76.9762,
      hospitalIds['basaveshwar-hospital'],
      JSON.stringify([hospitalIds['basaveshwar-hospital'], hospitalIds['oxylife-hospital']]),
      JSON.stringify(['Maternal Checkup', 'Pediatric Nutrition', 'Hemoglobin Test', 'Iron & Folic Acid']),
      350,
      348,
      295,
      'Dr. Suma Patil',
      '+91 98802 44190',
      'Reached 348 mothers and children across Kamalapur rural cluster with hemoglobin screening.',
      '295 nutrition & supplement kits distributed.',
      0,
      nowIso,
    ],
    [
      'Nandikur RTC Drivers & Villagers Vision-BP Camp',
      'completed',
      '2026-11-28',
      '08:30 AM',
      '01:30 PM',
      'Nandikur RTC',
      'Nandikur RTC Bus Stand Complex',
      'Nandikur RTC Junction, Kalaburagi',
      17.2890,
      76.7850,
      hospitalIds['united-hospital'],
      JSON.stringify([hospitalIds['united-hospital'], hospitalIds['oxylife-hospital']]),
      JSON.stringify(['ECG Check', 'Blood Pressure Screening', 'Vision Testing', 'Free Reading Glasses']),
      300,
      285,
      210,
      'Dr. Irfan Deshmukh',
      '+91 99012 77315',
      'High-turnout wellness camp for RTC staff, commuters, and Nandikur families; 285 people screened.',
      '9 severe hypertension cases enrolled in United Hospital follow-up.',
      0,
      nowIso,
    ],
    [
      'Kalaburagi Rural Four-Hospital Joint Swasthya Camp',
      'completed',
      '2026-11-18',
      '09:00 AM',
      '02:00 PM',
      'Jewargi Road RTC',
      'Kalaburagi Rural RTC Grounds',
      'Jewargi Road Rural Corridor, Kalaburagi',
      17.2740,
      76.8120,
      hospitalIds['qp-hospital'],
      JSON.stringify([
        hospitalIds['oxylife-hospital'],
        hospitalIds['qp-hospital'],
        hospitalIds['basaveshwar-hospital'],
        hospitalIds['united-hospital'],
      ]),
      JSON.stringify(['General Medicine', 'Cardiology', 'Ophthalmology', 'Orthopedics', 'Free Pharmacy']),
      380,
      390,
      350,
      'Dr. Rajeshwari Hiremath',
      '+91 97405 66218',
      'Landmark four-hospital collaborative camp uniting Oxylife, QP, Basaveshwar, and United Hospitals.',
      '390 patients treated across 5 specialty counters.',
      0,
      nowIso,
    ],
  ];

  const campIds = [];
  for (const camp of campsSeed) {
    const info = insertCamp.run(...camp);
    campIds.push(Number(info.lastInsertRowid));
  }

  // Sample registrations
  const insertReg = db.prepare(`
    INSERT INTO registrations (camp_id, patient_name, phone, age, gender, village, preferred_service, health_concern, registration_code, attendance_status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const sampleRegs = [
    [campIds[0], 'Sharanappa Gouda', '9845012341', 54, 'Male', 'Nandoor', 'General Physician', 'Joint pain & BP check', 'AC-1001', 'confirmed', nowIso],
    [campIds[0], 'Lakshmi Bai', '9900112233', 42, 'Female', 'Nandoor', 'Pulmonology', 'Seasonal cough check', 'AC-1002', 'confirmed', nowIso],
    [campIds[1], 'Kavita Rathod', '9880445566', 29, 'Female', 'Kamalapur', 'Maternal Checkup', 'Antenatal & hemoglobin', 'AC-1003', 'confirmed', nowIso],
    [campIds[2], 'Siddamma Patil', '9845990011', 61, 'Female', 'Nandikur RTC', 'Eye & ENT Screening', 'Cataract & knee check', 'AC-1004', 'confirmed', nowIso],
    [campIds[3], 'Basavaraj Kore', '9901556677', 48, 'Male', 'Jewargi Road RTC', 'ECG & Cardiac Screening', 'Chest checkup & sugar test', 'AC-1005', 'confirmed', nowIso],
    [campIds[7], 'Ningappa Pujari', '9845332211', 58, 'Male', 'Nandoor', 'Blood Lab Screening', 'Fever & body ache', 'AC-0901', 'checked_in', nowIso],
    [campIds[8], 'Sunita Jadhav', '9900443322', 31, 'Female', 'Kamalapur', 'Maternal Checkup', 'Postnatal care', 'AC-0902', 'checked_in', nowIso],
  ];
  for (const r of sampleRegs) {
    insertReg.run(...r);
  }

  // Camp Reports for completed camps
  const insertReport = db.prepare(`
    INSERT INTO camp_reports (camp_id, hospital_id, people_registered, people_attended, screenings_done, referrals_count, medicines_distributed, summary, approved_for_public, submitted_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  insertReport.run(campIds[7], hospitalIds['oxylife-hospital'], 390, 412, 412, 14, 380, 'Completed multi-specialty camp in Nandoor with 412 screenings, 14 tertiary referrals to Oxylife Hospital, and 380 free medicine kits.', 'Dr. Anand Kulkarni', nowIso);
  insertReport.run(campIds[8], hospitalIds['basaveshwar-hospital'], 330, 348, 348, 11, 295, 'Kamalapur maternal & pediatric nutrition camp screened 348 women & children with hemoglobin kits and iron-folic distribution.', 'Dr. Suma Patil', nowIso);
  insertReport.run(campIds[9], hospitalIds['united-hospital'], 265, 285, 285, 9, 210, 'Nandikur RTC vision and blood pressure outreach distributed 210 reading glasses and identified 9 hypertension follow-ups.', 'Dr. Irfan Deshmukh', nowIso);
  insertReport.run(campIds[10], hospitalIds['qp-hospital'], 360, 390, 390, 18, 350, 'Four-hospital collaborative camp served 390 residents with zero wait-time bottlenecks across 5 specialty counters.', 'Dr. Rajeshwari Hiremath', nowIso);

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (title, message, target_audience, channel, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(
    'Nandoor Mega Camp Logistics Confirmed',
    'Oxylife mobile lab van and QP Hospital pediatric team will arrive at Nandoor PHC Grounds by 08:15 AM on Dec 20.',
    'hospitals',
    'portal',
    'District Super Admin',
    nowIso
  );
  insertNotif.run(
    'WhatsApp / SMS Reminder Queued for Dec 20–28 Camps',
    'Automated Kannada, Urdu & English registration reminders scheduled 24 hours before Nandoor, Kamalapur, and Nandikur RTC camps.',
    'all',
    'sms_whatsapp',
    'District Super Admin',
    nowIso
  );

  // Site settings
  const insertSetting = db.prepare('INSERT INTO site_settings (key, value) VALUES (?, ?)');
  insertSetting.run('announcement_banner', 'Free Specialist Health Camps open across Nandoor, Kamalapur, Nandikur RTC, Kotnoor, Kusnoor, Martur, Farhatabad, Kapnoor & Aurad.');
  insertSetting.run('helpline_phone', '097806 31111');
  insertSetting.run('whatsapp_number', '097806 31111');

  syncOfficialHospitalDetails();
  ensureAdditionalRuralAreasAndCamps();
}

export function syncOfficialHospitalDetails() {
  const updates = [
    {
      slug: 'oxylife-hospital',
      name: 'Oxylife Hospitals',
      address: '112, MSK Mill Rd, Shanti Nagar, Kalaburagi, Karnataka 585103',
      contact_phone: '097806 31111',
      contact_email: 'outreach@oxylifehospitals.com',
      website: 'https://oxylifehospitals.com/',
      hours: 'Open 24 hours',
      plus_code: '8RG9+MQ Kalaburagi, Karnataka',
      rating: 4.3,
      review_count: 32,
      lat: 17.3267,
      lng: 76.8195,
    },
    {
      slug: 'qp-hospital',
      name: 'Q P Multispeciality Hospital',
      address: 'Shop No 01, Qp Multispeciality Hospital, Main Road, Misbaha Colony, Kalaburagi, Karnataka 585103',
      contact_phone: '095388 35741',
      contact_email: 'camps@qpmultispecialityhospital.com',
      website: 'http://qpmultispecialityhospital.com/',
      hours: 'Open 24 hours',
      plus_code: '8RQ5+67 Kalaburagi, Karnataka',
      rating: 4.3,
      review_count: 86,
      lat: 17.3381,
      lng: 76.8082,
    },
    {
      slug: 'basaveshwar-hospital',
      name: 'Basaweshwar Teaching and General Hospital - BTGH',
      address: '8VG3+435, Sedam Rd, Rajapur, Kalaburagi, Karnataka 585105',
      contact_phone: '084722 47955',
      contact_email: 'community@btghkalaburagi.org',
      website: '',
      hours: 'Open 24 hours',
      plus_code: '8VG3+435 Kalaburagi, Karnataka',
      rating: 3.1,
      review_count: 136,
      lat: 17.3253,
      lng: 76.8527,
    },
    {
      slug: 'united-hospital',
      name: 'United Hospital Gulbarga',
      address: 'opp. Siddharth Law College, near Sardar Vallabhbhai Patel Chowk, Nagargum, Kalaburagi, Karnataka 585102',
      contact_phone: '084722 55006',
      contact_email: 'ruralcare@unitedhospitalgulbarga.com',
      website: '',
      hours: 'Open 24 hours',
      plus_code: '8RCG+8Q Kalaburagi, Karnataka',
      rating: 4.8,
      review_count: 2226,
      lat: 17.3208,
      lng: 76.8269,
    },
  ];

  const stmt = db.prepare(`
    UPDATE hospitals SET
      name = ?, address = ?, contact_phone = ?, contact_email = ?, website = ?,
      hours = ?, plus_code = ?, rating = ?, review_count = ?, lat = ?, lng = ?
    WHERE slug = ?
  `);

  for (const h of updates) {
    stmt.run(
      h.name,
      h.address,
      h.contact_phone,
      h.contact_email,
      h.website,
      h.hours,
      h.plus_code,
      h.rating,
      h.review_count,
      h.lat,
      h.lng,
      h.slug
    );
  }
}

export function ensureAdditionalRuralAreasAndCamps() {
  const newVillages = [
    ['Kotnoor', 'Kalaburagi', 'Rural Village', 8400, 17.2870, 76.8490, 0, 'Kotnoor Darga Cross, Govt Higher Primary School & Panchayat Hub'],
    ['Kusnoor', 'Kalaburagi', 'Rural Village', 10200, 17.2995, 76.8675, 0, 'Kusnoor Primary Health Centre (PHC) & Village Main Chowk'],
    ['Martur', 'Kalaburagi', 'Rural Village', 7900, 17.2050, 76.9120, 0, 'Martur Govt High School & PHC Grounds, Shahabad Road'],
    ['Farhatabad', 'Kalaburagi', 'CHC Rural Center', 16400, 17.1635, 76.8095, 0, 'Farhatabad Community Health Centre (CHC) & NH-50 Jewargi Road Bus Stand'],
    ['Kapnoor', 'Kalaburagi', 'Industrial & Rural Belt', 13500, 17.3675, 76.8740, 1, 'Kapnoor Rural Health Sub-Centre & Govt School Grounds, Humnabad Road'],
    ['Aurad', 'Kalaburagi', 'Rural PHC Cluster', 11200, 17.4285, 76.7620, 1, 'Aurad (B) Primary Health Centre & Gram Panchayat Bhavan, Aland Road'],
  ];

  const checkVillage = db.prepare('SELECT id FROM villages WHERE LOWER(name) = LOWER(?)');
  const insertVillage = db.prepare(`
    INSERT INTO villages (name, taluk, cluster_type, population_estimate, lat, lng, underserved, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const v of newVillages) {
    if (!checkVillage.get(v[0])) {
      insertVillage.run(...v);
    }
  }

  const getHospId = (slug) => db.prepare('SELECT id FROM hospitals WHERE slug = ?').get(slug)?.id;
  const oxylifeId = getHospId('oxylife-hospital') || 1;
  const qpId = getHospId('qp-hospital') || 2;
  const basaveshwarId = getHospId('basaveshwar-hospital') || 3;
  const unitedId = getHospId('united-hospital') || 4;
  const nowIso = new Date().toISOString();

  const newCamps = [
    [
      'Kotnoor General Checkup & Vision Camp',
      'upcoming',
      '2026-12-22',
      '09:00 AM',
      '02:00 PM',
      'Kotnoor',
      'Kotnoor Govt Higher Primary School & Anganwadi Grounds',
      'Near Kotnoor Darga Cross, Sedam Ring Road Rural Link, Kotnoor, Kalaburagi',
      17.2870,
      76.8490,
      oxylifeId,
      JSON.stringify([oxylifeId, basaveshwarId]),
      JSON.stringify(['General Physician', 'Eye & Vision Screening', 'BP & Diabetes Check', 'Free Medicines']),
      180,
      0,
      0,
      'Dr. Anand Kulkarni',
      '+91 98451 11204',
      'Free general medicine, diabetes, and vision screening camp serving Kotnoor Darga, Kotnoor village, and surrounding rural settlements.',
      'Oxylife mobile diagnostic team & Basaveshwar optometry unit assigned.',
      1,
      nowIso,
    ],
    [
      'Kusnoor PHC Maternal, Child & Diabetes Camp',
      'upcoming',
      '2026-12-25',
      '09:30 AM',
      '02:30 PM',
      'Kusnoor',
      'Kusnoor Primary Health Centre (PHC) & Gram Panchayat Courtyard',
      'Kusnoor Main Road, Opp. Gram Panchayat Office, Kusnoor, Kalaburagi',
      17.2995,
      76.8675,
      oxylifeId,
      JSON.stringify([oxylifeId, unitedId]),
      JSON.stringify(['Maternal & Child Care', 'Blood Sugar & HbA1c', 'Hypertension Check', 'Free Iron & Essential Medicines']),
      190,
      0,
      0,
      'Dr. Farheen Sultana',
      '+91 98451 11208',
      'Collaborative PHC camp at Kusnoor bringing Oxylife Hospital and United Hospital specialists directly to village families.',
      'PHC medical officer coordination confirmed.',
      1,
      nowIso,
    ],
    [
      'Martur Multi-Specialty & Respiratory Outreach Camp',
      'upcoming',
      '2026-12-29',
      '09:00 AM',
      '02:30 PM',
      'Martur',
      'Martur Government High School & PHC Grounds',
      'Kalaburagi–Shahabad Main Road, Near Martur Railway Gate, Kalaburagi',
      17.2050,
      76.9120,
      qpId,
      JSON.stringify([qpId, oxylifeId]),
      JSON.stringify(['Pulmonology & Asthma Care', 'Orthopedics', 'Pediatrics', 'General Medicine', 'Free Pharmacy']),
      210,
      0,
      0,
      'Dr. Rajeshwari Hiremath',
      '+91 97405 66218',
      'Joint respiratory, joint-care, and pediatric camp at Martur Govt High School Grounds for villagers along the Shahabad rural corridor.',
      'Spirometry & orthopedic consultation tents arranged.',
      1,
      nowIso,
    ],
    [
      'Farhatabad CHC Cardiac, BP & Cataract Camp',
      'upcoming',
      '2027-01-02',
      '08:30 AM',
      '02:00 PM',
      'Farhatabad',
      'Farhatabad Community Health Centre (CHC) & NH-50 Bus Stand Ground',
      'Jewargi Highway NH-50, Farhatabad Rural Hub, Kalaburagi Taluk',
      17.1635,
      76.8095,
      unitedId,
      JSON.stringify([unitedId, basaveshwarId, oxylifeId]),
      JSON.stringify(['ECG & Cardiac Screening', 'Cataract Evaluation', 'Diabetes Clinic', 'Free Eye Drops & Medicines']),
      240,
      0,
      0,
      'Dr. Irfan Deshmukh',
      '+91 99012 77315',
      'Major three-hospital CHC camp at Farhatabad serving surrounding Jewargi-road villages with free ECGs, eye surgery referrals, and medicines.',
      'United ECG van & Basaveshwar cataract screening team confirmed.',
      1,
      nowIso,
    ],
    [
      'Kapnoor Workers & Family Health Screening Camp',
      'upcoming',
      '2027-01-07',
      '09:30 AM',
      '03:00 PM',
      'Kapnoor',
      'Kapnoor Health Sub-Centre & Govt School Grounds',
      'Humnabad Road, Kapnoor Industrial & Rural Cluster, Kalaburagi',
      17.3675,
      76.8740,
      oxylifeId,
      JSON.stringify([oxylifeId, qpId]),
      JSON.stringify(['Respiratory & Lung Check', 'Orthopedic Care', 'Blood Lab Screening', 'Dental Checkup', 'Free Medicines']),
      200,
      0,
      0,
      'Dr. Anand Kulkarni',
      '+91 98451 11204',
      'Priority outreach camp for Kapnoor industrial workers and rural families covering lung health, orthopedics, and preventive lab tests.',
      'Mobile X-ray & lab unit scheduled.',
      1,
      nowIso,
    ],
    [
      'Aurad (B) PHC Rural Preventive & Women Care Camp',
      'upcoming',
      '2027-01-12',
      '09:00 AM',
      '02:30 PM',
      'Aurad',
      'Aurad (B) Primary Health Centre & Gram Panchayat Bhavan',
      'Aland Road, Aurad (B) Village, Kalaburagi Taluk',
      17.4285,
      76.7620,
      basaveshwarId,
      JSON.stringify([basaveshwarId, oxylifeId]),
      JSON.stringify(['OB-GYN & Maternal Care', 'Anemia Screening', 'General Medicine', 'Eye Checkup', 'Free Supplements']),
      180,
      0,
      0,
      'Dr. Suma Patil',
      '+91 98802 44190',
      'Dedicated rural PHC camp at Aurad (B) bringing gynecologists, ophthalmologists, and general physicians to underserved Aland-road villages.',
      'Free iron, calcium & vitamin supplements stocked.',
      1,
      nowIso,
    ],
    [
      'Farhatabad Rural Monsoon & Vector Wellness Camp',
      'completed',
      '2026-11-22',
      '09:00 AM',
      '02:00 PM',
      'Farhatabad',
      'Farhatabad Community Health Centre (CHC)',
      'Jewargi Highway NH-50, Farhatabad, Kalaburagi',
      17.1635,
      76.8095,
      unitedId,
      JSON.stringify([unitedId, oxylifeId]),
      JSON.stringify(['Fever Screening', 'BP & Sugar Check', 'General Medicine', 'Free Medicines']),
      320,
      334,
      310,
      'Dr. Irfan Deshmukh',
      '+91 99012 77315',
      'Completed CHC outreach in Farhatabad treating 334 patients from nearby tandas and villages.',
      'Completed with 310 free medicine packs distributed.',
      0,
      nowIso,
    ],
    [
      'Kusnoor PHC Senior Citizen & Ortho Camp',
      'completed',
      '2026-12-08',
      '09:30 AM',
      '02:30 PM',
      'Kusnoor',
      'Kusnoor Primary Health Centre (PHC)',
      'Kusnoor Main Road, Kalaburagi',
      17.2995,
      76.8675,
      qpId,
      JSON.stringify([qpId, oxylifeId]),
      JSON.stringify(['Orthopedics', 'Bone Density', 'BP Check', 'Free Calcium & Pain Relief Kits']),
      260,
      272,
      245,
      'Dr. Praveen Jamadar',
      '+91 97405 66221',
      'Completed senior joint-care & general health camp at Kusnoor PHC serving 272 rural residents.',
      '245 calcium & orthopedic aid kits issued.',
      0,
      nowIso,
    ],
  ];

  const checkCamp = db.prepare('SELECT id FROM camps WHERE LOWER(title) = LOWER(?)');
  const insertCamp = db.prepare(`
    INSERT INTO camps (
      title, status, camp_date, start_time, end_time, rural_area, venue, address_details, lat, lng,
      lead_hospital_id, partner_hospital_ids, services, capacity, patients_treated, medicines_distributed,
      coordinator_name, coordinator_phone, description, hospital_notes, registration_open, published, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const camp of newCamps) {
    if (!checkCamp.get(camp[0])) {
      insertCamp.run(...camp);
    }
  }

  const sharanappa = db.prepare("SELECT id FROM users WHERE email = 'patient@arogyaconnect.org'").get();
  if (sharanappa) {
    db.prepare(
      "UPDATE users SET blood_group = 'B+', allergies = 'Penicillin (Mild rash)', chronic_conditions = 'Hypertension (Stage 1), Knee Osteoarthritis' WHERE id = ? AND blood_group = ''"
    ).run(sharanappa.id);
    db.prepare(
      "UPDATE registrations SET user_id = ?, blood_group = 'B+', allergies = 'Penicillin (Mild rash)', chronic_conditions = 'Hypertension (Stage 1), Knee Osteoarthritis' WHERE phone = '9845012341' AND user_id IS NULL"
    ).run(sharanappa.id);

    const hasPastVisit = db.prepare("SELECT id FROM registrations WHERE registration_code = 'AC-0884'").get();
    const pastCamp = db.prepare("SELECT id FROM camps WHERE status = 'completed' ORDER BY camp_date DESC LIMIT 1").get();
    if (!hasPastVisit && pastCamp) {
      db.prepare(
        `INSERT INTO registrations (
          camp_id, user_id, patient_name, phone, age, gender, village, preferred_service, health_concern,
          blood_group, allergies, chronic_conditions, vitals, doctor_notes, registration_code, attendance_status, created_at
        ) VALUES (?, ?, 'Sharanappa Gouda', '9845012341', 54, 'Male', 'Nandoor', 'General Physician', 'Routine BP & knee check', 'B+', 'Penicillin (Mild rash)', 'Hypertension (Stage 1), Knee Osteoarthritis', 'BP: 138/86 mmHg | Sugar (RBS): 118 mg/dL | SpO2: 98%', 'Prescribed Amlodipine 5mg OD + Calcium/Vit-D3 for 30 days. Advised follow-up in next Nandoor camp.', 'AC-0884', 'checked_in', ?)`
      ).run(pastCamp.id, sharanappa.id, nowIso);
    }
  }
}
