import { supabase } from "@/integrations/supabase/client";

export type PlatformRole = "super_admin" | "sub_admin" | "user";

export async function readPlatformRole(userId: string): Promise<PlatformRole | null> {
  const { data } = await supabase
    .schema("platform")
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (data?.role === "super_admin" || data?.role === "sub_admin" || data?.role === "user") {
    return data.role;
  }
  return null;
}

export function isAdminRole(role: PlatformRole | null): boolean {
  return role === "super_admin" || role === "sub_admin";
}
