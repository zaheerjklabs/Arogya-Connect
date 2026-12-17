-- ArogyaConnect Kalaburagi Rural Health Camp Network — Supabase Postgres + Realtime Schema
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard -> SQL Editor)

-- 1. User Profiles (Admin, Hospital, Patient)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'hospital', 'patient')) DEFAULT 'patient',
  phone TEXT DEFAULT '',
  village TEXT DEFAULT '',
  blood_group TEXT DEFAULT '',
  allergies TEXT DEFAULT '',
  chronic_conditions TEXT DEFAULT '',
  hospital_slug TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Collaborating Hospitals
CREATE TABLE IF NOT EXISTS public.hospitals (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'partner',
  address TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  website TEXT DEFAULT '',
  hours TEXT DEFAULT 'Open 24 hours',
  plus_code TEXT DEFAULT '',
  rating NUMERIC DEFAULT 4.5,
  review_count INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT TRUE
);

-- 3. Health Camps
CREATE TABLE IF NOT EXISTS public.camps (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('upcoming', 'completed', 'cancelled')) DEFAULT 'upcoming',
  camp_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  rural_area TEXT NOT NULL,
  venue TEXT NOT NULL,
  lead_hospital_id BIGINT REFERENCES public.hospitals(id),
  services JSONB DEFAULT '[]'::jsonb,
  capacity INTEGER DEFAULT 150,
  patients_treated INTEGER DEFAULT 0,
  medicines_distributed INTEGER DEFAULT 0,
  registration_open BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Patient Camp Registrations + Unique QR Code + Doctor Consultation Notes
CREATE TABLE IF NOT EXISTS public.registrations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  camp_id BIGINT REFERENCES public.camps(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  patient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  age INTEGER NOT NULL,
  gender TEXT NOT NULL,
  village TEXT NOT NULL,
  preferred_service TEXT DEFAULT '',
  health_concern TEXT DEFAULT '',
  blood_group TEXT DEFAULT '',
  allergies TEXT DEFAULT '',
  chronic_conditions TEXT DEFAULT '',
  vitals TEXT DEFAULT '',
  doctor_notes TEXT DEFAULT '',
  registration_code TEXT UNIQUE NOT NULL,
  attendance_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (attendance_status IN ('confirmed', 'checked_in', 'absent', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read hospitals" ON public.hospitals FOR SELECT USING (true);
CREATE POLICY "Public read camps" ON public.camps FOR SELECT USING (true);
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Patients read own registrations" ON public.registrations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone can register for camps" ON public.registrations FOR INSERT WITH CHECK (true);

-- Auto-create profile when a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, phone, village)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'patient'),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'village', 'Kalaburagi')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Enable Supabase Realtime on live tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.camps;
ALTER PUBLICATION supabase_realtime ADD TABLE public.registrations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.hospitals;
