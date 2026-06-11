import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const USER_DEFAULT_PASSWORD = "glue_user_default_2024!";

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

  const signInOrUpWithEmail = async (email: string) => {
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: USER_DEFAULT_PASSWORD,
    });
    if (signInError) {
      if (signInError.message.includes("Invalid login credentials")) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password: USER_DEFAULT_PASSWORD,
        });
        if (signUpError) throw signUpError;
        const { error: retryError } = await supabase.auth.signInWithPassword({
          email,
          password: USER_DEFAULT_PASSWORD,
        });
        if (retryError) throw retryError;
      } else {
        throw signInError;
      }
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

      if (email) {
        await signInOrUpWithEmail(email);
        const { data: { user } } = await supabase.auth.getUser();
        uid = user?.id;
        label = email;
      } else {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
        uid = data.user?.id;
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
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/30 to-background px-4">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <Card className="w-full max-w-md shadow-[var(--shadow-medium)] border-2">
        <CardHeader className="space-y-1">
          <div className="text-center mb-6">
            <img alt="GLUE Logo" className="h-24 w-auto mx-auto mb-4" src="/lovable-uploads/bb023357-2daa-4629-a4d9-defb3800882d.png" />
          </div>
          <CardTitle className="text-2xl text-center">{t("auth.title")}</CardTitle>
          <CardDescription className="text-center">{t("auth.subtitle")}</CardDescription>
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
                    className="border-2 font-mono uppercase"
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
                    className="border-2"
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
                  <Input id="adminEmail" type="email" placeholder={t("auth.adminEmailPlaceholder")} value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} required className="border-2" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="adminPassword">{t("auth.password")}</Label>
                  <Input id="adminPassword" type="password" placeholder="••••••••" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} required minLength={6} className="border-2" />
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
