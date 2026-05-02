import { z } from "zod";
import i18n from "@/i18n/config";

const t = (key: string) => i18n.t(key);

// Schema per validazione domande survey
export const surveyQuestionsSchema = z.array(
  z.string()
    .trim()
    .min(1, () => t("validation.questionEmpty"))
    .max(500, () => t("validation.questionMaxLen"))
)
.min(1, () => t("validation.minOneQuestion"))
.max(20, () => t("validation.maxQuestions"));

// Schema per validazione risposte survey
export const surveyResponsesSchema = z.array(
  z.string()
    .trim()
    .max(2000, () => t("validation.responseMaxLen"))
);

// Funzione helper per validare che il numero di risposte corrisponda al numero di domande
export const validateResponseCount = (responses: string[], questionCount: number) => {
  const nonEmptyResponses = responses.filter(r => r.trim() !== "");
  if (nonEmptyResponses.length === 0) {
    return { valid: false, error: t("validation.atLeastOneResponse") };
  }
  if (responses.length !== questionCount) {
    return { valid: false, error: t("validation.responseCountMismatch") };
  }
  return { valid: true };
};
