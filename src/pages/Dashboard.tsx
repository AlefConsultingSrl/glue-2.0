import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Users, FileText, ClipboardList } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/auth"); return; }
      setUser(session.user);
      const { data: roles } = await supabase
        .from('user_roles').select('role').eq('user_id', session.user.id).in('role', ['super_admin', 'sub_admin']);
      const userIsAdmin = !!(roles && roles.length > 0);
      setIsAdmin(userIsAdmin);
      if (!userIsAdmin) { navigate(getStandaloneSurveyPath(session.user.id), { replace: true }); return; }
      setLoading(false);
    };
    checkAuth();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') navigate("/auth");
      else if (session) setUser(session.user);
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-primary animate-pulse">GLUE</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-background">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              {t("dashboard.title")}
            </h1>
            <p className="text-muted-foreground text-lg">
              {t("dashboard.welcome", { email: user?.email })}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card className="cursor-pointer hover:shadow-[var(--shadow-medium)] transition-all duration-300 border-2 hover:border-primary" onClick={() => navigate("/profile")}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-primary/10"><User className="h-6 w-6 text-primary" /></div>
                  <div>
                    <CardTitle>{t("dashboard.profileTitle")}</CardTitle>
                    <CardDescription>{t("dashboard.profileDesc")}</CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {isAdmin && (
              <>
                <Card className="cursor-pointer hover:shadow-[var(--shadow-medium)] transition-all duration-300 border-2 hover:border-primary" onClick={() => navigate("/users")}>
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-lg bg-secondary/10"><Users className="h-6 w-6 text-secondary" /></div>
                      <div>
                        <CardTitle>{t("dashboard.usersTitle")}</CardTitle>
                        <CardDescription>{t("dashboard.usersDesc")}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>

                <Card className="cursor-pointer hover:shadow-[var(--shadow-medium)] transition-all duration-300 border-2 hover:border-primary" onClick={() => navigate("/surveys-admin")}>
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-lg bg-accent/10"><FileText className="h-6 w-6 text-accent" /></div>
                      <div>
                        <CardTitle>{t("dashboard.surveysAdminTitle")}</CardTitle>
                        <CardDescription>{t("dashboard.surveysAdminDesc")}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </>
            )}

            <Card className="cursor-pointer hover:shadow-[var(--shadow-medium)] transition-all duration-300 border-2 hover:border-primary" onClick={() => navigate("/surveys")}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-primary/10"><ClipboardList className="h-6 w-6 text-primary" /></div>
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
