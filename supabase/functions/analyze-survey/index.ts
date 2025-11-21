import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.84.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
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

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get survey details
    const { data: survey, error: surveyError } = await supabase
      .from('surveys')
      .select('*')
      .eq('id', surveyId)
      .single();

    if (surveyError) throw surveyError;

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
Nell'analisi considera sia i significati espliciti che quelli impliciti: leggi tra le righe per cogliere sfumature, toni emotivi, accostamenti semantici e simbolici. Cerca attivamente collegamenti trasversali tra le risposte a domande diverse, identificando come i temi si intrecciano attraverso l'intero database.
Quando presenti i risultati, indica la distribuzione delle posizioni emerse attraverso riferimenti proporzionali (es. "la maggioranza", "una parte consistente", "alcuni") e dai peso alle risposte che mostrano particolare intensità o gravità, anche se numericamente minoritarie.
Produci un report di massimo 500 parole che restituisca alla room un riflesso fedele di ciò che è emerso collettivamente. Organizza il testo per facilitarne la lettura: utilizza paragrafi distinti, titoli e sottotitoli che identifichino i temi emersi, ed elenchi quando appropriato. Non utilizzare mai caratteri speciali per la formattazione (evita simboli come asterischi, cancelletti o simili): scrivi titoli e sottotitoli come testo normale, usa numeri o trattini semplici per gli elenchi.
Non menzionare i metodi o gli strumenti di analisi che hai utilizzato: concentrati esclusivamente su cosa le risposte rivelano.
Utilizza un tono distaccato e professionale, che sia osservativo senza risultare giudicante. Presenta i risultati con chiarezza e rispetto per le diverse voci emerse, mantenendo un registro neutrale ma accessibile.`;

    console.log('Calling Anthropic API for survey:', surveyId);

    const anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': anthropicApiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5',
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

    if (!anthropicResponse.ok) {
      const errorText = await anthropicResponse.text();
      console.error('Anthropic API error:', anthropicResponse.status, errorText);
      throw new Error(`Anthropic API error: ${anthropicResponse.status}`);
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
