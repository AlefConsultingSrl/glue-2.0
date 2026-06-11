import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Download, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { it, enUS } from "date-fns/locale";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";

interface Report {
  id: string;
  survey_id: string;
  file_path: string;
  created_at: string;
  surveys: { title: string };
}

const ReportArchive = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<Report[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => { checkAdminAndLoadReports(); }, [navigate]);

  const checkAdminAndLoadReports = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/auth"); return; }
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id).in('role', ['super_admin', 'sub_admin']);
    const hasAdmin = roles && roles.length > 0;
    if (!hasAdmin) {
      toast.error(t("toast.accessDenied"));
      navigate(getStandaloneSurveyPath(session.user.id), { replace: true });
      return;
    }
    await loadReports();
  };

  const loadReports = async () => {
    try {
      const { data, error } = await supabase.from('survey_reports').select(`*, surveys (title)`).order('created_at', { ascending: false });
      if (error) throw error;
      setReports(data || []);
    } catch (error: any) {
      toast.error(t("toast.reportLoadError"));
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async (report: Report) => {
    setDownloadingId(report.id);
    try {
      const { data, error } = await supabase.storage.from('survey-reports').download(report.file_path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report_${report.surveys.title}_${format(new Date(report.created_at), 'dd-MM-yyyy')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(t("toast.reportDownloaded"));
    } catch (error: any) {
      toast.error(t("toast.reportDownloadError"));
    } finally {
      setDownloadingId(null);
    }
  };

  const deleteReport = async (report: Report) => {
    if (!confirm(t("reports.confirmDelete", { title: report.surveys.title }))) return;
    setDeletingId(report.id);
    try {
      const { error: storageError } = await supabase.storage.from('survey-reports').remove([report.file_path]);
      if (storageError) throw storageError;
      const { error: dbError } = await supabase.from('survey_reports').delete().eq('id', report.id);
      if (dbError) throw dbError;
      setReports(reports.filter(r => r.id !== report.id));
      toast.success(t("toast.reportDeleted"));
    } catch (error: any) {
      toast.error(t("toast.reportDeleteError"));
    } finally {
      setDeletingId(null);
    }
  };

  const dateFnsLocale = i18n.language?.startsWith("en") ? enUS : it;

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
              {t("reports.title")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("reports.subtitle")}</p>
          </div>

          {reports.length === 0 ? (
            <Card className="border-2">
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">{t("reports.empty")}</p>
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
                          {t("reports.createdOn", { date: format(new Date(report.created_at), 'dd MMMM yyyy, HH:mm', { locale: dateFnsLocale }) })}
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={() => downloadReport(report)} disabled={downloadingId === report.id || deletingId === report.id} variant="outline" size="sm" className="gap-2">
                          {downloadingId === report.id ? (
                            <><Loader2 className="h-4 w-4 animate-spin" />{t("reports.downloading")}</>
                          ) : (
                            <><Download className="h-4 w-4" />{t("reports.download")}</>
                          )}
                        </Button>
                        <Button onClick={() => deleteReport(report)} disabled={downloadingId === report.id || deletingId === report.id} variant="ghost" size="sm" className="gap-2 text-destructive hover:text-destructive">
                          {deletingId === report.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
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
