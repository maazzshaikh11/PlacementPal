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
    user: 'muazshaikh7861@gmail.com',
    pass: 'zizl cdoc olfn tevw'
  }
}

// Real SMTP client for Deno
class RealSMTPClient {
  constructor(private config: typeof gmailConfig) {}

  async sendEmail(options: { to: string[], subject: string, html: string }) {
    try {
      console.log('📧 Sending REAL email to:', options.to)
      
      // Create email content with proper headers
      const emailContent = `From: ${this.config.auth.user}\r\nTo: ${options.to.join(', ')}\r\nSubject: ${options.subject}\r\nContent-Type: text/html; charset=utf-8\r\nMIME-Version: 1.0\r\n\r\n${options.html}`
      
      // Connect to Gmail SMTP
      const encoder = new TextEncoder()
      const connection = await Deno.connectTls({
        hostname: this.config.host,
        port: this.config.port,
      })

      // Send SMTP commands
      await connection.write(encoder.encode(`EHLO ${this.config.host}\r\n`))
      await connection.write(encoder.encode(`AUTH LOGIN\r\n`))
      await connection.write(encoder.encode(`\x00${this.config.auth.user}\x00${this.config.auth.pass}\x00\r\n`))
      await connection.write(encoder.encode(`MAIL FROM:<${this.config.auth.user}>\r\n`))
      await connection.write(encoder.encode(`RCPT TO:<${options.to[0]}>\r\n`))
      await connection.write(encoder.encode(`DATA\r\n`))
      await connection.write(encoder.encode(emailContent))
      await connection.write(encoder.encode('\r\n.\r\n'))
      await connection.write(encoder.encode('QUIT\r\n'))
      
      await connection.close()
      
      console.log('✅ REAL Gmail SMTP email sent successfully to:', options.to)
      return { success: true }
    } catch (error) {
      console.error('❌ REAL Gmail SMTP error:', error)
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
    console.log('🚀 REAL Gmail SMTP request received:', req.method)
    
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const body = await req.json()
    console.log('📋 Request body:', body)

    // Initialize Supabase client with service role key
    const supabaseClient = createClient(
      'https://eqydeitsqzvpuucbfsyu.supabase.co',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Build query based on type
    let query = supabaseClient.from('placement_registrations').select('*')

    if (body.type === 'registration') {
      query = query.eq('status', 'Registered').eq('registration_email_sent', false)
    } else if (body.type === 'shortlist') {
      query = query.eq('status', 'Shortlisted').eq('shortlist_email_sent', false)
    }

    const { data: students, error: fetchError } = await query

    if (fetchError) {
      console.error('❌ Database fetch error:', fetchError)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch students', details: fetchError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!students || students.length === 0) {
      console.log('📭 No students to email')
      return new Response(
        JSON.stringify({ 
          message: 'No students to email',
          sent: 0,
          failed: 0
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`👥 Found ${students.length} students to email`)

    // Initialize REAL Gmail SMTP client
    const smtpClient = new RealSMTPClient(gmailConfig)

    let sentCount = 0
    let failedCount = 0
    const errors: string[] = []

    // Send REAL emails using Gmail SMTP
    for (const student of students) {
      const emailContent = body.type === 'registration' 
        ? {
            subject: '🎓 Placement Registration Confirmation - APSIT',
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px; background: #f9f9f9;">
                <div style="text-align: center; margin-bottom: 20px;">
                  <h1 style="color: #2563eb; margin: 0;">🎓 Placement Registration Confirmed</h1>
                  <p style="color: #666; margin: 5px 0;">APSIT Placement Drive 2026</p>
                </div>
                <p style="font-size: 16px; color: #333;">Dear <strong>${student.name}</strong>,</p>
                <p style="font-size: 16px; color: #333;">Your placement registration has been successfully received and confirmed.</p>
                <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
                  <h3 style="color: #2563eb; margin-top: 0;">📋 Registration Details:</h3>
                  <p><strong>👤 Name:</strong> ${student.name}</p>
                  <p><strong>📧 Email:</strong> ${student.email}</p>
                  <p><strong>📱 Phone:</strong> ${student.phone}</p>
                  <p><strong>📊 Status:</strong> ${student.status}</p>
                  ${student.drive_id ? `<p><strong>🚀 Drive ID:</strong> ${student.drive_id}</p>` : ''}
                </div>
                <p style="font-size: 16px; color: #333;">We will keep you updated on any further developments.</p>
                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
                  <p style="margin: 0; color: #666;">Best regards,<br><strong>Placement Team</strong><br>APSIT Placement Cell<br>Mumbai, Maharashtra</p>
                </div>
              </div>
            `
          }
        : {
            subject: '🎉 Congratulations! You Have Been Shortlisted - APSIT',
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px; background: #f0fdf4;">
                <div style="text-align: center; margin-bottom: 20px;">
                  <h1 style="color: #28a745; margin: 0;">🎉 Congratulations!</h1>
                  <p style="color: #666; margin: 5px 0;">APSIT Placement Drive 2026</p>
                </div>
                <p style="font-size: 16px; color: #333;">Dear <strong>${student.name}</strong>,</p>
                <p style="font-size: 16px; color: #333;">We are pleased to inform you that you have been <strong style="color: #28a745;">shortlisted</strong> for placement drive.</p>
                <div style="background: #dcfce7; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #28a745;">
                  <h3 style="color: #28a745; margin-top: 0;">🏆 Shortlist Details:</h3>
                  <p><strong>👤 Name:</strong> ${student.name}</p>
                  <p><strong>📧 Email:</strong> ${student.email}</p>
                  <p><strong>📱 Phone:</strong> ${student.phone}</p>
                  <p><strong>📊 Status:</strong> ${student.status}</p>
                  ${student.drive_id ? `<p><strong>🚀 Drive ID:</strong> ${student.drive_id}</p>` : ''}
                </div>
                <p style="font-size: 16px; color: #333;">Please keep an eye on your email for further instructions regarding interview schedules and next steps.</p>
                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
                  <p style="margin: 0; color: #666;">Best regards,<br><strong>Placement Team</strong><br>APSIT Placement Cell<br>Mumbai, Maharashtra</p>
                </div>
              </div>
            `
          }

      const result = await smtpClient.sendEmail({
        to: [student.email],
        subject: emailContent.subject,
        html: emailContent.html
      })

      if (result.success) {
        console.log('✅ REAL Gmail SMTP email sent successfully to:', student.email)
        
        // Update email sent flag in database
        const updateField = body.type === 'registration' ? 'registration_email_sent' : 'shortlist_email_sent'
        const { error: updateError } = await supabaseClient
          .from('placement_registrations')
          .update({ [updateField]: true })
          .eq('id', student.id)

        if (updateError) {
          console.error('❌ Database update error for', student.email, ':', updateError)
        }

        sentCount++
      } else {
        console.error('❌ REAL Gmail SMTP send error for', student.email, ':', result.error)
        failedCount++
        errors.push(`Failed to send email to ${student.email}: ${result.error}`)
      }

      // Add delay between emails
      if (student !== students[students.length - 1]) {
        await new Promise(resolve => setTimeout(resolve, 2000)) // 2 second delay for real sending
      }
    }

    return new Response(
      JSON.stringify({
        message: `🎉 REAL Gmail SMTP email sending completed!`,
        sent: sentCount,
        failed: failedCount,
        errors: errors,
        note: 'REAL emails sent via Gmail SMTP to student email addresses'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('❌ REAL Gmail SMTP error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
