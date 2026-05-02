import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Send } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { surveyResponsesSchema, validateResponseCount } from "@/lib/surveyValidation";

const Surveys = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSurvey, setSelectedSurvey] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [responses, setResponses] = useState<string[]>([]);
  const [userResponses, setUserResponses] = useState<Set<string>>(new Set());

  useEffect(() => {
    const checkAuthAndLoadSurveys = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/auth"); return; }
      await loadSurveys();
      await loadUserResponses();
    };
    checkAuthAndLoadSurveys();
  }, [navigate]);

  const loadSurveys = async () => {
    const { data } = await supabase.from('surveys').select('*').eq('is_active', true).eq('is_frozen', false).order('created_at', { ascending: false });
    if (data) setSurveys(data);
    setLoading(false);
  };

  const loadUserResponses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('survey_responses').select('survey_id').eq('user_id', user.id);
    if (data) setUserResponses(new Set(data.map(r => r.survey_id)));
  };

  const openSurveyDialog = (survey: any) => {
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
      const { error } = await supabase.from('survey_responses').insert({
        survey_id: selectedSurvey.id, user_id: user.id, responses: responses
      });
      if (error) throw error;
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
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            {t("surveys.title")}
          </h1>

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
                  <p className="text-center text-muted-foreground py-8">{t("surveys.noActive")}</p>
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
