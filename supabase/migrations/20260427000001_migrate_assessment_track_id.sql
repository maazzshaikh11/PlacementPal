-- OPTIONAL: Migrate assessment_results from track TEXT to track_id UUID
-- Only run this if you want to normalize the schema
-- This is not strictly required but recommended for data integrity

-- Step 1: Add track_id column to assessment_results (already done in main migration)
-- ALTER TABLE public.assessment_results 
-- ADD COLUMN IF NOT EXISTS track_id uuid REFERENCES public.assessment_tracks(id);

-- Step 2: Populate track_id from existing track names
UPDATE public.assessment_results ar
SET track_id = at.id
FROM public.assessment_tracks at
WHERE ar.track = at.name;

-- Step 3: Verify data was populated
SELECT COUNT(*) as total_records,
       COUNT(ar.track_id) as populated_ids,
       COUNT(ar.track) as track_names
FROM public.assessment_results ar;

-- Step 4: (Optional) Drop old track column after verification
-- ALTER TABLE public.assessment_results DROP COLUMN track;

-- Step 5: Add index if not exists
CREATE INDEX IF NOT EXISTS idx_assessment_results_track_id ON public.assessment_results(track_id);

-- Step 6: Update RLS policy to work with new structure
-- The existing policies should still work since RLS is permissive

-- Cleanup: Clear old cache entries (optional)
DELETE FROM public.cached_assessments WHERE created_at < now() - interval '7 days';

-- Verify migration
SELECT 
  ar.id,
  ar.student_username,
  at.name as track_name,
  ar.track_id,
  ar.level,
  ar.created_at
FROM public.assessment_results ar
LEFT JOIN public.assessment_tracks at ON ar.track_id = at.id
LIMIT 10;
