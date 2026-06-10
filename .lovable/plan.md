## Diagnosi
Sulla tabella `public.user_roles` esiste una sola policy `SELECT` che richiede `has_role(auth.uid(), 'super_admin')`. Di conseguenza:

- Un **super_admin** legge correttamente i propri ruoli (la policy passa).
- Un **sotto-admin** (o un user normale) non può leggere nemmeno la propria riga: la query torna `[]`.

Effetti a cascata sul sotto-admin:
- `useUserRole` non trova "sub_admin" → imposta `role = "user"` → `isAnyAdmin = false` → la `Navigation` nasconde il pulsante "Survey Admin".
- Su `/surveys-admin` il check `select role ... in ('super_admin','sub_admin')` ritorna vuoto → toast "accesso negato" + redirect a `/surveys`.
- Stesso problema su `/report-archive`.

Nessun problema sulle policy di `surveys`, `survey_reports`, `survey_analyses`, `survey_responses`: usano funzioni `SECURITY DEFINER` (`is_super_admin`, `is_sub_admin`, `owns_survey`) che bypassano RLS, quindi una volta sbloccata la lettura del ruolo tutto il resto funziona.

## Fix (una sola migration)

Aggiungere alla tabella `user_roles` una policy `SELECT` che permetta a ogni utente autenticato di leggere **solo le proprie righe**:

```sql
CREATE POLICY "Users can view own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
```

La policy esistente "Admins can view all roles" resta invariata (i super_admin continuano a vedere tutto per la pagina Users). Le due policy SELECT sono in OR, quindi nessuna regressione.

## Cosa NON tocco
- Nessuna modifica al frontend: hook, Navigation, SurveysAdmin, ReportArchive, Users restano come sono.
- Nessuna modifica alle altre policy né alle funzioni `SECURITY DEFINER`.
- Nessuna modifica ai dati esistenti.

## Verifica post-fix
1. Login come sotto-admin → la nav mostra "Survey Admin" e "Profilo".
2. Apertura di `/surveys-admin` → vede solo le proprie survey (filtro già in vigore).
3. Apertura di `/report-archive` → vede solo i report delle proprie survey (RLS già a posto).
4. Login come super_admin → continua a vedere tutto, inclusa la pagina Users.