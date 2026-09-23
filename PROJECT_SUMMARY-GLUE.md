# GLUE Insight Hub

Piattaforma web per raccogliere risposte a survey (questionari aperti) e generare report di analisi con intelligenza artificiale.

Pensata per eventi e sessioni di ascolto: i partecipanti compilano un questionario tramite un codice, gli amministratori gestiscono le survey e ottengono un report sintetico di ciò che è emerso collettivamente.

Tagline: *Sticking together like GLUE*.

---

## Cosa fa

1. Un admin crea una survey (titolo + domande a risposta aperta) e ottiene un **codice**.
2. I partecipanti accedono con quel codice, senza registrazione obbligatoria, e compilano le domande.
3. L’admin congela la survey, esporta le risposte e avvia l’**analisi AI**.
4. Il report (KPI per domanda + analisi qualitativa) si può tradurre, scaricare in PDF e archiviare.

---

## Ruoli

| Ruolo | Accesso |
| --- | --- |
| **Partecipante / ospite** | Entra con codice survey (email facoltativa). Compila e viene disconnesso. |
| **Sub-admin** | Crea e gestisce solo le proprie survey. Compila survey. Non gestisce utenti. |
| **Super-admin** | Gestisce tutte le survey, gli utenti e i ruoli. |

---

## Funzionalità

### Accesso

- Landing page con logo GLUE e ingresso in piattaforma.
- **Codice survey**: login anonimo, sblocco della survey, etichetta rispondente (email oppure `guest - IP`).
- **Amministratore**: login email + password.
- Interfaccia in **italiano e inglese**.

### Compilazione survey

- Pagina dedicata (`/survey/:id`) per il partecipante, senza menu admin.
- Domande a testo libero (max 20 domande, 500 caratteri ciascuna; risposta max 2000 caratteri).
- Una sola risposta per utente per survey.
- Admin e sub-admin compilano anche dalla lista survey; i sub-admin possono sbloccare survey di altri con codice.

### Gestione survey (admin)

- Creazione, modifica domande (solo se attiva), eliminazione.
- Codice univoco copiabile.
- **Congela / riapri**: una survey congelata non è più compilabile né modificabile.
- Filtri per titolo, stato (attiva / congelata) e intervallo di date.
- Il sub-admin vede solo le survey che ha creato.

### Analisi e report

- Analisi AI (Claude) sulle risposte anonimizzate in CSV:
  - **Sezione 1**: un KPI per domanda, con i 3 risultati più significativi.
  - **Sezione 2**: analisi qualitativa (temi, pattern, divergenze, toni impliciti).
- Traduzione del report in inglese, francese, spagnolo.
- Esportazione PDF (analisi + eventuale traduzione).
- Salvataggio automatico del PDF in archivio.
- **Archivio report**: elenco, download, eliminazione.
- Export CSV delle risposte grezze.

### Gestione utenti (solo super-admin)

- Elenco profili con ricerca per nome/email.
- Assegnazione ruolo: user, sub-admin, super-admin.
- Eliminazione utenti (e risposte associate); gli admin non sono selezionabili per la cancellazione.

### Profilo

- Aggiornamento nome e email (solo admin).

---

## Flusso tipico

```
Admin crea survey → condivide il codice
        ↓
Partecipante accede col codice → compila → invia
        ↓
Admin congela la survey
        ↓
Avvia analisi AI → traduce (opzionale) → PDF in archivio
```

---

## Tecnologie principali

| Area | Scelta |
| --- | --- |
| **Frontend** | React 18, Vite, TypeScript |
| **Routing** | React Router (SPA) |
| **UI** | Tailwind CSS, shadcn/ui (Radix), Lucide |
| **Form / validazione** | Zod (domande e risposte) |
| **i18n** | i18next + react-i18next (IT / EN, rilevamento lingua) |
| **Backend** | Supabase: Auth, Postgres, RLS, Storage, Edge Functions |
| **AI** | Anthropic Claude (`claude-sonnet-4-5`) via Edge Functions |
| **PDF** | jsPDF lato client, poi upload su Storage |
| **Auth partecipanti** | Supabase Anonymous Auth |

TanStack Query è montato a livello app; le pagine parlano in gran parte direttamente con il client Supabase.

---

## Scelte architetturali

### SPA + BaaS

Niente backend applicativo proprio. Il browser parla con Supabase; le operazioni privilegiate (analisi AI, traduzione, cancellazione utenti) stanno su Edge Functions Deno, con le API key Anthropic e il service role solo lato server.

### Ruoli e autorizzazione

I ruoli non sono nel profilo: tabella `user_roles` + enum `app_role` (`super_admin`, `sub_admin`, `user`).

Le policy RLS usano funzioni `SECURITY DEFINER` (`is_super_admin`, `is_sub_admin`, `is_any_admin`, `owns_survey`, `has_role`) per evitare ricorsione e per isolare il sub-admin alle survey di cui è `creator_id`. Il frontend replica i gate (redirect, menu), ma il vincolo reale è sul database.

### Due modi di entrare

- **Admin**: email + password, sessione persistente, dashboard.
- **Partecipante**: `signInAnonymously`, sblocco survey per codice, pagina standalone senza navigazione admin. Dopo l’invio (o se già risposto) sessione e sblocchi locali vengono puliti.

L’accesso alla survey non è un elenco pubblico: il codice è generato dal DB (trigger `surveys_set_code`, 6 caratteri univoci). Gli ID sbloccati restano in `localStorage` per utente. L’etichetta rispondente è email opzionale oppure `guest - IP`.

### Ciclo di vita della survey

Stato esplicito `is_active` / `is_frozen`: congelata non è compilabile né modificabile. Una risposta per utente per survey (vincolo unique). Domande e risposte sono JSON array, non tabelle normalizzate: il questionario è a testo libero e di lunghezza variabile (max 20 domande).

### Analisi AI fuori dal client

`analyze-survey` (JWT richiesto) carica le risposte, le anonimizza in CSV (solo testo, nessun identificativo) e chiede a Claude un report in due sezioni. Il testo va in `survey_analyses` (upsert per survey). `translate-analysis` traduce il report senza cambiarne la struttura. Retry con backoff sui 529 Anthropic.

Il PDF nasce nel browser (jsPDF) e viene salvato nel bucket `survey-reports` + riga in `survey_reports`. L’export CSV grezzo è un download locale, senza passare dall’AI.

### Cancellazione utenti

`delete-user` verifica che il chiamante sia `super_admin`, poi usa il service role per cancellare account Auth e dati collegati. `verify_jwt` è disabilitato sulla function: l’auth è controllata a mano nell’handler.

### UI e i18n

Pagine per route (`/dashboard`, `/surveys-admin`, `/survey/:id`, …). Componenti UI da shadcn; logica di ruolo in `useUserRole`. Stringhe in `src/i18n/locales` (IT default, EN), lingua in `localStorage`.

---

## Dati principali

- `surveys` — titolo, domande, codice, creatore, attiva/congelata
- `survey_responses` — risposte e etichetta rispondente
- `survey_analyses` — testo dell’analisi AI
- `survey_reports` — PDF in storage `survey-reports`
- `profiles` / `user_roles` — anagrafica e ruoli
