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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Lock, Unlock, Database, FileText, Filter } from "lucide-react";
import { toast } from "sonner";

const SurveysAdmin = () => {
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedSurvey, setSelectedSurvey] = useState<any>(null);
  const [newSurvey, setNewSurvey] = useState({
    title: "",
    question1: "",
    question2: "",
    question3: ""
  });
  const [editSurvey, setEditSurvey] = useState({
    question1: "",
    question2: "",
    question3: ""
  });
  
  // Filtri
  const [filterTitle, setFilterTitle] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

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

  const openEditDialog = (survey: any) => {
    if (survey.is_frozen) {
      toast.error("Non puoi modificare una survey congelata");
      return;
    }
    setSelectedSurvey(survey);
    setEditSurvey({
      question1: survey.question1 || "",
      question2: survey.question2 || "",
      question3: survey.question3 || ""
    });
    setEditDialogOpen(true);
  };

  const updateSurveyQuestions = async () => {
    if (!editSurvey.question1.trim() && !editSurvey.question2.trim() && !editSurvey.question3.trim()) {
      toast.error("Almeno una domanda deve essere compilata");
      return;
    }

    try {
      const { error } = await supabase
        .from('surveys')
        .update({
          question1: editSurvey.question1 || null,
          question2: editSurvey.question2 || null,
          question3: editSurvey.question3 || null,
        })
        .eq('id', selectedSurvey.id);

      if (error) throw error;

      toast.success("Domande aggiornate con successo!");
      setEditDialogOpen(false);
      await loadSurveys();
    } catch (error: any) {
      toast.error("Errore nell'aggiornamento delle domande");
    }
  };

  const filteredSurveys = surveys.filter((survey) => {
    // Filtro per titolo
    if (filterTitle && !survey.title.toLowerCase().includes(filterTitle.toLowerCase())) {
      return false;
    }

    // Filtro per stato
    if (filterStatus === "active" && survey.is_frozen) return false;
    if (filterStatus === "frozen" && !survey.is_frozen) return false;

    // Filtro per data
    const surveyDate = new Date(survey.created_at);
    if (filterDateFrom) {
      const fromDate = new Date(filterDateFrom);
      if (surveyDate < fromDate) return false;
    }
    if (filterDateTo) {
      const toDate = new Date(filterDateTo);
      toDate.setHours(23, 59, 59, 999); // Fine della giornata
      if (surveyDate > toDate) return false;
    }

    return true;
  });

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
            
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => navigate('/report-archive')}
              >
                <FileText className="h-4 w-4" />
                Archivio report
              </Button>
              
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
          </div>

          {/* Barra di filtraggio */}
          <Card className="border-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filtri
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="filter-title">Titolo</Label>
                  <Input
                    id="filter-title"
                    placeholder="Cerca per titolo..."
                    value={filterTitle}
                    onChange={(e) => setFilterTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-status">Stato</Label>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger id="filter-status">
                      <SelectValue placeholder="Tutti" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tutti</SelectItem>
                      <SelectItem value="active">Attive</SelectItem>
                      <SelectItem value="frozen">Congelate</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-date-from">Data da</Label>
                  <Input
                    id="filter-date-from"
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-date-to">Data a</Label>
                  <Input
                    id="filter-date-to"
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <CardTitle>Survey Archiviate</CardTitle>
              <CardDescription>Gestisci tutte le survey create ({filteredSurveys.length})</CardDescription>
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
                  {filteredSurveys.map((survey) => (
                    <TableRow key={survey.id}>
                      <TableCell 
                        className={`font-medium ${!survey.is_frozen ? 'cursor-pointer hover:text-primary underline' : ''}`}
                        onClick={() => !survey.is_frozen && openEditDialog(survey)}
                      >
                        {survey.title}
                      </TableCell>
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

      {/* Dialog per modificare le domande */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifica Domande - {selectedSurvey?.title}</DialogTitle>
            <DialogDescription>
              Modifica le domande della survey attiva
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-q1">Domanda 1</Label>
              <Textarea
                id="edit-q1"
                value={editSurvey.question1}
                onChange={(e) => setEditSurvey({ ...editSurvey, question1: e.target.value })}
                placeholder="Inserisci la prima domanda"
                className="border-2"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-q2">Domanda 2</Label>
              <Textarea
                id="edit-q2"
                value={editSurvey.question2}
                onChange={(e) => setEditSurvey({ ...editSurvey, question2: e.target.value })}
                placeholder="Inserisci la seconda domanda"
                className="border-2"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-q3">Domanda 3</Label>
              <Textarea
                id="edit-q3"
                value={editSurvey.question3}
                onChange={(e) => setEditSurvey({ ...editSurvey, question3: e.target.value })}
                placeholder="Inserisci la terza domanda"
                className="border-2"
              />
            </div>

            <Button 
              variant="hero" 
              onClick={updateSurveyQuestions}
              className="w-full"
            >
              Conferma modifiche
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SurveysAdmin;
