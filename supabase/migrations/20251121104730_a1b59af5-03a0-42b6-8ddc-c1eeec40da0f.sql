-- Create storage bucket for survey reports
INSERT INTO storage.buckets (id, name, public) 
VALUES ('survey-reports', 'survey-reports', false);

-- Create table to track survey reports
CREATE TABLE public.survey_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  survey_id UUID NOT NULL REFERENCES public.surveys(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.survey_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies for survey_reports table
CREATE POLICY "Admins can view all reports"
  ON public.survey_reports
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert reports"
  ON public.survey_reports
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete reports"
  ON public.survey_reports
  FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Storage policies for survey-reports bucket
CREATE POLICY "Admins can view report files"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'survey-reports' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can upload report files"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'survey-reports' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete report files"
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'survey-reports' AND has_role(auth.uid(), 'admin'::app_role));