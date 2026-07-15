-- ============================================
-- Migration 002: Tenant → Owner Approval Flow
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Drop and re-create the status CHECK constraint to include 'pending_owner'
ALTER TABLE public.complaints DROP CONSTRAINT IF EXISTS complaints_status_check;
ALTER TABLE public.complaints ADD CONSTRAINT complaints_status_check 
  CHECK (status IN ('pending', 'pending_owner', 'in-progress', 'resolved', 'rejected'));

-- 2. Add owner_id column (the flat owner who needs to approve tenant complaints)
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES public.profiles(id);

-- 3. RLS: Owners can view complaints assigned to them for approval
CREATE POLICY "Owners can view tenant complaints" ON public.complaints 
  FOR SELECT 
  USING (owner_id = auth.uid());

-- 4. RLS: Owners can update complaints assigned to them (approve/reject)
CREATE POLICY "Owners can update tenant complaints" ON public.complaints 
  FOR UPDATE 
  USING (owner_id = auth.uid());
