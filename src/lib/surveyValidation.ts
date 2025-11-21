import { z } from "zod";

// Schema per validazione domande survey
export const surveyQuestionsSchema = z.array(
  z.string()
    .trim()
    .min(1, "La domanda non può essere vuota")
    .max(500, "La domanda non può superare i 500 caratteri")
)
.min(1, "Deve esserci almeno una domanda")
.max(20, "Non puoi creare più di 20 domande");

// Schema per validazione risposte survey
export const surveyResponsesSchema = z.array(
  z.string()
    .trim()
    .max(2000, "La risposta non può superare i 2000 caratteri")
);

// Funzione helper per validare che il numero di risposte corrisponda al numero di domande
export const validateResponseCount = (responses: string[], questionCount: number) => {
  const nonEmptyResponses = responses.filter(r => r.trim() !== "");
  if (nonEmptyResponses.length === 0) {
    return { valid: false, error: "Almeno una risposta deve essere compilata" };
  }
  if (responses.length !== questionCount) {
    return { valid: false, error: "Il numero di risposte non corrisponde al numero di domande" };
  }
  return { valid: true };
};
