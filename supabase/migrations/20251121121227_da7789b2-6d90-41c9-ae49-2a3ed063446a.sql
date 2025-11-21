-- Fix profiles table RLS policy to protect user privacy
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

-- Create a proper policy that only allows users to view their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
USING (auth.uid() = id);

-- Admins should still be able to view all profiles
CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Note: First admin should be assigned manually after this migration
-- Example: INSERT INTO public.user_roles (user_id, role) VALUES ('your-user-uuid', 'admin');