-- ============================================
-- Urban Community Hub — Full Database Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. PROFILES (extends Supabase auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('resident', 'admin', 'provider')),
    account_type TEXT CHECK (account_type IN ('owner', 'tenant')),
    flat_number TEXT,
    linked_owner_id UUID REFERENCES public.profiles(id),
    permission_level TEXT DEFAULT 'full' CHECK (permission_level IN ('view', 'full')),
    fcm_token TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. COMPLAINTS (AI-powered)
-- ============================================
CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'resolved', 'rejected')),
    ai_category TEXT,
    ai_priority TEXT CHECK (ai_priority IN ('low', 'medium', 'high', 'critical')),
    ai_confidence REAL,
    ai_image_label TEXT,
    assigned_provider_id UUID REFERENCES public.profiles(id),
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- ============================================
-- 3. FACILITIES
-- ============================================
CREATE TABLE IF NOT EXISTS public.facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    max_capacity INT,
    price_per_slot DECIMAL(10,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. FACILITY SLOTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.facility_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    slot_date DATE NOT NULL,
    slot_time TEXT NOT NULL,
    is_available BOOLEAN DEFAULT TRUE
);

-- ============================================
-- 5. BOOKINGS
-- ============================================
CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    facility_id UUID NOT NULL REFERENCES public.facilities(id),
    slot_id UUID NOT NULL REFERENCES public.facility_slots(id),
    booking_date DATE NOT NULL,
    status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 6. PAYMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    type TEXT NOT NULL CHECK (type IN ('maintenance', 'booking', 'repair')),
    amount DECIMAL(10,2) NOT NULL,
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    receipt_url TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 7. NOTICES
-- ============================================
CREATE TABLE IF NOT EXISTS public.notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES public.profiles(id),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
    push_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 8. SERVICE PROVIDERS
-- ============================================
CREATE TABLE IF NOT EXISTS public.service_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    service_type TEXT NOT NULL CHECK (service_type IN ('plumber', 'electrician', 'maid', 'carpenter', 'painter', 'cleaner')),
    description TEXT,
    avg_rating REAL DEFAULT 0,
    total_jobs INT DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE
);

-- ============================================
-- 9. JOBS
-- ============================================
CREATE TABLE IF NOT EXISTS public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID NOT NULL REFERENCES public.service_providers(id),
    complaint_id UUID REFERENCES public.complaints(id),
    status TEXT DEFAULT 'offered' CHECK (status IN ('offered', 'accepted', 'in-progress', 'completed', 'rejected')),
    quoted_price DECIMAL(10,2),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 10. REVIEWS
-- ============================================
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    provider_id UUID NOT NULL REFERENCES public.service_providers(id),
    job_id UUID REFERENCES public.jobs(id),
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 11. REPAIR REQUESTS (Tenant → Owner approval)
-- ============================================
CREATE TABLE IF NOT EXISTS public.repair_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.profiles(id),
    owner_id UUID NOT NULL REFERENCES public.profiles(id),
    description TEXT NOT NULL,
    image_url TEXT,
    status TEXT DEFAULT 'pending-approval' CHECK (status IN ('pending-approval', 'approved', 'rejected', 'completed')),
    payment_responsibility TEXT DEFAULT 'owner' CHECK (payment_responsibility IN ('owner', 'tenant', 'split')),
    estimated_cost DECIMAL(10,2),
    owner_remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repair_requests ENABLE ROW LEVEL SECURITY;

-- ---- PROFILES ----
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- ---- COMPLAINTS ----
CREATE POLICY "Users can view own complaints" ON public.complaints FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all complaints" ON public.complaints FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "Users can create complaints" ON public.complaints FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can update complaints" ON public.complaints FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "Users can update own complaints" ON public.complaints FOR UPDATE USING (auth.uid() = user_id);

-- ---- FACILITIES (readable by all authenticated users) ----
CREATE POLICY "Authenticated users can view facilities" ON public.facilities FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins can manage facilities" ON public.facilities FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- ---- FACILITY SLOTS ----
CREATE POLICY "Authenticated users can view slots" ON public.facility_slots FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins can manage slots" ON public.facility_slots FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "Users can update slots when booking" ON public.facility_slots FOR UPDATE USING (auth.role() = 'authenticated');

-- ---- BOOKINGS ----
CREATE POLICY "Users can view own bookings" ON public.bookings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create bookings" ON public.bookings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can view all bookings" ON public.bookings FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- ---- PAYMENTS ----
CREATE POLICY "Users can view own payments" ON public.payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create payments" ON public.payments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can view all payments" ON public.payments FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- ---- NOTICES (readable by all authenticated users) ----
CREATE POLICY "Authenticated users can view notices" ON public.notices FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins can create notices" ON public.notices FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- ---- SERVICE PROVIDERS ----
CREATE POLICY "Authenticated users can view providers" ON public.service_providers FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Providers can update own record" ON public.service_providers FOR UPDATE USING (auth.uid() = user_id);

-- ---- JOBS ----
CREATE POLICY "Providers can view own jobs" ON public.jobs FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.service_providers WHERE id = provider_id AND user_id = auth.uid()));
CREATE POLICY "Admins can manage jobs" ON public.jobs FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "Providers can update own jobs" ON public.jobs FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.service_providers WHERE id = provider_id AND user_id = auth.uid()));

-- ---- REVIEWS ----
CREATE POLICY "Authenticated users can view reviews" ON public.reviews FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Users can create reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ---- REPAIR REQUESTS ----
CREATE POLICY "Tenants can view own requests" ON public.repair_requests FOR SELECT USING (auth.uid() = tenant_id);
CREATE POLICY "Owners can view requests for them" ON public.repair_requests FOR SELECT USING (auth.uid() = owner_id);
CREATE POLICY "Tenants can create requests" ON public.repair_requests FOR INSERT WITH CHECK (auth.uid() = tenant_id);
CREATE POLICY "Owners can update requests" ON public.repair_requests FOR UPDATE USING (auth.uid() = owner_id);


-- ============================================
-- STORAGE BUCKETS
-- ============================================
-- Run these separately in Supabase Dashboard > Storage:
-- 1. Create bucket: "complaint-images" (public)
-- 2. Create bucket: "avatars" (public)
-- 3. Create bucket: "receipts" (private)


-- ============================================
-- SEED DATA (Facilities)
-- ============================================
INSERT INTO public.facilities (name, description, max_capacity, price_per_slot) VALUES
  ('Gym', 'Fully equipped fitness center with cardio and weight training', 30, 0),
  ('Hall', 'Multi-purpose community hall for events and gatherings', 200, 500),
  ('Garden', 'Beautiful landscaped garden with walking paths', 50, 0),
  ('Pool', 'Olympic-size swimming pool with changing rooms', 40, 100),
  ('Club House', 'Air-conditioned club house with indoor games', 60, 200),
  ('Tennis Court', 'Professional grade tennis court with floodlights', 4, 150),
  ('Playground', 'Children playground with modern equipment', 30, 0),
  ('Library', 'Community library with reading room and WiFi', 20, 0);

-- Generate facility slots for next 14 days
DO $$
DECLARE
  f_id UUID;
  d DATE;
  slot TEXT;
  slots TEXT[] := ARRAY['06:00-07:00','07:00-08:00','08:00-09:00','09:00-10:00','10:00-11:00','11:00-12:00','12:00-13:00','14:00-15:00','15:00-16:00','16:00-17:00','17:00-18:00','18:00-19:00','19:00-20:00','20:00-21:00'];
BEGIN
  FOR f_id IN SELECT id FROM public.facilities LOOP
    FOR d IN SELECT generate_series(CURRENT_DATE, CURRENT_DATE + 13, '1 day'::interval)::DATE LOOP
      FOREACH slot IN ARRAY slots LOOP
        INSERT INTO public.facility_slots (facility_id, slot_date, slot_time, is_available)
        VALUES (f_id, d, slot, TRUE);
      END LOOP;
    END LOOP;
  END LOOP;
END $$;
