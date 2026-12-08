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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Lock, Unlock, Database, FileText, Filter } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { surveyQuestionsSchema } from "@/lib/surveyValidation";
import { getStandaloneSurveyPath } from "@/lib/surveyAccess";
import { isAdminRole, readPlatformRole } from "@/lib/platformRole";

const SurveysAdmin = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedSurvey, setSelectedSurvey] = useState<any>(null);
  const [newSurvey, setNewSurvey] = useState({ title: "", questions: [""] });
  const [editSurvey, setEditSurvey] = useState({ questions: [""] });

  const [filterTitle, setFilterTitle] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  const [restrictCreatorId, setRestrictCreatorId] = useState<string | null>(null);

  useEffect(() => {
    const checkAdminAndLoadSurveys = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/"); return; }
      const role = await readPlatformRole(session.user.id);
      if (!isAdminRole(role)) {
        toast.error(t("toast.accessDenied"));
        navigate(getStandaloneSurveyPath(session.user.id), { replace: true });
        return;
      }
      const restrict = role === "super_admin" ? null : session.user.id;
      setRestrictCreatorId(restrict);
      await loadSurveys(restrict);
    };
    checkAdminAndLoadSurveys();
  }, [navigate, t]);

  const loadSurveys = async (restrictToCreatorId: string | null = restrictCreatorId) => {
    let query = supabase.from('surveys').select('*').order('created_at', { ascending: false });
    if (restrictToCreatorId) query = query.eq('creator_id', restrictToCreatorId);
    const { data } = await query;
    if (data) setSurveys(data);
    setLoading(false);
  };

  const createSurvey = async () => {
    if (!newSurvey.title.trim()) {
      toast.error(t("toast.titleRequired"));
      return;
    }
    const validQuestions = newSurvey.questions.filter(q => q.trim() !== "");
    try {
      surveyQuestionsSchema.parse(validQuestions);
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || t("validation.questionRequired");
      toast.error(errorMessage);
      return;
    }
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t("toast.notAuthenticated"));
      const { error } = await supabase.from('surveys').insert({
        title: newSurvey.title, questions: validQuestions, creator_id: user.id, code: ""
      });
      if (error) throw error;
      toast.success(t("toast.surveyCreated"));
      setDialogOpen(false);
      setNewSurvey({ title: "", questions: [""] });
      await loadSurveys();
    } catch (error: any) {
      toast.error(error.message || t("toast.surveyCreateError"));
    }
  };

  const toggleFreeze = async (surveyId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase.from('surveys').update({ is_frozen: !currentStatus, is_active: currentStatus }).eq('id', surveyId);
      if (error) throw error;
      toast.success(currentStatus ? t("toast.surveyFrozen") : t("toast.surveyReopened"));
      await loadSurveys();
    } catch (error: any) {
      toast.error(t("toast.statusUpdateError"));
    }
  };

  const deleteSurvey = async (surveyId: string) => {
    if (!confirm(t("surveysAdmin.confirmDelete"))) return;
    try {
      const { error } = await supabase.from('surveys').delete().eq('id', surveyId);
      if (error) throw error;
      toast.success(t("toast.surveyDeleted"));
      await loadSurveys();
    } catch (error: any) {
      toast.error(t("toast.surveyDeleteError"));
    }
  };

  const exportDatabase = async (survey: any) => {
    try {
      const { data: responses } = await supabase.from('survey_responses').select('*').eq('survey_id', survey.id);
      if (!responses || responses.length === 0) {
        toast.error(t("toast.noResponses"));
        return;
      }
      const questions = survey.questions as string[];
      const escapeCsvValue = (val: string) => {
        if (!val) return '""';
        return `"${val.replace(/"/g, '""')}"`;
      };
      const csvContent = [
        questions.map(escapeCsvValue).join(","),
        ...responses.map(r => {
          const responseArray = r.responses as string[];
          return responseArray.map(escapeCsvValue).join(",");
        })
      ].join("\n");
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `survey_${survey.title.replace(/\s+/g, '_')}_${Date.now()}.csv`;
      link.click();
      toast.success(t("toast.dbExported"));
    } catch (error: any) {
      toast.error(t("toast.exportError"));
    }
  };

  const openEditDialog = (survey: any) => {
    if (survey.is_frozen) {
      toast.error(t("toast.cannotEditFrozen"));
      return;
    }
    setSelectedSurvey(survey);
    setEditSurvey({ questions: survey.questions || [""] });
    setEditDialogOpen(true);
  };

  const updateSurveyQuestions = async () => {
    const validQuestions = editSurvey.questions.filter(q => q.trim() !== "");
    try {
      surveyQuestionsSchema.parse(validQuestions);
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || t("validation.questionRequired");
      toast.error(errorMessage);
      return;
    }
    try {
      const { error } = await supabase.from('surveys').update({ questions: validQuestions }).eq('id', selectedSurvey.id);
      if (error) throw error;
      toast.success(t("toast.questionsUpdated"));
      setEditDialogOpen(false);
      await loadSurveys();
    } catch (error: any) {
      toast.error(t("toast.questionsUpdateError"));
    }
  };

  const filteredSurveys = surveys.filter((survey) => {
    if (filterTitle && !survey.title.toLowerCase().includes(filterTitle.toLowerCase())) return false;
    if (filterStatus === "active" && survey.is_frozen) return false;
    if (filterStatus === "frozen" && !survey.is_frozen) return false;
    const surveyDate = new Date(survey.created_at);
    if (filterDateFrom) {
      const fromDate = new Date(filterDateFrom);
      if (surveyDate < fromDate) return false;
    }
    if (filterDateTo) {
      const toDate = new Date(filterDateTo);
      toDate.setHours(23, 59, 59, 999);
      if (surveyDate > toDate) return false;
    }
    return true;
  });

  const dateLocale = i18n.language?.startsWith("en") ? "en-US" : "it-IT";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              {t("surveysAdmin.title")}
            </h1>

            <div className="flex gap-2">
              <Button variant="outline" className="gap-2" onClick={() => navigate('/report-archive')}>
                <FileText className="h-4 w-4" />
                {t("surveysAdmin.reportArchive")}
              </Button>

              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="hero" className="gap-2">
                    <Plus className="h-4 w-4" />
                    {t("surveysAdmin.createNew")}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>{t("surveysAdmin.insertRequests")}</DialogTitle>
                    <DialogDescription>{t("surveysAdmin.createDialogDesc")}</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">{t("surveysAdmin.surveyTitle")}</Label>
                      <Input id="title" value={newSurvey.title} onChange={(e) => setNewSurvey({ ...newSurvey, title: e.target.value })}
                        placeholder={t("surveysAdmin.surveyTitlePlaceholder")} />
                    </div>

                    <div className="space-y-4">
                      <Label>{t("surveysAdmin.questions")}</Label>
                      {newSurvey.questions.map((question, index) => (
                        <div key={index} className="flex gap-2">
                          <Textarea value={question}
                            onChange={(e) => {
                              const newQuestions = [...newSurvey.questions];
                              newQuestions[index] = e.target.value;
                              setNewSurvey({ ...newSurvey, questions: newQuestions });
                            }}
                            placeholder={t("surveysAdmin.questionPlaceholder", { n: index + 1 })}
                            rows={3} />
                          {newSurvey.questions.length > 1 && (
                            <Button type="button" variant="ghost" size="sm"
                              onClick={() => {
                                const newQuestions = newSurvey.questions.filter((_, i) => i !== index);
                                setNewSurvey({ ...newSurvey, questions: newQuestions });
                              }} className="text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                      <Button type="button" variant="outline"
                        onClick={() => setNewSurvey({ ...newSurvey, questions: [...newSurvey.questions, ""] })}
                        className="w-full gap-2">
                        <Plus className="h-4 w-4" />
                        {t("surveysAdmin.addQuestion")}
                      </Button>
                    </div>

                    <Button variant="hero" onClick={createSurvey} className="w-full">
                      {t("surveysAdmin.activate")}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                {t("surveysAdmin.filters")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="filter-title">{t("surveysAdmin.filterTitle")}</Label>
                  <Input id="filter-title" placeholder={t("surveysAdmin.filterTitlePlaceholder")} value={filterTitle} onChange={(e) => setFilterTitle(e.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-status">{t("surveysAdmin.filterStatus")}</Label>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger id="filter-status">
                      <SelectValue placeholder={t("surveysAdmin.filterAll")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("surveysAdmin.filterAll")}</SelectItem>
                      <SelectItem value="active">{t("surveysAdmin.filterActive")}</SelectItem>
                      <SelectItem value="frozen">{t("surveysAdmin.filterFrozen")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-date-from">{t("surveysAdmin.filterDateFrom")}</Label>
                  <Input id="filter-date-from" type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-date-to">{t("surveysAdmin.filterDateTo")}</Label>
                  <Input id="filter-date-to" type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-none">
            <CardHeader>
              <CardTitle>{t("surveysAdmin.archived")}</CardTitle>
              <CardDescription>{t("surveysAdmin.archivedDesc", { count: filteredSurveys.length })}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("surveysAdmin.tableTitle")}</TableHead>
                    <TableHead>{t("surveysAdmin.tableCode", "Codice")}</TableHead>
                    <TableHead>{t("surveysAdmin.tableCreated")}</TableHead>
                    <TableHead>{t("surveysAdmin.tableStatus")}</TableHead>
                    <TableHead className="text-right">{t("surveysAdmin.tableActions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSurveys.map((survey) => (
                    <TableRow key={survey.id}>
                      <TableCell
                        className={`font-medium ${!survey.is_frozen ? 'cursor-pointer hover:text-primary underline' : ''}`}
                        onClick={() => !survey.is_frozen && openEditDialog(survey)}>
                        {survey.title}
                      </TableCell>
                      <TableCell>
                        <code
                          className="px-2 py-1 rounded bg-muted font-mono text-sm cursor-pointer hover:bg-muted/70"
                          onClick={() => { navigator.clipboard.writeText(survey.code); toast.success(t("surveysAdmin.codeCopied", "Codice copiato")); }}
                          title={t("surveysAdmin.copyCode", "Clicca per copiare")}
                        >
                          {survey.code}
                        </code>
                      </TableCell>
                      <TableCell>{new Date(survey.created_at).toLocaleDateString(dateLocale)}</TableCell>
                      <TableCell>
                        {survey.is_frozen ? (
                          <Badge variant="secondary"><Lock className="h-3 w-3 mr-1" />{t("surveysAdmin.frozen")}</Badge>
                        ) : (
                          <Badge variant="default" className="bg-primary"><Unlock className="h-3 w-3 mr-1" />{t("surveysAdmin.active")}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={survey.is_frozen ? t("surveysAdmin.actionReopen") : t("surveysAdmin.actionFreeze")}
                                onClick={() => toggleFreeze(survey.id, survey.is_frozen)}
                              >
                                {survey.is_frozen ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {survey.is_frozen ? t("surveysAdmin.actionReopen") : t("surveysAdmin.actionFreeze")}
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={t("surveysAdmin.actionExport")}
                                onClick={() => exportDatabase(survey)}
                              >
                                <Database className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t("surveysAdmin.actionExport")}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={t("surveysAdmin.actionAnalysis")}
                                onClick={() => navigate(`/surveys-admin/analysis/${survey.id}`)}
                              >
                                <FileText className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t("surveysAdmin.actionAnalysis")}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="destructive"
                                size="sm"
                                aria-label={t("surveysAdmin.actionDelete")}
                                onClick={() => deleteSurvey(survey.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t("surveysAdmin.actionDelete")}</TooltipContent>
                          </Tooltip>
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

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("surveysAdmin.editDialogTitle", { title: selectedSurvey?.title })}</DialogTitle>
            <DialogDescription>{t("surveysAdmin.editDialogDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-4">
              <Label>{t("surveysAdmin.questions")}</Label>
              {editSurvey.questions.map((question, index) => (
                <div key={index} className="flex gap-2">
                  <Textarea value={question}
                    onChange={(e) => {
                      const newQuestions = [...editSurvey.questions];
                      newQuestions[index] = e.target.value;
                      setEditSurvey({ ...editSurvey, questions: newQuestions });
                    }}
                    placeholder={t("surveysAdmin.questionPlaceholder", { n: index + 1 })}
                    rows={3} />
                  {editSurvey.questions.length > 1 && (
                    <Button type="button" variant="ghost" size="sm"
                      onClick={() => {
                        const newQuestions = editSurvey.questions.filter((_, i) => i !== index);
                        setEditSurvey({ ...editSurvey, questions: newQuestions });
                      }} className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              <Button type="button" variant="outline"
                onClick={() => setEditSurvey({ ...editSurvey, questions: [...editSurvey.questions, ""] })}
                className="w-full gap-2">
                <Plus className="h-4 w-4" />
                {t("surveysAdmin.addQuestion")}
              </Button>
            </div>

            <Button variant="hero" onClick={updateSurveyQuestions} className="w-full">
              {t("surveysAdmin.confirmEdit")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SurveysAdmin;
