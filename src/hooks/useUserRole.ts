import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isAdminRole, readPlatformRole, type PlatformRole } from "@/lib/platformRole";

export const useUserRole = () => {
  const [role, setRole] = useState<PlatformRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkRole = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setRole(await readPlatformRole(user.id));
      } else {
        setRole(null);
      }
      setLoading(false);
    };

    checkRole();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkRole();
    });

    return () => subscription.unsubscribe();
  }, []);

  const isSuperAdmin = role === "super_admin";
  const isSubAdmin = role === "sub_admin";
  const isAnyAdmin = isAdminRole(role);
  const isAdmin = isAnyAdmin;

  return { role, isAdmin, isSuperAdmin, isSubAdmin, isAnyAdmin, loading, userId };
};
