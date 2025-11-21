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
import { surveyResponsesSchema, validateResponseCount } from "@/lib/surveyValidation";

const Surveys = () => {
  const navigate = useNavigate();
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
      
      if (!session) {
        navigate("/auth");
        return;
      }

      await loadSurveys();
      await loadUserResponses();
    };

    checkAuthAndLoadSurveys();
  }, [navigate]);

  const loadSurveys = async () => {
    const { data } = await supabase
      .from('surveys')
      .select('*')
      .eq('is_active', true)
      .eq('is_frozen', false)
      .order('created_at', { ascending: false });

    if (data) setSurveys(data);
    setLoading(false);
  };

  const loadUserResponses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('survey_responses')
      .select('survey_id')
      .eq('user_id', user.id);

    if (data) {
      setUserResponses(new Set(data.map(r => r.survey_id)));
    }
  };

  const openSurveyDialog = (survey: any) => {
    setSelectedSurvey(survey);
    const questions = survey.questions as string[];
    setResponses(new Array(questions.length).fill(""));
    setDialogOpen(true);
  };

  const submitResponse = async () => {
    // Validazione con zod
    try {
      surveyResponsesSchema.parse(responses);
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || "Errore nella validazione delle risposte";
      toast.error(errorMessage);
      return;
    }

    // Validazione numero risposte vs domande
    const questionCount = (selectedSurvey.questions as string[]).length;
    const countValidation = validateResponseCount(responses, questionCount);
    if (!countValidation.valid) {
      toast.error(countValidation.error!);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Utente non autenticato");

      const { error } = await supabase
        .from('survey_responses')
        .insert({
          survey_id: selectedSurvey.id,
          user_id: user.id,
          responses: responses
        });

      if (error) throw error;

      toast.success("Risposte inviate con successo!");
      setDialogOpen(false);
      await loadUserResponses();
    } catch (error: any) {
      if (error.code === '23505') {
        toast.error("Hai già risposto a questa survey");
      } else {
        toast.error(error.message || "Errore nell'invio delle risposte");
      }
    }
  };

  const filteredSurveys = surveys.filter(survey => 
    survey.title?.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
            Compila Survey
          </h1>

          <Card className="border-2 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Survey Attive</CardTitle>
                  <CardDescription>Rispondi alle survey disponibili</CardDescription>
                </div>
                <Input
                  placeholder="Cerca per titolo..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="max-w-xs border-2"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredSurveys.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nessuna survey attiva al momento
                  </p>
                ) : (
                  filteredSurveys.map((survey) => (
                    <Card key={survey.id} className="border-2 hover:border-primary transition-all">
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <h3 className="text-lg font-semibold">{survey.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              Creata il {new Date(survey.created_at).toLocaleDateString('it-IT')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {userResponses.has(survey.id) ? (
                              <Badge variant="secondary">Già risposto</Badge>
                            ) : (
                              <Button 
                                variant="hero"
                                onClick={() => openSurveyDialog(survey)}
                                className="gap-2"
                              >
                                <ClipboardList className="h-4 w-4" />
                                Rispondi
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
            <DialogDescription>
              Rispondi alle domande della survey
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedSurvey?.questions && (selectedSurvey.questions as string[]).map((question: string, index: number) => (
              <div key={index} className="space-y-2">
                <Label htmlFor={`r${index}`}>Domanda {index + 1}: {question}</Label>
                <Textarea
                  id={`r${index}`}
                  value={responses[index] || ""}
                  onChange={(e) => {
                    const newResponses = [...responses];
                    newResponses[index] = e.target.value;
                    setResponses(newResponses);
                  }}
                  placeholder="Inserisci la tua risposta"
                  className="border-2"
                  rows={4}
                />
              </div>
            ))}

            <Button 
              variant="hero" 
              onClick={submitResponse}
              className="w-full gap-2"
            >
              <Send className="h-4 w-4" />
              Invia Risposta
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Surveys;
