import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, FileText, Download, Languages } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import jsPDF from "jspdf";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";
import { isAdminRole, readPlatformRole } from "@/lib/platformRole";
import { publishGlueAnalysis } from "@/lib/publish-knowledge";

const SurveyAnalysis = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { surveyId } = useParams();
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [survey, setSurvey] = useState<any>(null);
  const [analysis, setAnalysis] = useState<string>("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("English");
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<string>("");

  useEffect(() => { checkAdminAndLoadData(); }, [surveyId, navigate]);

  const checkAdminAndLoadData = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/"); return; }
    if (!isAdminRole(await readPlatformRole(session.user.id))) {
      toast.error(t("toast.accessDenied"));
      navigate(getStandaloneSurveyPath(session.user.id), { replace: true });
      return;
    }
    await loadSurveyData();
  };

  const loadSurveyData = async () => {
    try {
      const { data: surveyData, error: surveyError } = await supabase.from('surveys').select('*').eq('id', surveyId).single();
      if (surveyError) throw surveyError;
      setSurvey(surveyData);
      const { data: analysisData } = await supabase.from('survey_analyses').select('*').eq('survey_id', surveyId).single();
      if (analysisData) setAnalysis(analysisData.analysis_text);
      setLoading(false);
    } catch (error: any) {
      toast.error(t("toast.loadError"));
      setLoading(false);
    }
  };

  const startAnalysis = async () => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-survey', { body: { surveyId } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setAnalysis(data.analysis);
      const published = surveyId ? await publishGlueAnalysis(surveyId, data.analysis) : false;
      toast.success(t("toast.analysisDone"));
      if (!published) toast.error(t("toast.knowledgeError"));
      await savePDFToArchive(data.analysis);
    } catch (error: any) {
      toast.error(error.message || t("toast.analysisError"));
    } finally {
      setAnalyzing(false);
    }
  };

  const dateLocale = i18n.language?.startsWith("en") ? "en-US" : "it-IT";

  const savePDFToArchive = async (analysisText: string) => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      const maxWidth = pageWidth - (margin * 2);
      let currentY = 20;
      doc.setFontSize(16);
      doc.text(t("analysis.pdfTitle", { title: survey?.title }), margin, currentY);
      currentY += 10;
      doc.setFontSize(10);
      doc.text(t("analysis.pdfDate", { date: new Date().toLocaleDateString(dateLocale) }), margin, currentY);
      currentY += 15;
      doc.setFontSize(11);
      addTextWithPagination(doc, analysisText, currentY, margin, maxWidth);
      const pdfBlob = doc.output('blob');
      const fileName = `${surveyId}_${Date.now()}.pdf`;
      const { error: uploadError } = await supabase.storage.from('survey-reports').upload(fileName, pdfBlob, { contentType: 'application/pdf', upsert: false });
      if (uploadError) throw uploadError;
      const { error: dbError } = await supabase.from('survey_reports').insert({ survey_id: surveyId, file_path: fileName });
      if (dbError) throw dbError;
      toast.success(t("toast.reportSaved"));
    } catch (error: any) {
      // Silent
    }
  };

  const translateAnalysis = async () => {
    if (!analysis) {
      toast.error(t("toast.noAnalysisToTranslate"));
      return;
    }
    setTranslating(true);
    setTranslation("");
    try {
      const { data, error } = await supabase.functions.invoke('translate-analysis', { body: { text: analysis, language: selectedLanguage } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setTranslation(data.translatedText);
      toast.success(t("toast.translationDone"));
    } catch (error: any) {
      toast.error(error.message || t("toast.translationError"));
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
      if (currentY + lineHeight > maxY) { doc.addPage(); currentY = margin; }
      doc.text(lines[i], margin, currentY);
      currentY += lineHeight;
    }
    return currentY;
  };

  const exportToPDF = () => {
    if (!analysis) {
      toast.error(t("toast.noAnalysisToExport"));
      return;
    }
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 20;
      const maxWidth = pageWidth - (margin * 2);
      let currentY = 20;
      doc.setFontSize(16);
      doc.text(t("analysis.pdfTitle", { title: survey?.title }), margin, currentY);
      currentY += 10;
      doc.setFontSize(10);
      doc.text(t("analysis.pdfDate", { date: new Date().toLocaleDateString(dateLocale) }), margin, currentY);
      currentY += 15;
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text(t("analysis.reportTitle"), margin, currentY);
      currentY += 10;
      doc.setFontSize(11);
      doc.setFont(undefined, 'normal');
      currentY = addTextWithPagination(doc, analysis, currentY, margin, maxWidth);
      if (translation) {
        currentY += 15;
        if (currentY + 20 > pageHeight - margin) { doc.addPage(); currentY = margin; }
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(t("analysis.translationLabel", { lang: selectedLanguage }), margin, currentY);
        currentY += 10;
        doc.setFontSize(11);
        doc.setFont(undefined, 'normal');
        addTextWithPagination(doc, translation, currentY, margin, maxWidth);
      }
      doc.save(`analisi_${survey?.title.replace(/\s+/g, '_')}_${Date.now()}.pdf`);
      toast.success(t("toast.pdfDownloaded"));
    } catch (error) {
      toast.error(t("toast.pdfExportError"));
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
                {t("analysis.title")}
              </h1>
              <p className="text-muted-foreground mt-2">{survey?.title}</p>
            </div>

            <div className="flex gap-2">
              <Button onClick={startAnalysis} disabled={analyzing} variant="hero" className="gap-2">
                {analyzing ? (
                  <><Loader2 className="h-4 w-4 animate-spin" />{t("analysis.analyzing")}</>
                ) : (
                  <><FileText className="h-4 w-4" />{t("analysis.start")}</>
                )}
              </Button>
              <Button onClick={exportToPDF} disabled={!analysis || analyzing} variant="outline" className="gap-2">
                <Download className="h-4 w-4" />
                {t("analysis.exportPDF")}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-2 shadow-[var(--shadow-medium)]">
              <CardHeader>
                <CardTitle>{t("analysis.reportTitle")}</CardTitle>
                <CardDescription>
                  {analysis ? t("analysis.reportDescDone") : t("analysis.reportDescIdle")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {analyzing ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="text-muted-foreground">{t("analysis.analyzingHint")}</p>
                  </div>
                ) : analysis ? (
                  <div className="prose prose-sm max-w-none">
                    <div className="whitespace-pre-wrap text-foreground leading-relaxed">{analysis}</div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">{t("analysis.noAnalysis")}</div>
                )}
              </CardContent>
            </Card>

            <Card className="border-2 shadow-[var(--shadow-medium)]">
              <CardHeader>
                <CardTitle>{t("analysis.translationTitle")}</CardTitle>
                <CardDescription>{t("analysis.translationDesc")}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder={t("analysis.selectLanguage")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="English">English</SelectItem>
                        <SelectItem value="French">French</SelectItem>
                        <SelectItem value="Spanish">Spanish</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button onClick={translateAnalysis} disabled={!analysis || translating} className="gap-2">
                      {translating ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />{t("analysis.translating")}</>
                      ) : (
                        <><Languages className="h-4 w-4" />{t("analysis.translate")}</>
                      )}
                    </Button>
                  </div>

                  <div className="min-h-[400px] border rounded-md p-4 bg-muted/10">
                    {translating ? (
                      <div className="flex flex-col items-center justify-center py-12 space-y-4">
                        <Loader2 className="h-12 w-12 animate-spin text-primary" />
                        <p className="text-muted-foreground">{t("analysis.translatingHint")}</p>
                      </div>
                    ) : translation ? (
                      <div className="prose prose-sm max-w-none">
                        <div className="whitespace-pre-wrap text-foreground leading-relaxed">{translation}</div>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">{t("analysis.noTranslation")}</div>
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
