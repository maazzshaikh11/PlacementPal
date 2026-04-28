-- Create topic_resources table for comprehensive resource management
CREATE TABLE IF NOT EXISTS public.topic_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id uuid REFERENCES public.assessment_tracks(id) ON DELETE CASCADE NOT NULL,
  domain text NOT NULL,
  week integer,
  topic text NOT NULL UNIQUE,
  videos jsonb DEFAULT '[]'::jsonb,
  articles jsonb DEFAULT '[]'::jsonb,
  problems jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_topic_resources_track_id ON public.topic_resources(track_id);
CREATE INDEX IF NOT EXISTS idx_topic_resources_domain_week ON public.topic_resources(domain, week);
CREATE INDEX IF NOT EXISTS idx_topic_resources_topic ON public.topic_resources(topic);
CREATE INDEX IF NOT EXISTS idx_topic_resources_domain ON public.topic_resources(domain);

-- Enable RLS
ALTER TABLE public.topic_resources ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Anyone can read topic resources"
ON public.topic_resources FOR SELECT USING (true);

-- Service role can manage
CREATE POLICY "Service role can manage topic resources"
ON public.topic_resources FOR ALL USING (auth.role() = 'service_role');

-- Modify assessment_results to use track_id instead of track text
ALTER TABLE public.assessment_results 
ADD COLUMN IF NOT EXISTS track_id uuid REFERENCES public.assessment_tracks(id);

-- Create index on track_id for performance
CREATE INDEX IF NOT EXISTS idx_assessment_results_track_id ON public.assessment_results(track_id);

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_topic_resources_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_topic_resources_updated_at
  BEFORE UPDATE ON public.topic_resources
  FOR EACH ROW EXECUTE FUNCTION public.update_topic_resources_timestamp();

-- Helper function to get resources by topic
CREATE OR REPLACE FUNCTION public.get_resources_by_topic(topic_name text)
RETURNS TABLE (
  id uuid,
  domain text,
  week integer,
  topic text,
  videos jsonb,
  articles jsonb,
  problems jsonb
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    tr.id,
    tr.domain,
    tr.week,
    tr.topic,
    tr.videos,
    tr.articles,
    tr.problems
  FROM public.topic_resources tr
  WHERE LOWER(tr.topic) = LOWER(topic_name)
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Helper function to get resources by domain and week
CREATE OR REPLACE FUNCTION public.get_resources_by_domain_week(domain_name text, week_num integer)
RETURNS TABLE (
  id uuid,
  domain text,
  week integer,
  topic text,
  videos jsonb,
  articles jsonb,
  problems jsonb
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    tr.id,
    tr.domain,
    tr.week,
    tr.topic,
    tr.videos,
    tr.articles,
    tr.problems
  FROM public.topic_resources tr
  WHERE LOWER(tr.domain) = LOWER(domain_name)
    AND tr.week = week_num
  ORDER BY tr.topic;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
