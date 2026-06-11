import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import logoGlue from "@/assets/logo-glue.png";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";

const Index = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: roles } = await supabase
          .from('user_roles').select('role').eq('user_id', session.user.id).in('role', ['super_admin', 'sub_admin']);
        navigate(roles && roles.length > 0 ? "/dashboard" : getStandaloneSurveyPath(session.user.id), { replace: true });
      } else {
        setLoading(false);
      }
    };
    checkSession();
  }, [navigate]);
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <img src={logoGlue} alt="GLUE Logo" className="h-16 w-auto mx-auto animate-pulse" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-background via-muted/30 to-background px-4">
      <div className="text-center space-y-8 max-w-2xl animate-in fade-in duration-700">
        <div className="space-y-4">
          <img alt="GLUE Logo" className="h-32 md:h-40 w-auto mx-auto mb-4" src="/lovable-uploads/7ab592d3-102e-4264-81c1-b41e26adb13f.png" />
          <h1 className="text-7xl md:text-8xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
            GLUE
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground font-medium tracking-wide">
            {t("index.tagline")}
          </p>
        </div>

        <div className="pt-8">
          <Button variant="hero" size="lg" onClick={() => navigate("/auth")} className="text-lg px-12 py-6 h-auto rounded-2xl">
            {t("index.start")}
          </Button>
        </div>
      </div>
    </div>
  );
};
export default Index;
