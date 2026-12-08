import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { User, FileText, ClipboardList } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";
import { isAdminRole, readPlatformRole } from "@/lib/platformRole";

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/"); return; }
      setUser(session.user);
      const userIsAdmin = isAdminRole(await readPlatformRole(session.user.id));
      setIsAdmin(userIsAdmin);
      if (!userIsAdmin) { navigate(getStandaloneSurveyPath(session.user.id), { replace: true }); return; }
      setLoading(false);
    };
    checkAuth();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') navigate("/");
      else if (session) setUser(session.user);
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              {t("dashboard.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("dashboard.welcome", { email: user?.email })}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card className="cursor-pointer border-border shadow-none transition-colors hover:border-white/40" onClick={() => navigate("/profile")}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-white/5"><User className="h-6 w-6 text-foreground" /></div>
                  <div>
                    <CardTitle>{t("dashboard.profileTitle")}</CardTitle>
                    <CardDescription>{t("dashboard.profileDesc")}</CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {isAdmin && (
              <>
                <Card className="cursor-pointer border-border shadow-none transition-colors hover:border-white/40" onClick={() => navigate("/surveys-admin")}>
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-white/5"><FileText className="h-6 w-6 text-foreground" /></div>
                      <div>
                        <CardTitle>{t("dashboard.surveysAdminTitle")}</CardTitle>
                        <CardDescription>{t("dashboard.surveysAdminDesc")}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </>
            )}

            <Card className="cursor-pointer border-border shadow-none transition-colors hover:border-white/40" onClick={() => navigate("/surveys")}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-white/5"><ClipboardList className="h-6 w-6 text-foreground" /></div>
                  <div>
                    <CardTitle>{t("dashboard.fillTitle")}</CardTitle>
                    <CardDescription>{t("dashboard.fillDesc")}</CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
