
ALTER TABLE public.surveys ADD COLUMN IF NOT EXISTS code TEXT;

CREATE OR REPLACE FUNCTION public.generate_survey_code()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result TEXT;
  i INT;
  exists_count INT;
BEGIN
  LOOP
    result := '';
    FOR i IN 1..6 LOOP
      result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    END LOOP;
    SELECT count(*) INTO exists_count FROM public.surveys WHERE code = result;
    EXIT WHEN exists_count = 0;
  END LOOP;
  RETURN result;
END;
$$;

UPDATE public.surveys SET code = public.generate_survey_code() WHERE code IS NULL;

ALTER TABLE public.surveys ALTER COLUMN code SET NOT NULL;
ALTER TABLE public.surveys ADD CONSTRAINT surveys_code_unique UNIQUE (code);

CREATE OR REPLACE FUNCTION public.set_survey_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := public.generate_survey_code();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS surveys_set_code ON public.surveys;
CREATE TRIGGER surveys_set_code
BEFORE INSERT ON public.surveys
FOR EACH ROW EXECUTE FUNCTION public.set_survey_code();
