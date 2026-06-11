import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { surveyResponsesSchema, validateResponseCount } from "@/lib/surveyValidation";

const SurveyStandalone = () => {
  const navigate = useNavigate();
  const { surveyId } = useParams();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [survey, setSurvey] = useState<any>(null);
  const [responses, setResponses] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;

    const loadSurvey = async () => {
      if (!surveyId) {
        navigate("/auth", { replace: true });
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        navigate("/auth", { replace: true });
        return;
      }

      const unlockedIds = getUnlockedIds(session.user.id);
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .in("role", ["super_admin", "sub_admin"]);
      const isAdmin = !!roles?.length;

      if (!isAdmin && !unlockedIds.includes(surveyId)) {
        await supabase.auth.signOut();
        navigate("/auth", { replace: true });
        return;
      }

      const { data, error } = await supabase
        .from("surveys")
        .select("*")
        .eq("id", surveyId)
        .eq("is_active", true)
        .eq("is_frozen", false)
        .maybeSingle();

      if (error || !data) {
        toast.error(t("auth.codeNotFound", "Codice non valido o survey non disponibile"));
        await supabase.auth.signOut();
        navigate("/auth", { replace: true });
        return;
      }

      if (mounted) {
        const questions = (data.questions as string[]) || [];
        setSurvey(data);
        setResponses(new Array(questions.length).fill(""));
        setLoading(false);
      }
    };

    loadSurvey();
    return () => { mounted = false; };
  }, [navigate, surveyId, t]);

  const getUnlockedIds = (uid: string): string[] => {
    try {
      const raw = localStorage.getItem(`glue_unlocked_surveys_${uid}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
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

  const isCurrentUserAdmin = async (uid: string): Promise<boolean> => {
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .in("role", ["super_admin", "sub_admin"]);
    return !!roles?.length;
  };

  const kickUser = async (uid: string) => {
    try {
      const remaining = getUnlockedIds(uid).filter((id) => id !== surveyId);
      localStorage.setItem(`glue_unlocked_surveys_${uid}`, JSON.stringify(remaining));
      localStorage.removeItem(`glue_respondent_label_${uid}`);
    } catch {
      localStorage.removeItem(`glue_unlocked_surveys_${uid}`);
      localStorage.removeItem(`glue_respondent_label_${uid}`);
    }
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  };

  const submitResponse = async () => {
    if (!survey) return;

    try {
      surveyResponsesSchema.parse(responses);
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || t("validation.responseError");
      toast.error(errorMessage);
      return;
    }

    const questionCount = (survey.questions as string[]).length;
    const countValidation = validateResponseCount(responses, questionCount);
    if (!countValidation.valid) {
      toast.error(countValidation.error!);
      return;
    }

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t("toast.notAuthenticated"));

      let respondentLabel = localStorage.getItem(`glue_respondent_label_${user.id}`) || null;
      if (!respondentLabel) {
        respondentLabel = user.email || `guest - ${await fetchGuestIp()}`;
      }

      const { error } = await supabase.from("survey_responses").insert({
        survey_id: survey.id,
        user_id: user.id,
        responses,
        respondent_label: respondentLabel,
      } as any);

      if (error) throw error;
      toast.success(t("toast.responsesSent"));
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", ["super_admin", "sub_admin"]);
      if (roles?.length) navigate("/surveys", { replace: true });
      else await kickUser(user.id);
    } catch (error: any) {
      const { data: { user } } = await supabase.auth.getUser();
      if (error.code === "23505") {
        toast.error(t("toast.alreadyAnswered"));
        if (user) {
          if (await isCurrentUserAdmin(user.id)) navigate("/surveys", { replace: true });
          else await kickUser(user.id);
        }
      } else {
        toast.error(error.message || t("toast.responseError"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/20 to-background">
        <h1 className="text-4xl font-bold text-primary animate-pulse">GLUE</h1>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-background px-4 py-6">
      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 pt-10">
        <div className="text-center">
          <img alt="GLUE Logo" className="mx-auto mb-4 h-20 w-auto" src="/lovable-uploads/bb023357-2daa-4629-a4d9-defb3800882d.png" />
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            {survey?.title}
          </h1>
        </div>

        <Card className="border-2 shadow-[var(--shadow-medium)]">
          <CardHeader>
            <CardTitle>{t("surveys.title")}</CardTitle>
            <CardDescription>{t("surveys.dialogDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {survey?.questions && (survey.questions as string[]).map((question: string, index: number) => (
              <div key={index} className="space-y-2">
                <Label htmlFor={`standalone-r${index}`}>{t("surveys.questionLabel", { n: index + 1, text: question })}</Label>
                <Textarea
                  id={`standalone-r${index}`}
                  value={responses[index] || ""}
                  onChange={(e) => {
                    const next = [...responses];
                    next[index] = e.target.value;
                    setResponses(next);
                  }}
                  placeholder={t("surveys.responsePlaceholder")}
                  className="border-2"
                  rows={4}
                />
              </div>
            ))}

            <Button variant="hero" onClick={submitResponse} disabled={submitting} className="w-full gap-2">
              <Send className="h-4 w-4" />
              {submitting ? t("common.saving") : t("surveys.submit")}
            </Button>
          </CardContent>
        </Card>
      </section>
    </main>
  );
};

export default SurveyStandalone;