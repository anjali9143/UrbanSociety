-- ============================================
-- FIX SCRIPT: Run this in Supabase SQL Editor
-- Fixes: facilities, notices, complaint status
-- ============================================

-- 1. FIX: Add 'pending_owner' status to complaints CHECK constraint
ALTER TABLE public.complaints DROP CONSTRAINT IF EXISTS complaints_status_check;
ALTER TABLE public.complaints ADD CONSTRAINT complaints_status_check 
  CHECK (status IN ('pending', 'pending_owner', 'in-progress', 'resolved', 'rejected'));

-- 2. FIX: Add owner_id column if missing
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES public.profiles(id);

-- 3. FIX: Re-seed facilities (only if empty)
INSERT INTO public.facilities (name, description, max_capacity, price_per_slot)
SELECT * FROM (VALUES
  ('Gym', 'Fully equipped fitness center with cardio and weight training', 30, 0::DECIMAL),
  ('Hall', 'Multi-purpose community hall for events and gatherings', 200, 500::DECIMAL),
  ('Garden', 'Beautiful landscaped garden with walking paths', 50, 0::DECIMAL),
  ('Pool', 'Olympic-size swimming pool with changing rooms', 40, 100::DECIMAL),
  ('Club House', 'Air-conditioned club house with indoor games', 60, 200::DECIMAL),
  ('Tennis Court', 'Professional grade tennis court with floodlights', 4, 150::DECIMAL),
  ('Playground', 'Children playground with modern equipment', 30, 0::DECIMAL),
  ('Library', 'Community library with reading room and WiFi', 20, 0::DECIMAL)
) AS v(name, description, max_capacity, price_per_slot)
WHERE NOT EXISTS (SELECT 1 FROM public.facilities LIMIT 1);

-- 4. FIX: Re-generate facility slots for next 14 days (only if empty)
DO $$
DECLARE
  f_id UUID;
  d DATE;
  slot TEXT;
  slots TEXT[] := ARRAY['06:00-07:00','07:00-08:00','08:00-09:00','09:00-10:00','10:00-11:00','11:00-12:00','12:00-13:00','14:00-15:00','15:00-16:00','16:00-17:00','17:00-18:00','18:00-19:00','19:00-20:00','20:00-21:00'];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.facility_slots LIMIT 1) THEN
    FOR f_id IN SELECT id FROM public.facilities LOOP
      FOR d IN SELECT generate_series(CURRENT_DATE, CURRENT_DATE + 13, '1 day'::interval)::DATE LOOP
        FOREACH slot IN ARRAY slots LOOP
          INSERT INTO public.facility_slots (facility_id, slot_date, slot_time, is_available)
          VALUES (f_id, d, slot, TRUE);
        END LOOP;
      END LOOP;
    END LOOP;
  END IF;
END $$;

-- 5. FIX: RLS policies for owner approval (safe to re-run)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Owners can view tenant complaints') THEN
    EXECUTE 'CREATE POLICY "Owners can view tenant complaints" ON public.complaints FOR SELECT USING (owner_id = auth.uid())';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Owners can update tenant complaints') THEN
    EXECUTE 'CREATE POLICY "Owners can update tenant complaints" ON public.complaints FOR UPDATE USING (owner_id = auth.uid())';
  END IF;
END $$;

-- 6. VERIFY: Show current state
SELECT 'Facilities: ' || COUNT(*) FROM public.facilities
UNION ALL
SELECT 'Facility Slots: ' || COUNT(*) FROM public.facility_slots
UNION ALL
SELECT 'Notices: ' || COUNT(*) FROM public.notices
UNION ALL
SELECT 'Profiles: ' || COUNT(*) FROM public.profiles;
