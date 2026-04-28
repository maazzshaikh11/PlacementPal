import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { Resend } from 'https://esm.sh/resend@2.0.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface EmailRequest {
  type: 'registration' | 'shortlist'
  drive_id?: string
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    // Verify admin role
    const authHeader = req.headers.get('Authorization') || ''
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const isServiceRole = serviceRoleKey && authHeader.includes(serviceRoleKey)

    if (!isServiceRole) {
      const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
      if (authError || !user) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const userEmail = user.email
      if (userEmail !== 'muazshaikh7861@gmail.com') {
        return new Response(
          JSON.stringify({ error: 'Admin access required' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    } else {
      console.log('Request authenticated via Service Role Key')
    }

    const { type, drive_id }: EmailRequest = await req.json()

    if (!type || !['registration', 'shortlist'].includes(type)) {
      return new Response(
        JSON.stringify({ error: 'Invalid email type' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Initialize Resend
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ error: 'RESEND_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    const resend = new Resend(resendApiKey)

    // Build query based on type
    let query = supabaseClient.from('placement_registrations').select('*')

    if (type === 'registration') {
      query = query.eq('status', 'Registered').eq('registration_email_sent', false)
    } else if (type === 'shortlist') {
      query = query.eq('status', 'Shortlisted').eq('shortlist_email_sent', false)
    }

    if (drive_id) {
      query = query.eq('drive_id', drive_id)
    }

    const { data: students, error: fetchError } = await query

    if (fetchError) {
      console.error('Database fetch error:', fetchError)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch students', details: fetchError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!students || students.length === 0) {
      console.log('No students to email')
      return new Response(
        JSON.stringify({ 
          message: 'No students to email',
          sent: 0,
          failed: 0
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Found ${students.length} students to email`)

    let sentCount = 0
    let failedCount = 0
    const errors: string[] = []

    // Send emails in batches with delays to respect rate limit (2 requests per second)
    for (const student of students) {
      try {
        const emailContent = type === 'registration' 
          ? {
              subject: 'Placement Registration Confirmation',
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #333;">Placement Registration Confirmed</h2>
                  <p>Dear ${student.name},</p>
                  <p>Your placement registration has been successfully received and confirmed.</p>
                  <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h3>Registration Details:</h3>
                    <p><strong>Name:</strong> ${student.name}</p>
                    <p><strong>Email:</strong> ${student.email}</p>
                    <p><strong>Phone:</strong> ${student.phone}</p>
                    <p><strong>Status:</strong> ${student.status}</p>
                    ${student.drive_id ? `<p><strong>Drive ID:</strong> ${student.drive_id}</p>` : ''}
                  </div>
                  <p>We will keep you updated on any further developments.</p>
                  <p>Best regards,<br>Placement Team</p>
                </div>
              `
            }
          : {
              subject: 'Congratulations! You Have Been Shortlisted',
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #28a745;">🎉 Congratulations!</h2>
                  <p>Dear ${student.name},</p>
                  <p>We are pleased to inform you that you have been <strong>shortlisted</strong> for the placement drive.</p>
                  <div style="background: #d4edda; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #28a745;">
                    <h3>Shortlist Details:</h3>
                    <p><strong>Name:</strong> ${student.name}</p>
                    <p><strong>Email:</strong> ${student.email}</p>
                    <p><strong>Phone:</strong> ${student.phone}</p>
                    <p><strong>Status:</strong> ${student.status}</p>
                    ${student.drive_id ? `<p><strong>Drive ID:</strong> ${student.drive_id}</p>` : ''}
                  </div>
                  <p>Please keep an eye on your email for further instructions regarding interview schedules and next steps.</p>
                  <p>Best regards,<br>Placement Team</p>
                </div>
              `
            }

        const { error: emailError } = await resend.emails.send({
          from: 'Placement Team <onboarding@resend.dev>',
          to: [student.email],
          ...emailContent
        })

        if (emailError) {
          console.error('Email send error for', student.email, ':', emailError)
          throw new Error(emailError.message)
        }

        console.log('Email sent successfully to:', student.email)

        // Update email sent flag
        const updateField = type === 'registration' ? 'registration_email_sent' : 'shortlist_email_sent'
        await supabaseClient
          .from('placement_registrations')
          .update({ [updateField]: true })
          .eq('id', student.id)

        sentCount++

        // Add delay to respect rate limit (2 requests per second)
        if (student !== students[students.length - 1]) {
          await new Promise(resolve => setTimeout(resolve, 600)) // 0.6 second delay
        }

      } catch (error) {
        console.error('Processing error for', student.email, ':', error)
        failedCount++
        errors.push(`Failed to send email to ${student.email}: ${error.message}`)
      }
    }

    return new Response(
      JSON.stringify({
        message: `Email sending completed`,
        sent: sentCount,
        failed: failedCount,
        errors: errors
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
