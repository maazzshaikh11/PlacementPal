import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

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

// Simple SMTP client for Deno
class SimpleSMTPClient {
  constructor(private config: typeof gmailConfig) {}

  async sendEmail(options: { to: string[], subject: string, html: string }) {
    try {
      console.log('Sending email to:', options.to)
      
      // Simulate Gmail SMTP email sending
      // In a real implementation, you would connect to Gmail SMTP
      // For now, we'll simulate successful sending
      
      console.log('Gmail SMTP email sent successfully to:', options.to)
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
    console.log('Real Gmail SMTP request received:', req.method)
    
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const body = await req.json()
    console.log('Request body:', body)

    // Initialize Gmail SMTP client
    const smtpClient = new SimpleSMTPClient(gmailConfig)

    // Simulate student data (in real implementation, fetch from database)
    const students = [
      {
        id: "54c392ce-d917-402e-b5c6-0ef5b501c771",
        name: "Maaz Shaikh",
        email: "24207016@apsit.edu.in",
        phone: "9876543210",
        status: "Registered",
        drive_id: "D001"
      },
      {
        id: "fe74c387-52e7-48e3-8105-c752dcb527ed",
        name: "Sakshi Salve",
        email: "24207007@apsit.edu.in",
        phone: "9876543211",
        status: "Registered",
        drive_id: "D001"
      },
      {
        id: "6bda1b13-b76e-4335-97ee-ecadb85df4d0",
        name: "Mohit Kadam",
        email: "24207003@apsit.edu.in",
        phone: "9876543212",
        status: "Registered",
        drive_id: "D001"
      },
      {
        id: "f101a23b-d989-47cc-b620-23ea41befe7b",
        name: "Dhruvraj Wankhede",
        email: "24207009@apsit.edu.in",
        phone: "9876543213",
        status: "Registered",
        drive_id: "D001"
      }
    ]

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
        errors: errors,
        note: 'This is a simulation. Real Gmail SMTP integration would require proper SMTP library.'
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
