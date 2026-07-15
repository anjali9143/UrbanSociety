-- ============================================
-- Migration 005: Booking Flow Overhaul
-- Adds: pending_admin, pending_payment statuses
-- Adds: payment_id link to payments table
-- Adds: RLS for resident booking updates
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Update bookings status CHECK constraint to include new statuses
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending_admin', 'confirmed', 'pending_payment', 'cancelled', 'completed'));

-- 2. Add payment_id column to link booking to its payment record
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_id UUID REFERENCES public.payments(id);

-- 3. Migrate existing 'confirmed' bookings with past dates to 'completed'
UPDATE public.bookings
SET status = 'completed'
WHERE status = 'confirmed' AND booking_date < CURRENT_DATE;

-- 4. RLS: Allow residents to update their own bookings (for cancellation)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can update own bookings') THEN
    EXECUTE 'CREATE POLICY "Users can update own bookings" ON public.bookings FOR UPDATE USING (auth.uid() = user_id)';
  END IF;
END $$;

-- 5. Ensure payments table allows admin updates
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins can update payments') THEN
    EXECUTE 'CREATE POLICY "Admins can update payments" ON public.payments FOR UPDATE USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = ''admin''))';
  END IF;
END $$;

-- 6. Add booking_id column to payments for reverse lookup
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS booking_id UUID REFERENCES public.bookings(id);

-- 7. Update payments type CHECK to ensure 'booking' is allowed (already exists in schema but being safe)
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_type_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_type_check
  CHECK (type IN ('maintenance', 'booking', 'repair'));
