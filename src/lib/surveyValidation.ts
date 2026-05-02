import { z } from "zod";
import i18n from "@/i18n/config";

// Schema factories — costruiti al volo così le traduzioni riflettono la lingua attuale
export const getSurveyQuestionsSchema = () =>
  z.array(
    z.string()
      .trim()
      .min(1, i18n.t("validation.questionEmpty"))
      .max(500, i18n.t("validation.questionMaxLen"))
  )
  .min(1, i18n.t("validation.minOneQuestion"))
  .max(20, i18n.t("validation.maxQuestions"));

export const getSurveyResponsesSchema = () =>
  z.array(
    z.string()
      .trim()
      .max(2000, i18n.t("validation.responseMaxLen"))
  );

// Backwards-compat exports (proxy che invocano la factory ad ogni .parse)
export const surveyQuestionsSchema = {
  parse: (data: unknown) => getSurveyQuestionsSchema().parse(data),
  safeParse: (data: unknown) => getSurveyQuestionsSchema().safeParse(data),
} as unknown as ReturnType<typeof getSurveyQuestionsSchema>;

export const surveyResponsesSchema = {
  parse: (data: unknown) => getSurveyResponsesSchema().parse(data),
  safeParse: (data: unknown) => getSurveyResponsesSchema().safeParse(data),
} as unknown as ReturnType<typeof getSurveyResponsesSchema>;

export const validateResponseCount = (responses: string[], questionCount: number) => {
  const nonEmptyResponses = responses.filter(r => r.trim() !== "");
  if (nonEmptyResponses.length === 0) {
    return { valid: false, error: i18n.t("validation.atLeastOneResponse") };
  }
  if (responses.length !== questionCount) {
    return { valid: false, error: i18n.t("validation.responseCountMismatch") };
  }
  return { valid: true };
};
