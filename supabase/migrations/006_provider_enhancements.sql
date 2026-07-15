-- ============================================
-- SERVICE PROVIDER ENHANCEMENTS
-- Run in Supabase SQL Editor
-- ============================================

-- 1. Seed repair categories into service_providers if not present
-- (The two providers the user created should already exist)

-- 2. Add repair_type column to complaints if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'complaints' AND column_name = 'repair_type') THEN
    ALTER TABLE public.complaints ADD COLUMN repair_type TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'complaints' AND column_name = 'assigned_provider_id') THEN
    ALTER TABLE public.complaints ADD COLUMN assigned_provider_id UUID REFERENCES public.service_providers(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'complaints' AND column_name = 'repair_cost') THEN
    ALTER TABLE public.complaints ADD COLUMN repair_cost NUMERIC DEFAULT 0;
  END IF;
END $$;

-- 3. Add admin_verified column to jobs
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'jobs' AND column_name = 'admin_verified') THEN
    ALTER TABLE public.jobs ADD COLUMN admin_verified BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- 4. Update jobs status constraint to include 'verified'
ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS jobs_status_check;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_status_check 
  CHECK (status IN ('offered', 'accepted', 'in-progress', 'completed', 'verified', 'rejected'));

-- 5. RLS: Admin can insert jobs (assign work)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins can insert jobs') THEN
    EXECUTE 'CREATE POLICY "Admins can insert jobs" ON public.jobs FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = ''admin''))';
  END IF;
END $$;

-- 6. RLS: Residents can view jobs linked to their complaints
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Residents can view own complaint jobs') THEN
    EXECUTE 'CREATE POLICY "Residents can view own complaint jobs" ON public.jobs FOR SELECT USING (EXISTS (SELECT 1 FROM public.complaints WHERE id = complaint_id AND user_id = auth.uid()))';
  END IF;
END $$;

-- 7. RLS: Admin can update service_providers
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins can update providers') THEN
    EXECUTE 'CREATE POLICY "Admins can update providers" ON public.service_providers FOR UPDATE USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = ''admin''))';
  END IF;
END $$;

-- 8. RLS: Residents can insert reviews
-- Already exists from initial schema

-- Verify
SELECT 'Migration 006 complete' as result;
