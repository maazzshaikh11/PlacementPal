import express from "express";
import { requireAuth, requireTpo, requireOwnProgress } from "./services/auth.js";
import cors from "cors";
import dotenv from "dotenv";

// Import Modular Services
import { callNvidiaAPI, callOllamaAPI, callGroqResumeAPI } from "./services/llm.js";
import { getTrackContext } from "./services/rag.js";
import { generateAssessment } from "./services/generator.js";
import { verifyResponses } from "./services/evaluator.js";
import { analyzeReadiness } from "./services/analyzer.js";
import { getRecommendations } from "./services/recommender.js";
import { getRoadmapResources } from "./services/resource_finder.js";
import { loadResources, generateRoadmap, findTopic } from "./services/resourceService.js";
import nodemailer from "nodemailer";
import { supabaseAdmin } from "./supabase_client.js";

dotenv.config();

const app = express();
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:8080,http://localhost:5173').split(',').map(url => url.trim());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));
app.get('/health', (_req, res) => {
  res.status(resourcesLoaded ? 200 : 503).json({ status: resourcesLoaded ? 'ok' : 'starting', resourcesLoaded });
});
app.use(requireAuth(supabaseAdmin));
app.use('/api/admin', requireTpo(supabaseAdmin));

// 1. Chat Endpoint - AI Career Assistant (Using Fast Groq API)
app.post("/chat", async (req, res) => {

  try {
    const { message, history = [], context = "" } = req.body;

    const systemPrompt = `### RESUME DATA:
    ${context || "No resume data available yet."}

    ### INSTRUCTIONS:
    - You are a Career Assistant. 
    - Answer the USER QUESTION based ONLY on the RESUME DATA above.
    - If asked about improvements, list recommendations.
    - If asked about skills, list MISSING SKILLS.
    - Keep it concise but helpful (under 100 words).`;


    const userPrompt = `${history ? `RELEVANT HISTORY:\n${history}\n` : ''}USER QUESTION: ${message}`;

    console.log("🤖 AI Career Assistant: Using API (openai/gpt-oss-20b)...");
    const response = await callGroqResumeAPI(systemPrompt, userPrompt);
    
    // Returning { reply: response } to match the ResumeAnalysis/useResumeChat frontend expectation
    res.json({ reply: response });
  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({ error: error.message });
  }
});


// 2. Assessment Generation Endpoint (RAG-Powered)
app.post("/assessment/generate", async (req, res) => {
  try {
    const { 
      track, 
      mode = "full", 
      week = null, 
      topics = [],
      weakTopics = [],
      level = "Intermediate"
    } = req.body;

    // RAG: Get domain context
    const context = await getTrackContext(track);

    console.log(`🚀 [Generate] Mode: ${mode}, Track: ${track}, Week: ${week}`);
    console.log(`   Weak Topics: ${weakTopics.length > 0 ? weakTopics.join(", ") : "none"}`);
    console.log(`   Level: ${level}`);

    const questions = await generateAssessment({ 
      track, 
      mode, 
      week, 
      topics,
      weakTopics,
      level
    });
    
    // ✅ DEBUG: Log questions to verify correctAnswer is present
    console.log(`\n✅ Generated ${questions.length} questions:`);
    questions.slice(0, 3).forEach((q, i) => {
      console.log(`\nQ${i + 1}: ${q.type.toUpperCase()}`);
      console.log(`   Question: ${q.question.substring(0, 60)}...`);
      if (q.type === 'mcq' && Array.isArray(q.options)) {
        console.log(`   Options: ${q.options.map(opt => `${opt.key}. ${opt.text.substring(0, 30)}`).join(" | ")}`);
      }
      console.log(`   Correct Answer: ${q.correctAnswer}`);
      console.log(`   Topic: ${q.topic}`);
      console.log(`   Difficulty: ${q.difficulty}`);
    });
    console.log("\n");
    
    res.json({ success: true, questions });
  } catch (error) {
    console.error("Generate error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. Assessment Verification Endpoint
app.post("/assessment/verify", async (req, res) => {
  try {
    const { responses, questions } = req.body;
    if (!responses || !questions) {
      return res.status(400).json({ error: "Responses and questions are required" });
    }

    console.log(`🔍 Verifying ${responses.length} responses...`);
    const verificationResults = await verifyResponses(responses, questions);

    res.json({ success: true, ...verificationResults });
  } catch (error) {
    console.error("Verify error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. Skill Prediction / Analysis Endpoint
app.post("/assessment/predict", async (req, res) => {
  try {
    const { track, correctAnswers, totalQuestions, gaps, correctTopics = [], resumeScore = 0 } = req.body;

    console.log(`📊 Analyzing adaptive readiness for ${track}...`);
    // 1. Classify Topics
    const prediction = await analyzeReadiness(track, correctAnswers, totalQuestions, gaps, resumeScore, correctTopics, req.user.id);

    // 2. Generate Roadmap based on classification
    const recommendations = await getRecommendations(track, prediction.level, prediction.topicClassification);

    prediction.recommendations = recommendations.recommendations || [];
    prediction.weeklyPlan = recommendations.weeklyPlan || [];
    prediction.overallAdvice = recommendations.overallAdvice || "";
    prediction.skillGaps = prediction.skillGaps || [];

    // Sync estimated weeks with generated roadmap length
    if (prediction.weeklyPlan.length > 0) {
      prediction.estimatedReadinessWeeks = prediction.weeklyPlan.length;
    }

    const allTopics = [
      ...prediction.topicClassification.weak,
      ...prediction.skillGaps.map(g => g.skill),
      ...(prediction.weeklyPlan || []).flatMap(w => w.topics || [])
    ];
    prediction.discoveryResources = await getRoadmapResources(allTopics);

    res.json({ success: true, prediction });
  } catch (error) {
    console.error("Prediction error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});
// 5. Admin Email Routes
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendPlacementMail({ to, subject, html }) {
  const { SMTP_RELAY_URL, SMTP_RELAY_TOKEN, EMAIL_USER } = process.env;
  if (!SMTP_RELAY_URL && !SMTP_RELAY_TOKEN) {
    await transporter.sendMail({ from: `"Placement Team" <${EMAIL_USER}>`, to, subject, html });
    return;
  }
  if (!SMTP_RELAY_URL || !SMTP_RELAY_TOKEN || new URL(SMTP_RELAY_URL).protocol !== 'https:') {
    throw new Error('Configure the HTTPS SMTP relay URL and token');
  }

  const response = await fetch(SMTP_RELAY_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${SMTP_RELAY_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, subject, html }),
    signal: AbortSignal.timeout(25000),
  });
  if (response.status !== 204) {
    throw new Error(`SMTP relay returned HTTP ${response.status}`);
  }
}

app.post("/api/admin/send-registration-emails", async (req, res) => {
  try {
    const { email } = req.body;
    
    // Fetch students who haven't received registration emails (or specific student)
    let query = supabaseAdmin
      .from('placement_registrations')
      .select('*')
      .eq('status', 'Registered');

    if (email) {
      query = query.eq('email', email);
    } else {
      query = query.eq('registration_email_sent', false);
    }

    const { data: students, error: fetchError } = await query;
    
    if (fetchError) throw fetchError;

    if (!students || students.length === 0) {
      return res.json({ 
        message: email 
          ? `Registration email already sent or student not in 'Registered' status: ${email}` 
          : "Registration emails have already been sent to all registered students.", 
        sent: 0, 
        failed: 0 
      });
    }

    console.log(`Found ${students.length} students to email.`);

    let sentCount = 0;
    let failedCount = 0;
    const errors = [];

    for (const student of students) {
      try {
        await sendPlacementMail({
          to: student.email,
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
        });

        // Update DB
        await supabaseAdmin
          .from('placement_registrations')
          .update({ registration_email_sent: true })
          .eq('id', student.id);

        sentCount++;
        console.log(`✅ Email sent to ${student.email}`);
      } catch (err) {
        console.error(`❌ Failed for ${student.email}:`, err);
        failedCount++;
        errors.push(`${student.email}: ${err.message}`);
      }
    }

    res.json({ message: "Email campaign completed", sent: sentCount, failed: failedCount, errors });
  } catch (error) {
    console.error("Admin Registration Email Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/admin/send-shortlist-emails", async (req, res) => {
  try {
    const { email } = req.body;
    
    // Fetch students who haven't received shortlist emails (or specific student)
    let query = supabaseAdmin
      .from('placement_registrations')
      .select('*')
      .eq('status', 'Shortlisted');

    if (email) {
      query = query.eq('email', email);
    } else {
      query = query.eq('shortlist_email_sent', false);
    }

    const { data: students, error: fetchError } = await query;

    if (fetchError) throw fetchError;

    if (!students || students.length === 0) {
      return res.json({ 
        message: email 
          ? `Shortlist email already sent or student not shortlisted: ${email}` 
          : "Shortlist emails have already been sent to all shortlisted students.", 
        sent: 0, 
        failed: 0 
      });
    }

    console.log(`Found ${students.length} students to shortlist email.`);

    let sentCount = 0;
    let failedCount = 0;
    const errors = [];

    for (const student of students) {
      try {
        await sendPlacementMail({
          to: student.email,
          subject: '🎉 Congratulations! You Have Been Shortlisted - APSIT',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px; background: #f0fdf4;">
              <div style="text-align: center; margin-bottom: 20px;">
                <h1 style="color: #28a745; margin: 0;">🎉 Congratulations!</h1>
                <p style="color: #666; margin: 5px 0;">APSIT Placement Drive 2026</p>
              </div>
              <p style="font-size: 16px; color: #333;">Dear <strong>${student.name}</strong>,</p>
              <p style="font-size: 16px; color: #333;">We are pleased to inform you that you have been <strong style="color: #28a745;">shortlisted</strong> for the placement drive.</p>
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
        });

        // Update DB
        await supabaseAdmin
          .from('placement_registrations')
          .update({ shortlist_email_sent: true })
          .eq('id', student.id);

        sentCount++;
        console.log(`✅ Shortlist email sent to ${student.email}`);
      } catch (err) {
        console.error(`❌ Failed for ${student.email}:`, err);
        failedCount++;
        errors.push(`${student.email}: ${err.message}`);
      }
    }

    res.json({ message: "Shortlist email campaign completed", sent: sentCount, failed: failedCount, errors });
  } catch (error) {
    console.error("Admin Shortlist Email Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Initialize resources on server start
let resourcesLoaded = false;
(async () => {
  try {
    await loadResources();
    resourcesLoaded = true;
    console.log('📚 Resources loaded successfully');
  } catch (error) {
    console.warn('⚠️ Resources loading failed:', error.message);
  }
})();

// ─── LEARNING PATH API ROUTES ───────────────────────────────────────

let missingProgressTableLogged = false;

function isMissingUserTopicProgressTable(error) {
  return (
    error?.code === 'PGRST205' &&
    String(error?.message || '').includes('user_topic_progress')
  );
}

function logProgressFallbackOnce(error, operation) {
  if (missingProgressTableLogged) return;
  missingProgressTableLogged = true;
  console.warn(`[Progress:${operation}] Falling back to learning_paths because user_topic_progress is unavailable.`);
  console.warn({ code: error?.code, message: error?.message, hint: error?.hint });
}

async function upsertProgressFallback(userId, topic, completed) {
  const { data: existing, error: existingError } = await supabaseAdmin
    .from('learning_paths')
    .select('id')
    .eq('student_username', userId)
    .eq('skill_gap', topic)
    .is('course_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existing?.id) {
    const { error: updateError } = await supabaseAdmin
      .from('learning_paths')
      .update({
        is_completed: completed,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq('id', existing.id);

    if (updateError) throw updateError;
    return;
  }

  const { error: insertError } = await supabaseAdmin
    .from('learning_paths')
    .insert({
      student_username: userId,
      course_id: null,
      skill_gap: topic,
      priority: 1,
      is_completed: completed,
      completed_at: completed ? new Date().toISOString() : null,
    });

  if (insertError) throw insertError;
}

async function fetchCompletedTopicsFallback(userId) {
  const { data, error } = await supabaseAdmin
    .from('learning_paths')
    .select('skill_gap')
    .eq('student_username', userId)
    .eq('is_completed', true)
    .is('course_id', null);

  if (error) throw error;

  return (data || []).map((row) => row.skill_gap).filter(Boolean);
}

// POST /api/roadmap - Generate adaptive roadmap from weak topics
app.post("/api/roadmap", async (req, res) => {
  try {
    if (!resourcesLoaded) {
      return res.status(503).json({ error: "Resources not loaded. Try again shortly." });
    }

    const { weakTopics = [] } = req.body;

    if (!Array.isArray(weakTopics) || weakTopics.length === 0) {
      return res.status(400).json({ error: "weakTopics must be a non-empty array" });
    }

    const roadmap = generateRoadmap(weakTopics);

    res.json({ success: true, roadmap });
  } catch (error) {
    console.error("Roadmap generation error:", error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/progress/complete - Mark topic as complete or incomplete
app.post("/api/progress/complete", requireOwnProgress, async (req, res) => {
  try {
    const { userId, topic, completed = true } = req.body;

    if (!userId || !topic) {
      return res.status(400).json({ error: "userId and topic are required" });
    }

    const { error } = await supabaseAdmin
      .from('user_topic_progress')
      .upsert({
        user_id: userId,
        topic: topic,
        completed: completed,
        completed_at: completed ? new Date().toISOString() : null,
      }, {
        onConflict: 'user_id,topic',
      });

    if (error) {
      if (isMissingUserTopicProgressTable(error)) {
        logProgressFallbackOnce(error, 'complete');
        await upsertProgressFallback(userId, topic, completed);
      } else {
        throw error;
      }
    }

    res.json({ success: true, message: `Topic ${completed ? 'completed' : 'unmarked'}` });
  } catch (error) {
    console.error("Progress update error:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/progress/:userId - Get completed topics
app.get("/api/progress/:userId", requireOwnProgress, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }

    const { data, error } = await supabaseAdmin
      .from('user_topic_progress')
      .select('topic')
      .eq('user_id', userId)
      .eq('completed', true);

    let completedTopics = [];

    if (error) {
      if (isMissingUserTopicProgressTable(error)) {
        logProgressFallbackOnce(error, 'fetch');
        completedTopics = await fetchCompletedTopicsFallback(userId);
      } else {
        throw error;
      }
    } else {
      completedTopics = (data || []).map(row => row.topic);
    }

    res.json({ success: true, completedTopics });
  } catch (error) {
    console.error("Progress fetch error:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/resource/topic/:topicName - Get single topic resources
app.get("/api/resource/topic/:topicName", async (req, res) => {
  try {
    if (!resourcesLoaded) {
      return res.status(503).json({ error: "Resources not loaded" });
    }

    const { topicName } = req.params;
    const topic = findTopic(topicName);

    if (!topic) {
      return res.status(404).json({ error: "Topic not found" });
    }

    res.json({ success: true, topic });
  } catch (error) {
    console.error("Topic fetch error:", error);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3005;
app.listen(PORT, () => {
  console.log(`🚀 Modular NVIDIA-Powered Backend running on port ${PORT}`);
});
