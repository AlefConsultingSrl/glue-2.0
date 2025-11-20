import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Lock, Unlock, Database, FileText } from "lucide-react";
import { toast } from "sonner";

const SurveysAdmin = () => {
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newSurvey, setNewSurvey] = useState({
    title: "",
    question1: "",
    question2: "",
    question3: ""
  });

  useEffect(() => {
    const checkAdminAndLoadSurveys = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id)
        .eq('role', 'admin')
        .single();

      if (!roles) {
        toast.error("Accesso negato: solo gli amministratori possono accedere");
        navigate("/dashboard");
        return;
      }

      await loadSurveys();
    };

    checkAdminAndLoadSurveys();
  }, [navigate]);

  const loadSurveys = async () => {
    const { data } = await supabase
      .from('surveys')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) setSurveys(data);
    setLoading(false);
  };

  const createSurvey = async () => {
    if (!newSurvey.title.trim()) {
      toast.error("Il titolo è obbligatorio");
      return;
    }

    if (!newSurvey.question1.trim() && !newSurvey.question2.trim() && !newSurvey.question3.trim()) {
      toast.error("Almeno una domanda deve essere compilata");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Utente non autenticato");

      const { error } = await supabase
        .from('surveys')
        .insert({
          title: newSurvey.title,
          question1: newSurvey.question1 || null,
          question2: newSurvey.question2 || null,
          question3: newSurvey.question3 || null,
          creator_id: user.id
        });

      if (error) throw error;

      toast.success("Survey creata con successo!");
      setDialogOpen(false);
      setNewSurvey({ title: "", question1: "", question2: "", question3: "" });
      await loadSurveys();
    } catch (error: any) {
      toast.error(error.message || "Errore nella creazione della survey");
    }
  };

  const toggleFreeze = async (surveyId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('surveys')
        .update({ 
          is_frozen: !currentStatus,
          is_active: currentStatus 
        })
        .eq('id', surveyId);

      if (error) throw error;

      toast.success(currentStatus ? "Survey congelata" : "Survey riaperta");
      await loadSurveys();
    } catch (error: any) {
      toast.error("Errore nell'aggiornamento dello stato");
    }
  };

  const deleteSurvey = async (surveyId: string) => {
    if (!confirm("Sei sicuro di voler eliminare questa survey?")) return;

    try {
      const { error } = await supabase
        .from('surveys')
        .delete()
        .eq('id', surveyId);

      if (error) throw error;

      toast.success("Survey eliminata");
      await loadSurveys();
    } catch (error: any) {
      toast.error("Errore nell'eliminazione della survey");
    }
  };

  const exportDatabase = async (survey: any) => {
    try {
      const { data: responses } = await supabase
        .from('survey_responses')
        .select('*')
        .eq('survey_id', survey.id);

      if (!responses || responses.length === 0) {
        toast.error("Nessuna risposta da esportare");
        return;
      }

      const csvContent = [
        [survey.question1 || "", survey.question2 || "", survey.question3 || ""].join(","),
        ...responses.map(r => [
          r.response1 || "",
          r.response2 || "",
          r.response3 || ""
        ].map(val => `"${val}"`).join(","))
      ].join("\n");

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `survey_${survey.title.replace(/\s+/g, '_')}_${Date.now()}.csv`;
      link.click();

      toast.success("Database esportato con successo!");
    } catch (error: any) {
      toast.error("Errore nell'esportazione");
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
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Survey - Administrator
            </h1>
            
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="hero" className="gap-2">
                  <Plus className="h-4 w-4" />
                  Crea Nuova Survey
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Inserisci le richieste</DialogTitle>
                  <DialogDescription>
                    Compila il titolo e almeno una domanda per creare la survey
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Titolo Survey *</Label>
                    <Input
                      id="title"
                      value={newSurvey.title}
                      onChange={(e) => setNewSurvey({ ...newSurvey, title: e.target.value })}
                      placeholder="Inserisci il titolo della survey"
                      className="border-2"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="q1">Domanda 1</Label>
                    <Textarea
                      id="q1"
                      value={newSurvey.question1}
                      onChange={(e) => setNewSurvey({ ...newSurvey, question1: e.target.value })}
                      placeholder="Inserisci la prima domanda"
                      className="border-2"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="q2">Domanda 2</Label>
                    <Textarea
                      id="q2"
                      value={newSurvey.question2}
                      onChange={(e) => setNewSurvey({ ...newSurvey, question2: e.target.value })}
                      placeholder="Inserisci la seconda domanda"
                      className="border-2"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="q3">Domanda 3</Label>
                    <Textarea
                      id="q3"
                      value={newSurvey.question3}
                      onChange={(e) => setNewSurvey({ ...newSurvey, question3: e.target.value })}
                      placeholder="Inserisci la terza domanda"
                      className="border-2"
                    />
                  </div>

                  <Button 
                    variant="hero" 
                    onClick={createSurvey}
                    className="w-full"
                  >
                    Attiva Survey
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <Card className="border-2 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <CardTitle>Survey Archiviate</CardTitle>
              <CardDescription>Gestisci tutte le survey create</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Titolo</TableHead>
                    <TableHead>Data Creazione</TableHead>
                    <TableHead>Stato</TableHead>
                    <TableHead className="text-right">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {surveys.map((survey) => (
                    <TableRow key={survey.id}>
                      <TableCell className="font-medium">{survey.title}</TableCell>
                      <TableCell>{new Date(survey.created_at).toLocaleDateString('it-IT')}</TableCell>
                      <TableCell>
                        {survey.is_frozen ? (
                          <Badge variant="secondary">
                            <Lock className="h-3 w-3 mr-1" />
                            Congelata
                          </Badge>
                        ) : (
                          <Badge variant="default" className="bg-primary">
                            <Unlock className="h-3 w-3 mr-1" />
                            Attiva
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleFreeze(survey.id, survey.is_frozen)}
                          >
                            {survey.is_frozen ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => exportDatabase(survey)}
                          >
                            <Database className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/surveys-admin/analysis/${survey.id}`)}
                          >
                            <FileText className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteSurvey(survey.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SurveysAdmin;
