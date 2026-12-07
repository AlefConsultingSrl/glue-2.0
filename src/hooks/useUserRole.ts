import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isAdminRole, readPlatformRole, type PlatformRole } from "@/lib/platformRole";

export const useUserRole = () => {
  const [role, setRole] = useState<PlatformRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const apply = (nextUserId: string | null) => {
      if (!active) return;
      if (!nextUserId) {
        setUserId(null);
        setRole(null);
        setLoading(false);
        return;
      }
      setUserId(nextUserId);
      void readPlatformRole(nextUserId).then((nextRole) => {
        if (!active) return;
        setRole(nextRole);
        setLoading(false);
      });
    };

    void supabase.auth.getSession().then(({ data }) => {
      apply(data.session?.user.id ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => apply(session?.user.id ?? null), 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isSuperAdmin = role === "super_admin";
  const isSubAdmin = role === "sub_admin";
  const isAnyAdmin = isAdminRole(role);
  const isAdmin = isAnyAdmin;

  return { role, isAdmin, isSuperAdmin, isSubAdmin, isAnyAdmin, loading, userId };
};
