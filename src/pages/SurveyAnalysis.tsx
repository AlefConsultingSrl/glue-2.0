import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, FileText, Download, Languages } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";

const SurveyAnalysis = () => {
  const navigate = useNavigate();
  const { surveyId } = useParams();
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [survey, setSurvey] = useState<any>(null);
  const [analysis, setAnalysis] = useState<string>("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("English");
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<string>("");

  useEffect(() => {
    checkAdminAndLoadData();
  }, [surveyId, navigate]);

  const checkAdminAndLoadData = async () => {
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

    await loadSurveyData();
  };

  const loadSurveyData = async () => {
    try {
      // Load survey details
      const { data: surveyData, error: surveyError } = await supabase
        .from('surveys')
        .select('*')
        .eq('id', surveyId)
        .single();

      if (surveyError) throw surveyError;
      setSurvey(surveyData);

      // Load existing analysis if available
      const { data: analysisData } = await supabase
        .from('survey_analyses')
        .select('*')
        .eq('survey_id', surveyId)
        .single();

      if (analysisData) {
        setAnalysis(analysisData.analysis_text);
      }

      setLoading(false);
    } catch (error: any) {
      toast.error("Errore nel caricamento dei dati");
      setLoading(false);
    }
  };

  const startAnalysis = async () => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-survey', {
        body: { surveyId }
      });

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      setAnalysis(data.analysis);
      toast.success("Analisi completata con successo!");
      
      // Automatically save PDF to archive
      await savePDFToArchive(data.analysis);
    } catch (error: any) {
      toast.error(error.message || "Errore durante l'analisi");
    } finally {
      setAnalyzing(false);
    }
  };

  const savePDFToArchive = async (analysisText: string) => {
    try {
      // Generate PDF
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      const maxWidth = pageWidth - (margin * 2);
      let currentY = 20;
      
      doc.setFontSize(16);
      doc.text(`Analisi Survey: ${survey?.title}`, margin, currentY);
      currentY += 10;
      
      doc.setFontSize(10);
      doc.text(`Data: ${new Date().toLocaleDateString('it-IT')}`, margin, currentY);
      currentY += 15;
      
      doc.setFontSize(11);
      addTextWithPagination(doc, analysisText, currentY, margin, maxWidth);
      
      // Convert PDF to blob
      const pdfBlob = doc.output('blob');
      
      // Upload to storage
      const fileName = `${surveyId}_${Date.now()}.pdf`;
      const { error: uploadError } = await supabase.storage
        .from('survey-reports')
        .upload(fileName, pdfBlob, {
          contentType: 'application/pdf',
          upsert: false
        });

      if (uploadError) throw uploadError;

      // Save record to database
      const { error: dbError } = await supabase
        .from('survey_reports')
        .insert({
          survey_id: surveyId,
          file_path: fileName
        });

      if (dbError) throw dbError;

      toast.success("Report salvato nell'archivio!");
    } catch (error: any) {
      // Non mostrare errore all'utente, è un'operazione in background
    }
  };

  const translateAnalysis = async () => {
    if (!analysis) {
      toast.error("Nessuna analisi da tradurre");
      return;
    }

    setTranslating(true);
    setTranslation("");
    
    try {
      const { data, error } = await supabase.functions.invoke('translate-analysis', {
        body: { text: analysis, language: selectedLanguage }
      });

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      setTranslation(data.translatedText);
      toast.success("Traduzione completata con successo!");
    } catch (error: any) {
      toast.error(error.message || "Errore durante la traduzione");
    } finally {
      setTranslating(false);
    }
  };

  const addTextWithPagination = (doc: jsPDF, text: string, startY: number, margin: number, maxWidth: number, lineHeight: number = 7) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    const maxY = pageHeight - margin;
    let currentY = startY;
    
    const lines = doc.splitTextToSize(text, maxWidth);
    
    for (let i = 0; i < lines.length; i++) {
      if (currentY + lineHeight > maxY) {
        doc.addPage();
        currentY = margin;
      }
      doc.text(lines[i], margin, currentY);
      currentY += lineHeight;
    }
    
    return currentY;
  };

  const exportToPDF = () => {
    if (!analysis) {
      toast.error("Nessuna analisi da esportare");
      return;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 20;
      const maxWidth = pageWidth - (margin * 2);
      let currentY = 20;
      
      // Title
      doc.setFontSize(16);
      doc.text(`Analisi Survey: ${survey?.title}`, margin, currentY);
      currentY += 10;
      
      // Date
      doc.setFontSize(10);
      doc.text(`Data: ${new Date().toLocaleDateString('it-IT')}`, margin, currentY);
      currentY += 15;
      
      // Analysis section
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('Report di Analisi', margin, currentY);
      currentY += 10;
      
      doc.setFontSize(11);
      doc.setFont(undefined, 'normal');
      currentY = addTextWithPagination(doc, analysis, currentY, margin, maxWidth);
      
      // Add translation if available
      if (translation) {
        currentY += 15;
        
        // Check if we need a new page for the translation section
        if (currentY + 20 > pageHeight - margin) {
          doc.addPage();
          currentY = margin;
        }
        
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(`Traduzione (${selectedLanguage})`, margin, currentY);
        currentY += 10;
        
        doc.setFontSize(11);
        doc.setFont(undefined, 'normal');
        addTextWithPagination(doc, translation, currentY, margin, maxWidth);
      }
      
      doc.save(`analisi_${survey?.title.replace(/\s+/g, '_')}_${Date.now()}.pdf`);
      toast.success("Report scaricato con successo!");
    } catch (error) {
      toast.error("Errore durante l'esportazione");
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
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Analisi Survey
              </h1>
              <p className="text-muted-foreground mt-2">{survey?.title}</p>
            </div>
            
            <div className="flex gap-2">
              <Button
                onClick={startAnalysis}
                disabled={analyzing}
                variant="hero"
                className="gap-2"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analisi in corso...
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4" />
                    Avvia analisi
                  </>
                )}
              </Button>
              
              <Button
                onClick={exportToPDF}
                disabled={!analysis || analyzing}
                variant="outline"
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Stampa report
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-2 shadow-[var(--shadow-medium)]">
              <CardHeader>
                <CardTitle>Report di Analisi</CardTitle>
                <CardDescription>
                  {analysis 
                    ? "L'analisi è stata completata. Puoi esportare il report in PDF." 
                    : "Premi 'Avvia analisi' per generare il report automatico delle risposte."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {analyzing ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="text-muted-foreground">
                      Sto analizzando le risposte con intelligenza artificiale...
                    </p>
                  </div>
                ) : analysis ? (
                  <div className="prose prose-sm max-w-none">
                    <div className="whitespace-pre-wrap text-foreground leading-relaxed">
                      {analysis}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    Nessuna analisi disponibile. Avvia l'analisi per generare il report.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-2 shadow-[var(--shadow-medium)]">
              <CardHeader>
                <CardTitle>Traduzione</CardTitle>
                <CardDescription>
                  Traduci l'analisi in altre lingue
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleziona lingua" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="English">English</SelectItem>
                        <SelectItem value="French">French</SelectItem>
                        <SelectItem value="Spanish">Spanish</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={translateAnalysis}
                      disabled={!analysis || translating}
                      className="gap-2"
                    >
                      {translating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Traduzione...
                        </>
                      ) : (
                        <>
                          <Languages className="h-4 w-4" />
                          Traduci
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="min-h-[400px] border rounded-md p-4 bg-muted/10">
                    {translating ? (
                      <div className="flex flex-col items-center justify-center py-12 space-y-4">
                        <Loader2 className="h-12 w-12 animate-spin text-primary" />
                        <p className="text-muted-foreground">
                          Traduzione in corso...
                        </p>
                      </div>
                    ) : translation ? (
                      <div className="prose prose-sm max-w-none">
                        <div className="whitespace-pre-wrap text-foreground leading-relaxed">
                          {translation}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        Seleziona una lingua e premi "Traduci" per ottenere la traduzione dell'analisi.
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SurveyAnalysis;
