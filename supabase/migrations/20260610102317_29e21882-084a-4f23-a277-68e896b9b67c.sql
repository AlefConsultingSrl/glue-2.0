
-- 1) Rename old enum value and add new one
ALTER TYPE public.app_role RENAME VALUE 'admin' TO 'super_admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'sub_admin';

-- 2) Helper functions (use ::text comparison to avoid same-tx enum limitation)
CREATE OR REPLACE FUNCTION public.is_super_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role::text = 'super_admin')
$$;

CREATE OR REPLACE FUNCTION public.is_sub_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role::text = 'sub_admin')
$$;

CREATE OR REPLACE FUNCTION public.is_any_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role::text IN ('super_admin','sub_admin'))
$$;

CREATE OR REPLACE FUNCTION public.owns_survey(_uid uuid, _survey_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.surveys WHERE id = _survey_id AND creator_id = _uid)
$$;

-- 3) SURVEYS policies
DROP POLICY IF EXISTS "Admins can delete surveys" ON public.surveys;
DROP POLICY IF EXISTS "Admins can insert surveys" ON public.surveys;
DROP POLICY IF EXISTS "Admins can update surveys" ON public.surveys;
DROP POLICY IF EXISTS "Everyone can view active surveys" ON public.surveys;

CREATE POLICY "View surveys" ON public.surveys FOR SELECT TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR creator_id = auth.uid()
  OR is_active = true
);

CREATE POLICY "Insert surveys" ON public.surveys FOR INSERT TO authenticated
WITH CHECK (
  (public.is_super_admin(auth.uid()) OR public.is_sub_admin(auth.uid()))
  AND creator_id = auth.uid()
);

CREATE POLICY "Update surveys" ON public.surveys FOR UPDATE TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND creator_id = auth.uid())
);

CREATE POLICY "Delete surveys" ON public.surveys FOR DELETE TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND creator_id = auth.uid())
);

-- 4) SURVEY_RESPONSES policies
DROP POLICY IF EXISTS "Admins can view all responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Users can insert own responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Users can view own responses" ON public.survey_responses;

CREATE POLICY "Insert own responses" ON public.survey_responses FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "View responses" ON public.survey_responses FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

-- 5) SURVEY_ANALYSES policies
DROP POLICY IF EXISTS "Admins can manage analyses" ON public.survey_analyses;

CREATE POLICY "View analyses" ON public.survey_analyses FOR SELECT TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

CREATE POLICY "Insert analyses" ON public.survey_analyses FOR INSERT TO authenticated
WITH CHECK (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

CREATE POLICY "Update analyses" ON public.survey_analyses FOR UPDATE TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

CREATE POLICY "Delete analyses" ON public.survey_analyses FOR DELETE TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

-- 6) SURVEY_REPORTS policies
DROP POLICY IF EXISTS "Admins can delete reports" ON public.survey_reports;
DROP POLICY IF EXISTS "Admins can insert reports" ON public.survey_reports;
DROP POLICY IF EXISTS "Admins can view all reports" ON public.survey_reports;

CREATE POLICY "View reports" ON public.survey_reports FOR SELECT TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

CREATE POLICY "Insert reports" ON public.survey_reports FOR INSERT TO authenticated
WITH CHECK (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);

CREATE POLICY "Delete reports" ON public.survey_reports FOR DELETE TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR (public.is_sub_admin(auth.uid()) AND public.owns_survey(auth.uid(), survey_id))
);
