import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Role = "super_admin" | "sub_admin" | "user" | null;

export const useUserRole = () => {
  const [role, setRole] = useState<Role>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkRole = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: roles } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id);

        const rolesList = (roles || []).map((r) => r.role as string);
        if (rolesList.includes("super_admin")) setRole("super_admin");
        else if (rolesList.includes("sub_admin")) setRole("sub_admin");
        else setRole("user");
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
  const isAnyAdmin = isSuperAdmin || isSubAdmin;

  // Backwards compatibility
  const isAdmin = isAnyAdmin;

  return { role, isAdmin, isSuperAdmin, isSubAdmin, isAnyAdmin, loading, userId };
};
