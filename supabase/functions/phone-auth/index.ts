import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ━━━ MOCK OTPs BY ROLE ━━━
const ADMIN_PHONE = '+919322462776';
const MOCK_OTPS: Record<string, string> = {
  admin: '123456',
  owner: '111222',
  tenant: '333444',
  provider: '555666',
};
const DEFAULT_OTP = '654321'; // fallback if role not matched

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { phone, otp, action } = await req.json();

    if (!phone) {
      return new Response(
        JSON.stringify({ error: 'Phone number is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Look up profile by phone
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, account_type, phone')
      .eq('phone', phone)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return new Response(
        JSON.stringify({ error: 'This phone number is not registered. Please sign up first.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ━━━ ACTION: SEND (just validate phone exists) ━━━
    if (action === 'send') {
      // Determine which OTP hint to show based on role
      const roleKey = phone === ADMIN_PHONE ? 'admin' : (profile.account_type || profile.role);
      const mockOtp = MOCK_OTPS[roleKey] || DEFAULT_OTP;

      return new Response(
        JSON.stringify({
          success: true,
          message: 'OTP sent successfully',
          // Include hint for demo — in production, NEVER send OTP in response
          demo_hint: `Demo OTP: ${mockOtp}`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ━━━ ACTION: VERIFY ━━━
    if (action === 'verify') {
      if (!otp) {
        return new Response(
          JSON.stringify({ error: 'OTP is required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Determine expected OTP
      const roleKey = phone === ADMIN_PHONE ? 'admin' : (profile.account_type || profile.role);
      const expectedOtp = MOCK_OTPS[roleKey] || DEFAULT_OTP;

      if (otp !== expectedOtp) {
        return new Response(
          JSON.stringify({ error: 'Invalid OTP. Please try again.' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // OTP correct — get user's email and generate magic link
      const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.getUserById(profile.id);

      if (authError || !authUser?.user?.email) {
        return new Response(
          JSON.stringify({ error: 'Could not find user account' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Generate a magic link (creates a valid session token)
      const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
        type: 'magiclink',
        email: authUser.user.email,
      });

      if (linkError || !linkData) {
        return new Response(
          JSON.stringify({ error: 'Authentication failed. Please try email login.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Extract token_hash from the generated link properties
      const tokenHash = linkData.properties?.hashed_token;
      if (!tokenHash) {
        return new Response(
          JSON.stringify({ error: 'Failed to generate auth token' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          email: authUser.user.email,
          token_hash: tokenHash,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action. Use "send" or "verify".' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Phone auth error:', err);
    return new Response(
      JSON.stringify({ error: err.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
