import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { complaint_id, text, image_url } = await req.json();

    if (!complaint_id || !text) {
      return new Response(
        JSON.stringify({ error: 'complaint_id and text are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Call Flask AI service for text classification
    const AI_SERVICE_URL = Deno.env.get('AI_SERVICE_URL') || 'https://your-space.hf.space';

    const textResponse = await fetch(`${AI_SERVICE_URL}/predict/text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });

    let category = 'general';
    let priority = 'medium';
    let confidence = 0.5;

    if (textResponse.ok) {
      const textResult = await textResponse.json();
      category = textResult.category || 'general';
      priority = textResult.priority || 'medium';
      confidence = textResult.confidence || 0.5;
    }

    // Call image classification if image_url provided
    let imageLabel = null;
    if (image_url) {
      try {
        const imageResponse = await fetch(`${AI_SERVICE_URL}/predict/image`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_url }),
        });

        if (imageResponse.ok) {
          const imageResult = await imageResponse.json();
          imageLabel = imageResult.label || null;
        }
      } catch (err) {
        console.log('Image classification skipped:', err);
      }
    }

    // Update complaint with AI results
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { error } = await supabase
      .from('complaints')
      .update({
        ai_category: category,
        ai_priority: priority,
        ai_confidence: confidence,
        ai_image_label: imageLabel,
      })
      .eq('id', complaint_id);

    if (error) throw error;

    return new Response(
      JSON.stringify({ category, priority, confidence, image_label: imageLabel }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Classification error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
