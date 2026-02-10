
-- Add ON DELETE CASCADE to profiles
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_id_fkey
  FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Add ON DELETE CASCADE to user_roles
ALTER TABLE public.user_roles
  DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Add ON DELETE CASCADE to survey_responses
ALTER TABLE public.survey_responses
  DROP CONSTRAINT IF EXISTS survey_responses_user_id_fkey;
ALTER TABLE public.survey_responses
  ADD CONSTRAINT survey_responses_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
