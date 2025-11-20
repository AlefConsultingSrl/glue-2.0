import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Send } from "lucide-react";
import { toast } from "sonner";

const Surveys = () => {
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSurvey, setSelectedSurvey] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [responses, setResponses] = useState({
    response1: "",
    response2: "",
    response3: ""
  });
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
    setResponses({ response1: "", response2: "", response3: "" });
    setDialogOpen(true);
  };

  const submitResponse = async () => {
    if (!responses.response1.trim() && !responses.response2.trim() && !responses.response3.trim()) {
      toast.error("Almeno una risposta deve essere compilata");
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
          response1: responses.response1 || null,
          response2: responses.response2 || null,
          response3: responses.response3 || null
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedSurvey?.title}</DialogTitle>
            <DialogDescription>
              Rispondi alle domande della survey
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedSurvey?.question1 && (
              <div className="space-y-2">
                <Label htmlFor="r1">{selectedSurvey.question1}</Label>
                <Textarea
                  id="r1"
                  value={responses.response1}
                  onChange={(e) => setResponses({ ...responses, response1: e.target.value })}
                  placeholder="Inserisci la tua risposta"
                  className="border-2"
                  rows={4}
                />
              </div>
            )}

            {selectedSurvey?.question2 && (
              <div className="space-y-2">
                <Label htmlFor="r2">{selectedSurvey.question2}</Label>
                <Textarea
                  id="r2"
                  value={responses.response2}
                  onChange={(e) => setResponses({ ...responses, response2: e.target.value })}
                  placeholder="Inserisci la tua risposta"
                  className="border-2"
                  rows={4}
                />
              </div>
            )}

            {selectedSurvey?.question3 && (
              <div className="space-y-2">
                <Label htmlFor="r3">{selectedSurvey.question3}</Label>
                <Textarea
                  id="r3"
                  value={responses.response3}
                  onChange={(e) => setResponses({ ...responses, response3: e.target.value })}
                  placeholder="Inserisci la tua risposta"
                  className="border-2"
                  rows={4}
                />
              </div>
            )}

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
