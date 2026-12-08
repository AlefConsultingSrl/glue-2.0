import { supabase } from "@/integrations/supabase/client";

export async function publishGlueInterview(surveyId: string): Promise<boolean> {
  const { error } = await supabase.schema("platform").rpc("save_glue_interview", {
    target_survey: surveyId,
  });
  return !error;
}

export async function publishGlueAnalysis(surveyId: string, analysis: string): Promise<boolean> {
  const { error } = await supabase.schema("platform").rpc("save_glue_analysis", {
    target_survey: surveyId,
    analysis_text: analysis,
  });
  return !error;
}
