# Piano: Internazionalizzazione GLUE (IT / EN)

Obiettivo: aggiungere supporto multilingua **Italiano / English** a livello esclusivamente UI/UX, senza alcuna modifica a database, edge functions o logica backend. L'implementazione sarà completa in un'unica passata.

## Approccio tecnico

Useremo **`react-i18next`** (standard de-facto, leggero, zero impatto backend):
- `i18next` + `react-i18next` + `i18next-browser-languagedetector`
- File JSON di traduzione separati per lingua
- Lingua persistita in `localStorage` (chiave `glue-language`)
- Lingua di default: **Italiano** (fallback)
- Rilevamento automatico iniziale dalla lingua del browser

Nessuna modifica a:
- Database / tabelle / RLS
- Edge functions (`analyze-survey`, `translate-analysis`, `delete-user`)
- Contenuti dinamici (titoli survey, domande, risposte, report AI — restano nella lingua in cui sono stati creati)

## Struttura file

```text
src/
  i18n/
    config.ts              → setup i18next
    locales/
      it.json              → tutte le stringhe IT
      en.json              → tutte le stringhe EN
  components/
    LanguageSwitcher.tsx   → pulsante switch IT 🇮🇹 / EN 🇬🇧
```

`src/main.tsx` importerà `./i18n/config` per inizializzare i18n all'avvio.

## Switch lingua (UI/UX)

Componente `LanguageSwitcher` integrato nella `Navigation` (in alto a destra, prima del bottone "Esci"):
- Toggle compatto a due stati: `IT | EN` con bandierine
- Stile coerente col design system (rounded, palette Amber/Azure)
- Click → cambia lingua immediatamente, salva in localStorage, aggiorna tutta la UI senza reload
- Visibile sia per Admin che per User
- Anche nella pagina `/auth` (Login) viene mostrato in alto a destra, così l'utente può scegliere la lingua prima di accedere

## Stringhe da tradurre (copertura 100%)

Tutte le stringhe italiane hardcoded in:

**Pagine** (10 file):
- `Auth.tsx` — login admin/user, tabs, placeholder, messaggi toast
- `Index.tsx` — landing
- `Dashboard.tsx` — pannello admin
- `Profile.tsx` — gestione profilo
- `Users.tsx` — lista utenti, dialog eliminazione, selezione multipla
- `SurveysAdmin.tsx` — CRUD survey, builder domande
- `Surveys.tsx` — compilazione survey
- `SurveyAnalysis.tsx` — analisi AI, traduzione, export PDF
- `ReportArchive.tsx` — archivio report
- `NotFound.tsx` — 404

**Componenti**:
- `Navigation.tsx` — voci menu (Profilo, Utenti, Survey Admin, Compila Survey, Esci)

**Validazione** (`src/lib/surveyValidation.ts`):
- Messaggi di errore Zod tradotti dinamicamente

**Toast / messaggi runtime**:
- Tutti i `toast.success(...)` / `toast.error(...)` usano `t('...')`

## Organizzazione chiavi traduzioni

Namespace per area, struttura piatta e leggibile:

```json
{
  "common": { "save": "Salva", "cancel": "Annulla", "delete": "Elimina", "loading": "Caricamento...", ... },
  "nav": { "profile": "Profilo", "users": "Utenti", "surveysAdmin": "Survey Admin", "fillSurvey": "Compila Survey", "logout": "Esci" },
  "auth": { "title": "Accedi", "tabUser": "Compila Survey", "tabAdmin": "Amministratore", ... },
  "dashboard": { ... },
  "users": { ... },
  "surveysAdmin": { ... },
  "surveys": { ... },
  "analysis": { ... },
  "reports": { ... },
  "validation": { "maxQuestions": "Massimo 20 domande per survey", ... },
  "toast": { "loginSuccess": "Accesso effettuato con successo!", ... }
}
```

Ogni chiave esiste sia in `it.json` sia in `en.json` con traduzione professionale e contestualizzata.

## Cosa NON viene tradotto (per design)

- Contenuti utente generati: titoli survey, testi domande, risposte → restano nella lingua originale di creazione
- Output AI dei report → restano nella lingua di generazione (l'utente può comunque usare il pulsante "Traduci" già esistente)
- Email di sistema (lato auth Supabase)
- Il marchio "GLUE" e claim ufficiali

## Esecuzione (atomica, single-shot)

Una volta approvato il piano, in una sola passata:

1. Installazione dipendenze: `i18next`, `react-i18next`, `i18next-browser-languagedetector`
2. Creazione `src/i18n/config.ts` + `locales/it.json` + `locales/en.json` (file completi)
3. Creazione `src/components/LanguageSwitcher.tsx`
4. Inclusione i18n in `src/main.tsx`
5. Inserimento `<LanguageSwitcher />` in `Navigation.tsx` e in `Auth.tsx`
6. Refactor di tutti i 10 file pages + Navigation + surveyValidation per sostituire stringhe hardcoded con `t('chiave')`
7. Salvataggio memoria: regola "piattaforma bilingue IT/EN, default IT, switch in nav"

Nessun cambiamento DB, nessuna migrazione, nessuna edge function toccata.

## Conferma richiesta

Confermi questo piano? Una volta approvato procedo all'implementazione completa in un'unica risposta.