import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import GlueMark from "@/components/GlueMark";

const Auth = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);

  const [adminForm, setAdminForm] = useState({ email: "", password: "" });
  const [surveyCode, setSurveyCode] = useState("");
  const [optionalEmail, setOptionalEmail] = useState("");

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: adminForm.email,
        password: adminForm.password,
      });
      if (error) throw error;
      toast.success(t("toast.loginSuccess"));
      navigate("/dashboard");
    } catch (error: any) {
      toast.error(error.message || t("toast.genericError"));
    } finally {
      setLoading(false);
    }
  };

  const fetchGuestIp = async (): Promise<string> => {
    try {
      const res = await fetch("https://api.ipify.org?format=json");
      const json = await res.json();
      return json?.ip || "unknown";
    } catch {
      return "unknown";
    }
  };

  const handleCodeAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = surveyCode.trim().toUpperCase();
    const email = optionalEmail.trim().toLowerCase();
    if (!code) {
      toast.error(t("auth.codeRequired", "Inserisci un codice survey"));
      return;
    }
    setLoading(true);
    try {
      // Sign out any previous session so the label is consistent for this access
      await supabase.auth.signOut();

      let uid: string | undefined;
      let label: string;

      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      uid = data.user?.id;

      if (email) {
        label = email;
      } else {
        const ip = await fetchGuestIp();
        label = `guest - ${ip}`;
      }

      const { data: survey, error: sErr } = await supabase
        .from("surveys")
        .select("id, code, is_active, is_frozen")
        .eq("code", code)
        .eq("is_active", true)
        .eq("is_frozen", false)
        .maybeSingle();

      if (sErr || !survey) {
        toast.error(t("auth.codeNotFound", "Codice non valido o survey non disponibile"));
        await supabase.auth.signOut();
        return;
      }

      if (uid) {
        const key = `glue_unlocked_surveys_${uid}`;
        try {
          const raw = localStorage.getItem(key);
          const arr: string[] = raw ? JSON.parse(raw) : [];
          if (!arr.includes(survey.id)) arr.push(survey.id);
          localStorage.setItem(key, JSON.stringify(arr));
        } catch {
          localStorage.setItem(key, JSON.stringify([survey.id]));
        }
        localStorage.setItem(`glue_respondent_label_${uid}`, label);
      }

      toast.success(t("auth.codeUnlocked", "Survey sbloccata"));
      navigate(`/survey/${survey.id}`, { replace: true });
    } catch (error: any) {
      toast.error(error.message || t("toast.genericError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center p-6">
      <div className="absolute right-6 top-8 z-20 sm:right-10">
        <LanguageSwitcher />
      </div>
      <Card className="z-10 w-full max-w-sm border-border bg-card shadow-none">
        <CardHeader className="space-y-4 pb-2">
          <GlueMark subtitle={t("auth.subtitle")} />
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="code" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="code">{t("auth.tabCode", "Codice Survey")}</TabsTrigger>
              <TabsTrigger value="admin">{t("auth.tabAdmin")}</TabsTrigger>
            </TabsList>

            <TabsContent value="code" className="space-y-4 mt-4">
              <p className="text-sm text-muted-foreground text-center">
                {t("auth.codeHint", "Inserisci il codice della survey per accedere senza registrazione")}
              </p>
              <form onSubmit={handleCodeAccess} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="surveyCode">{t("auth.codeLabel", "Codice Survey")}</Label>
                  <Input
                    id="surveyCode"
                    type="text"
                    placeholder={t("auth.codePlaceholder", "Es. ABC123")}
                    value={surveyCode}
                    onChange={(e) => setSurveyCode(e.target.value.toUpperCase())}
                    required
                    className="font-mono uppercase"
                    maxLength={12}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="optionalEmail">
                    {t("auth.optionalEmailLabel", "Email (facoltativo)")}
                  </Label>
                  <Input
                    id="optionalEmail"
                    type="email"
                    placeholder={t("auth.emailPlaceholder")}
                    value={optionalEmail}
                    onChange={(e) => setOptionalEmail(e.target.value)}
                   
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("auth.optionalEmailHint", "Se non inserita, la risposta verrà registrata come ospite.")}
                  </p>
                </div>
                <Button type="submit" className="w-full" variant="hero" disabled={loading}>
                  {loading ? t("auth.loading") : t("auth.accessSurvey", "Accedi alla survey")}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="admin" className="space-y-4 mt-4">
              <p className="text-sm text-muted-foreground text-center">{t("auth.adminHint")}</p>
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="adminEmail">{t("auth.email")}</Label>
                  <Input id="adminEmail" type="email" placeholder={t("auth.adminEmailPlaceholder")} value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="adminPassword">{t("auth.password")}</Label>
                  <Input id="adminPassword" type="password" placeholder="••••••••" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} required minLength={6} />
                </div>
                <Button type="submit" className="w-full" variant="hero" disabled={loading}>
                  {loading ? t("auth.loading") : t("auth.login")}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
