# ArogyaConnect – Kalaburagi Rural Health Camp Network

A centralized Rural Health Camp Management & Hospital Collaboration Platform for Kalaburagi district, Karnataka — connecting rural residents across **Nandoor**, **Kamalapur**, **Nandikur RTC**, **Kotnoor**, **Kusnoor**, **Martur**, **Farhatabad**, **Kapnoor**, **Aurad**, **Jewargi Road RTC**, **Aland Road RTC**, and **Shahabad Rural** with collaborating hospitals.

## Collaborating Hospitals
- **Oxylife Hospitals** (Official Partner)
- **Q P Multispeciality Hospital** (Partner Hospital)
- **Basaweshwar Teaching and General Hospital - BTGH** (Partner Hospital)
- **United Hospital Gulbarga** (Partner Hospital)

## Key Features
- **Public Health Camp Directory & Dedicated Calendar (`/calendar`)**: Monthly, Weekly, List, and Google Map views with color-coded statuses and CSV/Print schedules.
- **Google Maps Rural Coverage (`/locations`)**: Interactive Google Maps view for all Kalaburagi villages, rural camps, and partner hospitals.
- **Patient Registration & Scannable QR Pass**: Instant registration synced to the Patient Portal (`/patient`) with a scannable `qrcode` pass (`AC-XXXX`) and QR status lookup (`/registration-status`).
- **Three-Section Login Portal (`/login`)**: Dedicated **Admin**, **Hospital**, and **Patient** sign-in sections with optional **Supabase Auth + Realtime** (`supabase/schema.sql`).
- **Hospital Partner Portal (`/hospital`)**: Strict hospital isolation, **Add New / Update Camp Details**, and **Doctor QR Scanner** that fetches the patient's profile, blood group, allergies, chronic conditions, and all previous camp visit notes/vitals.
- **Super Admin Portal (`/admin`)**: Manage camps (including recurring scheduling), hospitals, villages, doctors, registrations, reports, notifications, and enquiries.

## Quick Start
```bash
npm install
npm run build
npm start
```
Open `http://localhost:3000`.

### Optional Supabase Connection
1. Run `supabase/schema.sql` in your Supabase SQL Editor.
2. Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_ANON_KEY` (or configure keys in `/login`).
