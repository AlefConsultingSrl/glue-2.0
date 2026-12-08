import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Send, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { surveyResponsesSchema, validateResponseCount } from "@/lib/surveyValidation";
import { useUserRole } from "@/hooks/useUserRole";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";
import { publishGlueInterview } from "@/lib/publish-knowledge";

const Surveys = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const { isSuperAdmin, isSubAdmin, loading: roleLoading, userId } = useUserRole();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [selectedSurvey, setSelectedSurvey] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [responses, setResponses] = useState<string[]>([]);
  const [userResponses, setUserResponses] = useState<Set<string>>(new Set());

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/"); return; }
      if (roleLoading) return;
      if (!isSuperAdmin && !isSubAdmin) {
        const path = getStandaloneSurveyPath(session.user.id);
        if (path !== "/surveys") {
          navigate(path, { replace: true });
          return;
        }
      }
      await loadSurveys();
      await loadUserResponses();
    };
    init();
  }, [navigate, roleLoading, isSuperAdmin, isSubAdmin, userId]);

  // Auto-open survey when ?open=<id> is in the URL
  useEffect(() => {
    const openId = searchParams.get("open");
    if (!openId || loading || dialogOpen) return;
    const survey = surveys.find((s) => s.id === openId);
    if (survey && !userResponses.has(survey.id)) {
      openSurveyDialog(survey);
      searchParams.delete("open");
      setSearchParams(searchParams, { replace: true });
    }
  }, [surveys, loading, userResponses, searchParams]);

  const loadSurveys = async () => {
    setLoading(true);
    const base = supabase.from('surveys').select('*').eq('is_active', true).eq('is_frozen', false).order('created_at', { ascending: false });
    if (isSuperAdmin) {
      const { data } = await base;
      setSurveys(data || []);
    } else if (isSubAdmin && userId) {
      const unlocked = getUnlockedIds();
      const orParts = [`creator_id.eq.${userId}`];
      if (unlocked.length > 0) orParts.push(`id.in.(${unlocked.join(',')})`);
      const { data } = await base.or(orParts.join(','));
      setSurveys(data || []);
    } else {
      const unlocked = getUnlockedIds();
      if (unlocked.length === 0) { setSurveys([]); setLoading(false); return; }
      const { data } = await base.in('id', unlocked);
      setSurveys(data || []);
    }
    setLoading(false);
  };

  const getUnlockedIds = (): string[] => {
    try {
      const raw = localStorage.getItem(`glue_unlocked_surveys_${userId}`);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  };

  const addUnlockedId = (id: string) => {
    const ids = new Set(getUnlockedIds());
    ids.add(id);
    localStorage.setItem(`glue_unlocked_surveys_${userId}`, JSON.stringify([...ids]));
  };

  const unlockByCode = async () => {
    const code = codeInput.trim().toUpperCase();
    if (!code) {
      toast.error(t("surveys.codeRequired", "Inserisci un codice survey"));
      return;
    }
    setUnlocking(true);
    const { data, error } = await supabase
      .from('surveys')
      .select('*')
      .eq('code', code)
      .eq('is_active', true)
      .eq('is_frozen', false)
      .maybeSingle();
    setUnlocking(false);
    if (error || !data) {
      toast.error(t("surveys.codeNotFound", "Codice non valido o survey non disponibile"));
      return;
    }
    addUnlockedId(data.id);
    setCodeInput("");
    toast.success(t("surveys.codeUnlocked", "Survey sbloccata"));
    await loadSurveys();
  };

  const loadUserResponses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('survey_responses').select('survey_id').eq('user_id', user.id);
    if (data) setUserResponses(new Set(data.map(r => r.survey_id)));
  };

  const openSurveyDialog = (survey: any) => {
    if (isSuperAdmin || isSubAdmin) {
      navigate(`/survey/${survey.id}`);
      return;
    }
    setSelectedSurvey(survey);
    const questions = survey.questions as string[];
    setResponses(new Array(questions.length).fill(""));
    setDialogOpen(true);
  };

  const submitResponse = async () => {
    try {
      surveyResponsesSchema.parse(responses);
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || t("validation.responseError");
      toast.error(errorMessage);
      return;
    }

    const questionCount = (selectedSurvey.questions as string[]).length;
    const countValidation = validateResponseCount(responses, questionCount);
    if (!countValidation.valid) {
      toast.error(countValidation.error!);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t("toast.notAuthenticated"));
      let respondentLabel = localStorage.getItem(`glue_respondent_label_${user.id}`) || null;
      if (!respondentLabel) {
        if (user.email) {
          respondentLabel = user.email;
        } else {
          try {
            const res = await fetch("https://api.ipify.org?format=json");
            const json = await res.json();
            respondentLabel = `guest - ${json?.ip || "unknown"}`;
          } catch {
            respondentLabel = "guest - unknown";
          }
        }
      }
      const { error } = await supabase.from('survey_responses').insert({
        survey_id: selectedSurvey.id, user_id: user.id, responses: responses, respondent_label: respondentLabel
      } as any);
      if (error) throw error;
      if (!(await publishGlueInterview(selectedSurvey.id))) toast.error(t("toast.knowledgeError"));
      toast.success(t("toast.responsesSent"));
      setDialogOpen(false);
      await loadUserResponses();
    } catch (error: any) {
      if (error.code === '23505') toast.error(t("toast.alreadyAnswered"));
      else toast.error(error.message || t("toast.responseError"));
    }
  };

  const filteredSurveys = surveys.filter(s => s.title?.toLowerCase().includes(searchTerm.toLowerCase()));
  const dateLocale = i18n.language?.startsWith("en") ? "en-US" : "it-IT";
  const showCodeInput = !isSuperAdmin;

  if (loading || roleLoading) {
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
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            {t("surveys.title")}
          </h1>

          {showCodeInput && (
            <Card className="border-2 shadow-[var(--shadow-medium)]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5" />
                  {t("surveys.enterCodeTitle", "Inserisci codice survey")}
                </CardTitle>
                <CardDescription>
                  {t("surveys.enterCodeDesc", "Inserisci il codice che ti è stato fornito per sbloccare una survey.")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input
                    placeholder={t("surveys.codePlaceholder", "Es. ABC123")}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === "Enter") unlockByCode(); }}
                    className="border-2 font-mono uppercase"
                    maxLength={12}
                  />
                  <Button variant="hero" onClick={unlockByCode} disabled={unlocking}>
                    {t("surveys.unlock", "Sblocca")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-2 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t("surveys.active")}</CardTitle>
                  <CardDescription>{t("surveys.activeDesc")}</CardDescription>
                </div>
                <Input placeholder={t("surveys.searchPlaceholder")} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="max-w-xs border-2" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredSurveys.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    {showCodeInput
                      ? t("surveys.noUnlocked", "Nessuna survey disponibile. Inserisci un codice per sbloccarne una.")
                      : t("surveys.noActive")}
                  </p>
                ) : (
                  filteredSurveys.map((survey) => (
                    <Card key={survey.id} className="border-2 hover:border-primary transition-all">
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <h3 className="text-lg font-semibold">{survey.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              {t("surveys.createdOn", { date: new Date(survey.created_at).toLocaleDateString(dateLocale) })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {userResponses.has(survey.id) ? (
                              <Badge variant="secondary">{t("surveys.alreadyAnswered")}</Badge>
                            ) : (
                              <Button variant="hero" onClick={() => openSurveyDialog(survey)} className="gap-2">
                                <ClipboardList className="h-4 w-4" />
                                {t("surveys.answer")}
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedSurvey?.title}</DialogTitle>
            <DialogDescription>{t("surveys.dialogDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedSurvey?.questions && (selectedSurvey.questions as string[]).map((question: string, index: number) => (
              <div key={index} className="space-y-2">
                <Label htmlFor={`r${index}`}>{t("surveys.questionLabel", { n: index + 1, text: question })}</Label>
                <Textarea
                  id={`r${index}`}
                  value={responses[index] || ""}
                  onChange={(e) => {
                    const newResponses = [...responses];
                    newResponses[index] = e.target.value;
                    setResponses(newResponses);
                  }}
                  placeholder={t("surveys.responsePlaceholder")}
                  className="border-2"
                  rows={4}
                />
              </div>
            ))}

            <Button variant="hero" onClick={submitResponse} className="w-full gap-2">
              <Send className="h-4 w-4" />
              {t("surveys.submit")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Surveys;
