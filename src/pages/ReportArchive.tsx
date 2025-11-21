import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Download, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Report {
  id: string;
  survey_id: string;
  file_path: string;
  created_at: string;
  surveys: {
    title: string;
  };
}

const ReportArchive = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<Report[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    checkAdminAndLoadReports();
  }, [navigate]);

  const checkAdminAndLoadReports = async () => {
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

    await loadReports();
  };

  const loadReports = async () => {
    try {
      const { data, error } = await supabase
        .from('survey_reports')
        .select(`
          *,
          surveys (
            title
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReports(data || []);
    } catch (error: any) {
      console.error('Error loading reports:', error);
      toast.error("Errore nel caricamento dei report");
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async (report: Report) => {
    setDownloadingId(report.id);
    try {
      const { data, error } = await supabase.storage
        .from('survey-reports')
        .download(report.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report_${report.surveys.title}_${format(new Date(report.created_at), 'dd-MM-yyyy')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success("Report scaricato con successo!");
    } catch (error: any) {
      console.error('Error downloading report:', error);
      toast.error("Errore durante il download del report");
    } finally {
      setDownloadingId(null);
    }
  };

  const deleteReport = async (report: Report) => {
    if (!confirm(`Sei sicuro di voler eliminare il report "${report.surveys.title}"?`)) {
      return;
    }

    setDeletingId(report.id);
    try {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('survey-reports')
        .remove([report.file_path]);

      if (storageError) throw storageError;

      // Delete from database
      const { error: dbError } = await supabase
        .from('survey_reports')
        .delete()
        .eq('id', report.id);

      if (dbError) throw dbError;

      setReports(reports.filter(r => r.id !== report.id));
      toast.success("Report eliminato con successo!");
    } catch (error: any) {
      console.error('Error deleting report:', error);
      toast.error("Errore durante l'eliminazione del report");
    } finally {
      setDeletingId(null);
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
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Archivio Report
            </h1>
            <p className="text-muted-foreground mt-2">
              Tutti i report di analisi generati dalle survey
            </p>
          </div>

          {reports.length === 0 ? (
            <Card className="border-2">
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Nessun report disponibile. I report vengono generati automaticamente quando completi un'analisi.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {reports.map((report) => (
                <Card key={report.id} className="border-2 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-large)] transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5 text-primary" />
                          {report.surveys.title}
                        </CardTitle>
                        <CardDescription>
                          Creato il {format(new Date(report.created_at), 'dd MMMM yyyy, HH:mm', { locale: it })}
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => downloadReport(report)}
                          disabled={downloadingId === report.id || deletingId === report.id}
                          variant="outline"
                          size="sm"
                          className="gap-2"
                        >
                          {downloadingId === report.id ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Download...
                            </>
                          ) : (
                            <>
                              <Download className="h-4 w-4" />
                              Scarica
                            </>
                          )}
                        </Button>
                        <Button
                          onClick={() => deleteReport(report)}
                          disabled={downloadingId === report.id || deletingId === report.id}
                          variant="ghost"
                          size="sm"
                          className="gap-2 text-destructive hover:text-destructive"
                        >
                          {deletingId === report.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportArchive;
