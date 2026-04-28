// @ts-nocheck
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Get the admin user
    const { data: { users }, error: userError } = await supabaseClient.auth.admin.listUsers()
    
    if (userError) throw userError

    const adminUser = users.find((user: any) => user.email === 'muazshaikh7861@gmail.com')
    
    if (!adminUser) {
      return new Response(
        JSON.stringify({ error: 'Admin user not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Assign TPO role
    const { error: roleError } = await supabaseClient
      .from('user_roles')
      .insert({
        user_id: adminUser.id,
        role: 'tpo'
      })
      .onConflict('user_id, role')
      .upsert({
        user_id: adminUser.id,
        role: 'tpo'
      })

    if (roleError) throw roleError

    return new Response(
      JSON.stringify({ 
        message: 'TPO role assigned successfully',
        user_id: adminUser.id,
        email: adminUser.email
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ error: (error as any).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
