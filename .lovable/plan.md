
# Sotto-admin & Super-admin

Aggiungo un terzo livello di ruolo: **sub_admin**. Tutto in un'unica passata, senza step intermedi.

## Modello ruoli (3 stati mutuamente esclusivi nella UI)
- **user** — compila survey (come ora)
- **sub_admin** — può fare tutto quello che fa un user, più: creare/modificare/eliminare le **proprie** survey e vedere risposte/analisi/report **solo delle proprie** survey
- **super_admin** — equivalente all'admin attuale: vede e gestisce tutto, gestisce gli utenti e i ruoli

Gli admin attuali vengono migrati a **super_admin**.

## Database (migration unica)

1. Rinomino il valore enum `admin` → `super_admin` e aggiungo `sub_admin` ad `app_role`.
2. Aggiungo helper SQL:
   - `is_admin(uid)` = super_admin OR sub_admin
   - `owns_survey(uid, survey_id)` = creator_id match
3. Riscrivo le **RLS** di:
   - `surveys`: SELECT → super_admin tutto, sub_admin solo le proprie, utenti solo `is_active`. INSERT → super_admin o sub_admin (con `creator_id = auth.uid()`). UPDATE/DELETE → super_admin tutto, sub_admin solo le proprie.
   - `survey_responses`: super_admin tutto, sub_admin solo risposte a survey di cui è owner.
   - `survey_analyses` e `survey_reports`: stessa logica (super_admin tutto, sub_admin solo per le proprie survey).
4. Edge function `delete-user` continua a richiedere super_admin (sub_admin non può cancellare utenti).

## Frontend

- **`useUserRole`**: ritorna `{ role, isSuperAdmin, isSubAdmin, isAnyAdmin, loading }`.
- **`Navigation`**: link "Utenti" solo per super_admin; "Survey Admin", "Report" e "Dashboard" per super_admin e sub_admin.
- **`Users.tsx`**: nuova colonna **Ruolo** con un controllo a 3 stati (segmented buttons): `User` / `Sub-admin` / `Super-admin`. Un click cambia il ruolo (chiama backend: rimuove vecchio ruolo, inserisce nuovo). Selezione multipla per eliminare resta invariata, ma esclude qualunque admin (sub o super).
- **`Surveys.tsx`** (compilazione): invariato.
- **`SurveysAdmin.tsx`**: la query filtra automaticamente via RLS (sub_admin vede solo le sue). All'INSERT viene passato `creator_id = auth.uid()`. Bottoni edit/delete sempre visibili: le RLS bloccano lato DB.
- **`SurveyAnalysis.tsx` / `ReportArchive.tsx` / `Dashboard.tsx`**: nessuna modifica logica — RLS limita già i dati visibili al sub_admin.
- Stringhe i18n: aggiunte `users.role.user`, `users.role.subAdmin`, `users.role.superAdmin`, badge e tooltip — sia IT che EN.

## Migrazione dati
Gli utenti che oggi hanno `role = 'admin'` diventano `role = 'super_admin'` (gestito dal rename dell'enum value).

## Cosa NON cambia
- Flusso compilazione survey, validazioni, generazione report AI, traduzioni, storage bucket, edge functions logica AI.
- Sub_admin **non** può gestire utenti né vedere/modificare survey altrui.

Confermi? Procedo con migration + tutte le modifiche frontend in una sola passata.
