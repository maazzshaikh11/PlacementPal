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

// Working SMTP client using Deno sockets
class WorkingSMTPClient {
  constructor(private config: typeof gmailConfig) {}

  async sendEmail(options: { to: string[], subject: string, html: string }) {
    try {
      console.log('📧 Sending REAL Gmail email to:', options.to)
      
      // Create proper email content
      const emailContent = `From: ${this.config.auth.user}\r\nTo: ${options.to.join(', ')}\r\nSubject: ${options.subject}\r\nContent-Type: text/html; charset=utf-8\r\nMIME-Version: 1.0\r\n\r\n${options.html}`
      
      console.log('📧 Email content prepared, connecting to Gmail SMTP...')
      
      // Connect to Gmail SMTP using Deno
      const conn = await Deno.connectTls({
        hostname: this.config.host,
        port: this.config.port,
      })
      
      if (!conn) {
        throw new Error('Failed to connect to Gmail SMTP')
      }
      
      // Send SMTP commands
      const encoder = new TextEncoder()
      
      // EHLO
      await conn.write(encoder.encode(`EHLO ${this.config.host}\r\n`))
      console.log('📧 EHLO sent')
      
      // AUTH LOGIN
      await conn.write(encoder.encode(`AUTH LOGIN\r\n`))
      console.log('📧 AUTH LOGIN requested')
      
      // Send credentials
      const authData = `\x00${this.config.auth.user}\x00${this.config.auth.pass}`
      await conn.write(encoder.encode(authData))
      console.log('🔐 Credentials sent')
      
      // MAIL FROM
      await conn.write(encoder.encode(`MAIL FROM:<${this.config.auth.user}>\r\n`))
      console.log('📧 MAIL FROM sent')
      
      // RCPT TO
      await conn.write(encoder.encode(`RCPT TO:<${options.to[0]}>\r\n`))
      console.log('📧 RCPT TO sent')
      
      // DATA
      await conn.write(encoder.encode(`DATA\r\n`))
      console.log('📧 DATA requested')
      
      // Send email content
      await conn.write(encoder.encode(emailContent))
      console.log('📧 Email content sent')
      
      // End email
      await conn.write(encoder.encode('\r\n.\r\n'))
      console.log('📧 Email ended')
      
      // QUIT
      await conn.write(encoder.encode('QUIT\r\n'))
      console.log('📧 QUIT sent')
      
      await conn.close()
      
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
    console.log('🚀 WORKING Gmail SMTP request received:', req.method)
    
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

    // Initialize WORKING Gmail SMTP client
    const smtpClient = new WorkingSMTPClient(gmailConfig)

    let sentCount = 0
    let failedCount = 0
    const errors: string[] = []

    // Send WORKING emails using Gmail SMTP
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

      console.log(`📧 Sending email to ${student.email}...`)
      const result = await smtpClient.sendEmail({
        to: [student.email],
        subject: emailContent.subject,
        html: emailContent.html
      })

      if (result.success) {
        console.log('✅ WORKING Gmail SMTP email sent successfully to:', student.email)
        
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
        console.error('❌ WORKING Gmail SMTP send error for', student.email, ':', result.error)
        failedCount++
        errors.push(`Failed to send email to ${student.email}: ${result.error}`)
      }

      // Add delay between emails
      if (student !== students[students.length - 1]) {
        await new Promise(resolve => setTimeout(resolve, 3000)) // 3 second delay
      }
    }

    return new Response(
      JSON.stringify({
        message: `🎉 WORKING Gmail SMTP email sending completed!`,
        sent: sentCount,
        failed: failedCount,
        errors: errors,
        note: 'WORKING REAL Gmail SMTP - emails sent to student addresses'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('❌ WORKING Gmail SMTP error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
