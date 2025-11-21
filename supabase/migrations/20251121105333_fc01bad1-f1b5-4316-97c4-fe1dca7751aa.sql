-- Modifica la struttura della tabella surveys per supportare domande variabili
ALTER TABLE public.surveys 
  DROP COLUMN question1,
  DROP COLUMN question2,
  DROP COLUMN question3,
  ADD COLUMN questions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Modifica la struttura della tabella survey_responses per supportare risposte variabili
ALTER TABLE public.survey_responses 
  DROP COLUMN response1,
  DROP COLUMN response2,
  DROP COLUMN response3,
  ADD COLUMN responses JSONB NOT NULL DEFAULT '[]'::jsonb;