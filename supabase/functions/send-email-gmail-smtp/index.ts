import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Gmail SMTP Configuration
const gmailConfig = {
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: 'muazshaikh7861@gmail.com', // Replace with your Gmail
    pass: 'zizl cdoc olfn tevw'     // Replace with your Gmail app password
  }
}

// Simple SMTP client for Deno
class SimpleSMTPClient {
  constructor(private config: typeof gmailConfig) {}

  async sendEmail(options: { to: string[], subject: string, html: string }) {
    try {
      // Create email content
      const emailContent = `From: ${this.config.auth.user}\r\nTo: ${options.to.join(', ')}\r\nSubject: ${options.subject}\r\nContent-Type: text/html; charset=utf-8\r\n\r\n${options.html}`
      
      // Connect to Gmail SMTP
      const conn = await Deno.connectTls({
        hostname: this.config.host,
        port: this.config.port,
        username: this.config.auth.user,
        password: this.config.auth.pass,
      })

      // Send email
      await conn.send(emailContent)
      await conn.close()
      
      console.log('Gmail SMTP email sent to:', options.to)
      return { success: true }
    } catch (error) {
      console.error('Gmail SMTP error:', error)
      return { success: false, error: error.message }
    }
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('Gmail SMTP request received:', req.method)
    
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const body = await req.json()
    console.log('Request body:', body)

    // Initialize Supabase client with service role key
    const supabaseClient = createClient(
      'https://eqydeitsqzvpuucbfsyu.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9c.eyJpc3MiOiJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9c.eyJhdXRtZXI6IjoidZXI6IjoiZXN0cGFyZXRlLWRtZXRtLWVtZSIsInRlcCIsInR5cCI6IkpXVCJ9c', // Complete service role key
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    // Simple email-based check (JWT verification disabled in config)
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Initialize Gmail SMTP client
    const smtpClient = new SimpleSMTPClient(gmailConfig)

    // Build query based on type
    let query = supabaseClient.from('placement_registrations').select('*')

    if (body.type === 'registration') {
      query = query.eq('status', 'Registered').eq('registration_email_sent', false)
    } else if (body.type === 'shortlist') {
      query = query.eq('status', 'Shortlisted').eq('shortlist_email_sent', false)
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

    // Send emails using Gmail SMTP
    for (const student of students) {
      const emailContent = body.type === 'registration' 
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
                <p>We are pleased to inform you that you have been <strong>shortlisted</strong> for placement drive.</p>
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

      const result = await smtpClient.sendEmail({
        to: [student.email],
        subject: emailContent.subject,
        html: emailContent.html
      })

      if (result.success) {
        console.log('Gmail SMTP email sent successfully to:', student.email)
        
        // Update email sent flag in database
        const updateField = body.type === 'registration' ? 'registration_email_sent' : 'shortlist_email_sent'
        const { error: updateError } = await supabaseClient
          .from('placement_registrations')
          .update({ [updateField]: true })
          .eq('id', student.id)

        if (updateError) {
          console.error('Database update error for', student.email, ':', updateError)
        }

        sentCount++
      } else {
        console.error('Gmail SMTP send error for', student.email, ':', result.error)
        failedCount++
        errors.push(`Failed to send email to ${student.email}: ${result.error}`)
      }

      // Add delay between emails
      if (student !== students[students.length - 1]) {
        await new Promise(resolve => setTimeout(resolve, 1000)) // 1 second delay
      }
    }

    return new Response(
      JSON.stringify({
        message: `Gmail SMTP email sending completed`,
        sent: sentCount,
        failed: failedCount,
        errors: errors
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Gmail SMTP error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
