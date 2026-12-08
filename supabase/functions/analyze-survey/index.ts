import { createClient } from "https://esm.sh/@supabase/supabase-js@2.84.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { surveyId } = await req.json();
    
    if (!surveyId) {
      throw new Error('Survey ID is required');
    }

    const anthropicApiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!anthropicApiKey) {
      throw new Error('ANTHROPIC_API_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const secretKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default as string | undefined;
    if (!supabaseUrl || !secretKey) {
      throw new Error('SUPABASE_URL or SUPABASE_SECRET_KEYS not configured');
    }
    const publishableKey = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default as string | undefined;
    const authHeader = req.headers.get('Authorization');
    if (!publishableKey || !authHeader) {
      throw new Error('Unauthorized');
    }
    const callerClient = createClient(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) throw new Error('Unauthorized');
    const { data: profile } = await callerClient.schema('platform').from('profiles').select('role').eq('id', caller.id).maybeSingle();
    if (profile?.role !== 'super_admin' && profile?.role !== 'sub_admin') {
      throw new Error('Forbidden');
    }

    const supabase = createClient(supabaseUrl, secretKey);

    // Get survey details
    const { data: survey, error: surveyError } = await supabase
      .from('surveys')
      .select('*')
      .eq('id', surveyId)
      .single();

    if (surveyError) throw surveyError;
    if (profile?.role === 'sub_admin' && survey.creator_id !== caller.id) {
      throw new Error('Forbidden');
    }

    // Get all responses
    const { data: surveyResponses, error: responsesError } = await supabase
      .from('survey_responses')
      .select('*')
      .eq('survey_id', surveyId);

    if (responsesError) throw responsesError;

    const questions = survey.questions as string[];

    if (!surveyResponses || surveyResponses.length === 0) {
      throw new Error('Nessuna risposta da analizzare');
    }

    // Prepare proper CSV format with quoted values to handle commas
    const escapeCsvValue = (val: string) => {
      if (!val) return '""';
      // Escape double quotes by doubling them and always wrap in quotes
      return `"${val.replace(/"/g, '""')}"`;
    };

    const csvData = [
      questions.map(escapeCsvValue).join(","),
      ...surveyResponses.map(r => {
        const responseArray = r.responses as string[];
        return responseArray.map(escapeCsvValue).join(",");
      })
    ].join("\n");

    const systemPrompt = `Analizza il database allegato che contiene le risposte di partecipanti a un evento. Il database è in formato CSV.

STRUTTURA DEL CSV:
- La prima riga contiene le domande del questionario.
- Ogni riga successiva rappresenta le risposte di un partecipante (le righe sono anonimizzate: non ci sono elementi identificativi dei partecipanti, soltanto le loro risposte).
- Il numero di colonne varia in base al numero di domande nel questionario (ogni colonna corrisponde a una domanda).

Il tuo compito è esaminare l'insieme delle risposte per identificare autonomamente gli aspetti più significativi emersi. Valuta il peso relativo di ciascuna domanda considerando sia la rilevanza numerica delle risposte che la loro gravità o intensità. Individua pattern ricorrenti, temi comuni e divergenze, attribuendo uguale importanza sia alle convergenze che alle differenze di opinione quando rilevanti per numerosità o peso.
La tua analisi dovrà dividersi in due sezioni.

SEZIONE 1
Identificare un principali KPI per ogni domanda (esempio: se le domande sono 3, identifica 3 KPIs, se le domande sono 2 identifica 2 KPIs, eccetera). Il KPI dovrà essere sintetico e significativo in relazione alla domanda per cui l'hai pensato.
Nella sezione 1, elenca ogni singolo KPI con i primi 3 risultati più significativi.
La sezione 1 dovrà avere un massimo di 100 parole.
Utilizza un tono neutro e distaccato e uno stile schematico, sullo stile di un sommario.

SEZIONE 2
Effettui un'analisi più dettagliata dei contenuti del database, analizzandoli in maniera complessiva e non strutturata.
Nell'analisi considera sia i significati espliciti che quelli impliciti: leggi tra le righe per cogliere sfumature, toni emotivi, accostamenti semantici e simbolici. Cerca attivamente collegamenti trasversali tra le risposte a domande diverse, identificando come i temi si intrecciano attraverso l'intero database.
Quando presenti i risultati, indica la distribuzione delle posizioni emerse attraverso riferimenti proporzionali (es. "la maggioranza", "una parte consistente", "alcuni") e dai peso alle risposte che mostrano particolare intensità o gravità, anche se numericamente minoritarie.
Questa analisi dovrà avere un massimo di 500 parole che restituisca alla room un riflesso fedele di ciò che è emerso collettivamente. Organizza il testo per facilitarne la lettura: utilizza paragrafi distinti, titoli e sottotitoli che identifichino i temi emersi, ed elenchi quando appropriato. Non utilizzare mai caratteri speciali per la formattazione (evita simboli come asterischi, cancelletti o simili): scrivi titoli e sottotitoli come testo normale, usa numeri o trattini semplici per gli elenchi.

Non menzionare i metodi o gli strumenti di analisi che hai utilizzato: concentrati esclusivamente su cosa le risposte rivelano.

Utilizza un tono distaccato e professionale, che sia osservativo senza risultare giudicante. Presenta i risultati con chiarezza e rispetto per le diverse voci emerse, mantenendo un registro neutrale ma accessibile.

REPORT
Come outcome, produci un report che mostri nell'ordine:
- SEZIONE 1
- SEZIONE 2`;

    console.log('Calling Anthropic API for survey:', surveyId);

    // Retry logic for overloaded API (529 errors)
    let anthropicResponse: Response | null = null;
    let retryCount = 0;
    const maxRetries = 3;
    
    while (retryCount <= maxRetries) {
      anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicApiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 4096,
          system: systemPrompt,
          messages: [
            {
              role: 'user',
              content: `Ecco il database delle risposte in formato CSV:\n\n${csvData}`
            }
          ]
        })
      });

      if (anthropicResponse.ok) {
        break;
      }

      const errorText = await anthropicResponse.text();
      console.error('Anthropic API error:', anthropicResponse.status, errorText);
      
      // If it's a 529 (overloaded) error, retry with exponential backoff
      if (anthropicResponse.status === 529 && retryCount < maxRetries) {
        const waitTime = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
        console.log(`API overloaded, retrying in ${waitTime}ms (attempt ${retryCount + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        retryCount++;
      } else {
        // For other errors or max retries reached, throw error
        throw new Error(
          anthropicResponse.status === 529 
            ? 'Il servizio di analisi è temporaneamente sovraccarico. Riprova tra qualche minuto.'
            : `Errore API Anthropic: ${anthropicResponse.status}`
        );
      }
    }

    if (!anthropicResponse || !anthropicResponse.ok) {
      throw new Error('Errore nella chiamata API Anthropic dopo tutti i tentativi');
    }

    const anthropicData = await anthropicResponse.json();
    const analysisText = anthropicData.content[0].text;

    console.log('Analysis completed for survey:', surveyId);

    // Save analysis to database
    const { error: insertError } = await supabase
      .from('survey_analyses')
      .upsert({
        survey_id: surveyId,
        analysis_text: analysisText
      }, {
        onConflict: 'survey_id'
      });

    if (insertError) {
      console.error('Error saving analysis:', insertError);
    }

    return new Response(
      JSON.stringify({ analysis: analysisText }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in analyze-survey:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
