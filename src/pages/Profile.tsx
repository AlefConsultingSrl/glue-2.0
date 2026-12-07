import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";
import { isAdminRole, readPlatformRole } from "@/lib/platformRole";

const Profile = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({ full_name: "", email: "" });

  useEffect(() => {
    const loadProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/"); return; }
      if (!isAdminRole(await readPlatformRole(session.user.id))) { navigate(getStandaloneSurveyPath(session.user.id), { replace: true }); return; }
      const { data } = await supabase.schema("platform").from("profiles").select("first_name, last_name, email").eq("id", session.user.id).maybeSingle();
      if (data) {
        const fullName = [data.first_name, data.last_name].filter(Boolean).join(" ");
        setProfile({ full_name: fullName, email: data.email || "" });
      }
      setLoading(false);
    };
    loadProfile();
  }, [navigate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t("toast.notAuthenticated"));
      const [firstName, ...rest] = profile.full_name.trim().split(/\s+/);
      const { error } = await supabase.schema("platform").from("profiles").update({
        first_name: firstName || null,
        last_name: rest.join(" ") || null,
      }).eq("id", user.id);
      if (error) throw error;
      toast.success(t("toast.profileUpdated"));
    } catch (error: any) {
      toast.error(error.message || t("toast.profileUpdateError"));
    } finally {
      setSaving(false);
    }
  };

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
        <div className="max-w-2xl mx-auto space-y-6">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            {t("profile.title")}
          </h1>

          <Card className="border-2 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <CardTitle>{t("profile.personalInfo")}</CardTitle>
              <CardDescription>{t("profile.personalInfoDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="full_name">{t("profile.fullName")}</Label>
                  <Input id="full_name" type="text" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} className="border-2" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">{t("profile.email")}</Label>
                  <Input id="email" type="email" value={profile.email} readOnly className="border-2" />
                </div>
                <Button type="submit" variant="hero" disabled={saving} className="w-full">
                  {saving ? t("common.saving") : t("profile.saveChanges")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Profile;
