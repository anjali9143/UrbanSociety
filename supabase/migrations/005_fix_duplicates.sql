-- ============================================
-- FIX: Duplicate slots & double bookings
-- Run in Supabase SQL Editor
-- ============================================

-- 1. Remove duplicate facility_slots (keep only one per facility+date+time)
DELETE FROM public.facility_slots a
USING public.facility_slots b
WHERE a.id > b.id
  AND a.facility_id = b.facility_id
  AND a.slot_date = b.slot_date
  AND a.slot_time = b.slot_time;

-- 2. Add unique constraint to prevent future duplicates
ALTER TABLE public.facility_slots 
  DROP CONSTRAINT IF EXISTS facility_slots_unique;
ALTER TABLE public.facility_slots 
  ADD CONSTRAINT facility_slots_unique UNIQUE (facility_id, slot_date, slot_time);

-- 3. Remove duplicate bookings (keep only the first one per user+slot)
DELETE FROM public.bookings a
USING public.bookings b
WHERE a.id > b.id
  AND a.user_id = b.user_id
  AND a.slot_id = b.slot_id
  AND a.booking_date = b.booking_date;

-- 4. Verify
SELECT 'Slots: ' || COUNT(*) FROM public.facility_slots
UNION ALL
SELECT 'Bookings: ' || COUNT(*) FROM public.bookings;
