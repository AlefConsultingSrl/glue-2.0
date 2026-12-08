import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";
import { isAdminRole, readPlatformRole } from "@/lib/platformRole";
import GlueMark from "@/components/GlueMark";

const Index = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setLoading(false);
        return;
      }
      const role = await readPlatformRole(session.user.id);
      const path = isAdminRole(role) ? "/dashboard" : getStandaloneSurveyPath(session.user.id);
      if (path === window.location.pathname) {
        setLoading(false);
        return;
      }
      navigate(path, { replace: true });
    };
    checkSession();
  }, [navigate]);
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6">
      <GlueMark subtitle={t("index.tagline")} />
    </div>
  );
};
export default Index;
