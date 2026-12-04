import { callEvaluationAPI, safeParse } from './llm.js';
import { getAllTopics } from './syllabus.js';
import { spawn } from 'child_process';
import { supabaseAdmin } from '../supabase_client.js';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Simulated Random Forest - Ensemble of decision-weighted rules
 * Features: [Score, Resume, Gaps, MasteredTopics] -> Output: [Level]
 */
/**
 * Real XGBoost Model Prediction via Python Bridge
 */
function getPythonCandidates() {
  const candidates = [];
  const pushUnique = (cmd) => {
    if (cmd && !candidates.includes(cmd)) candidates.push(cmd);
  };

  pushUnique(process.env.PYTHON_PATH);
  pushUnique(process.env.PYTHON_EXECUTABLE);
  pushUnique('python3');
  pushUnique('python');

  // Try available pyenv interpreters if present
  const pyenvVersionsDir = process.env.HOME
    ? path.join(process.env.HOME, '.pyenv', 'versions')
    : null;

  if (pyenvVersionsDir && fs.existsSync(pyenvVersionsDir)) {
    try {
      const versions = fs
        .readdirSync(pyenvVersionsDir)
        .filter((v) => fs.existsSync(path.join(pyenvVersionsDir, v, 'bin', 'python')))
        .sort()
        .reverse();

      versions.forEach((version) => {
        pushUnique(path.join(pyenvVersionsDir, version, 'bin', 'python'));
      });
    } catch (e) {
      console.warn('⚠️ Failed to enumerate pyenv interpreters:', e.message);
    }
  }

  return candidates;
}

function runPythonPrediction(pythonCmd, scriptPath, features) {
  return new Promise((resolve, reject) => {
    const py = spawn(pythonCmd, [scriptPath], {
      timeout: 15000,
      env: process.env,
      shell: false
    });

    let stdout = '';
    let stderr = '';

    py.stdout.on('data', (data) => { stdout += data; });
    py.stderr.on('data', (data) => { stderr += data; });

    py.on('error', (err) => {
      reject(new Error(`start_failed:${err.message}`));
    });

    py.on('close', (code, signal) => {
      if (code !== 0 || signal) {
        reject(new Error(`exit_failed:${pythonCmd}:${stderr || stdout || 'unknown error'}`));
        return;
      }

      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          reject(new Error(`script_error:${pythonCmd}:${result.error}`));
          return;
        }
        resolve(result);
      } catch {
        reject(new Error(`parse_failed:${pythonCmd}:${stdout}`));
      }
    });

    py.stdin.write(JSON.stringify(features));
    py.stdin.end();
  });
}

async function predictLevelWithXGBoost(features) {
  const scriptPath = path.join(__dirname, '../predict_with_xgboost.py');
  const pythonCandidates = getPythonCandidates();

  let lastError = null;

  for (const pythonCmd of pythonCandidates) {
    try {
      const result = await runPythonPrediction(pythonCmd, scriptPath, features);
      return result;
    } catch (err) {
      lastError = err;
      console.warn(`⚠️ XGBoost prediction failed with ${pythonCmd}: ${err.message}`);
    }
  }

  console.error('❌ All Python interpreters failed for XGBoost prediction:', lastError?.message || 'unknown error');
  return heuristicFallback(features);
}

/**
 * Heuristic Fallback (Ensures zero downtime if ML script fails)
 */
function heuristicFallback(features) {
  const { assessment_score, resume_score, skill_gap_count } = features;
  
  // Weights matching our improvement.py logic
  const val = (assessment_score * 0.5) + (resume_score * 0.2) - (Math.min(skill_gap_count / 10.0, 1.0) * 0.3);
  
  let level = "Beginner";
  if (val > 0.65) level = "Ready";
  else if (val > 0.35) level = "Intermediate";

  return { 
    level, 
    confidence: 50.0, // Low confidence for fallback
    isFallback: true 
  };
}

export async function analyzeReadiness(track, correctAnswers, totalQuestions, gaps, resumeScore = 0, correctTopics = [], userId = null) {
  const assessmentScore = (correctAnswers / totalQuestions);
  const allSyllabusTopics = getAllTopics(track);
  const masteryRatio = correctTopics.length / (allSyllabusTopics.length || 1);

  // 1. Fetch real session metadata from Supabase to replace placeholders
  let prevAttempts = 0;
  let avgDifficultyValue = 2.0;

  try {
    const { data: pastLogs, error: logError } = await supabaseAdmin
      .from('prediction_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('track', track);
    
    if (!logError && pastLogs) prevAttempts = pastLogs.length;

    // TODO: In a production system, we'd fetch actual average difficulty from the questions presented
    // For now, we'll use a slightly more dynamic default based on the track
    avgDifficultyValue = track.includes('Data Science') ? 2.5 : 2.0;
  } catch (err) {
    console.warn("Failed to fetch session metadata, using defaults.");
  }

  // 2. Dynamic Track Mapping (Scalable)
  const trackMapping = {
    'Programming & DSA': 0,
    'Data Science & ML': 1,
    'Database Management & SQL': 2,
    'Backend / Web Dev': 3
  };
  const trackId = trackMapping[track] ?? 0;

  // 3. Prediction using Real XGBoost Model (or Fallback)
  const features = {
    assessment_score: assessmentScore,
    mastery_ratio: masteryRatio,
    resume_score: resumeScore / 100, // Normalize to 0-1
    prev_attempts: prevAttempts,
    avg_difficulty: avgDifficultyValue,
    skill_gap_count: gaps.length,
    track_id: trackId
  };

  const mlResult = await predictLevelWithXGBoost(features);
  const level = mlResult.level;
  // Clamp confidence to 95% max (synthetic data can cause overconfidence)
  const confidence = Math.min(mlResult.confidence, 95.0);

  // 2. Log Prediction to Supabase if possible
  const levelToInt = { "Beginner": 0, "Intermediate": 1, "Ready": 2 };
  try {
    const { error } = await supabaseAdmin.from('prediction_logs').insert({
      user_id: userId,
      track,
      // All training features (must match feature_order.json)
      assessment_score: features.assessment_score,
      mastery_ratio: features.mastery_ratio,
      resume_score: features.resume_score,
      prev_attempts: features.prev_attempts,
      avg_difficulty: features.avg_difficulty,
      skill_gap_count: features.skill_gap_count,
      track_id: features.track_id,
      // Prediction output
      prediction: levelToInt[level] ?? 0,  // Store as INT for retraining
      prediction_label: level,
      confidence: confidence
    });
    if (error) console.warn("Log failed:", error.message);
  } catch (dbErr) {
    console.warn("DB logging skip:", dbErr.message);
  }

  // Step 3: Smart AI Mentor Feedback (with Zod Validation)
  const mentorContext = mlResult.isFallback 
    ? "The AI mentor is currently using a heuristic backup model."
    : `The XGBoost ML model determined this level with **${confidence}% confidence**. 
       Key contributing factors: ${mlResult.top_factors?.map(f => `${f.feature} (Importance: ${f.importance.toFixed(1)})`).join(", ")}`;

  const resultSchema = z.object({
    confidence: z.number(),
    estimatedReadinessWeeks: z.number(),
    topicClassification: z.object({
      strong: z.array(z.string()),
      weak: z.array(z.string()),
      unknown: z.array(z.string())
    }),
    skillGaps: z.array(z.object({
      skill: z.string(),
      gapType: z.string(),
      priority: z.enum(["High", "Medium", "Low"])
    })),
    overallAnalysis: z.string()
  });

  const systemPrompt = `You are a high-level AI Career Mentor who explains ML-driven readiness results.
  Context: ${mentorContext}`;
  
  const userPrompt = `
Performance Data for ${track}:
- ML Predicted Level: ${level}
- Prediction Confidence: ${confidence}%
- Top Features: ${JSON.stringify(mlResult.top_factors)}
- Test Score: ${correctAnswers}/${totalQuestions} (${Math.round(assessmentScore * 100)}%)
- Resume Match: ${resumeScore}%
- Mastered Topics: ${correctTopics.join(", ")}
- Critical Skill Gaps: ${gaps.join(", ")}

Task: 
1. Explain why the student is at the "${level}" level based on the performance vs syllabus.
2. Reference the ML Top Features in your explanation to provide "Model Explainability".
3. Provide a clear path to reach the next level.
4. Classify ALL topics into ["strong", "weak", "unknown"].

Return ONLY a JSON object following this structure:
{
  "confidence": ${confidence},
  "estimatedReadinessWeeks": 4,
  "topicClassification": {
    "strong": ["topic1", "topic2"],
    "weak": ["topic3"],
    "unknown": ["topic4"]
  },
  "skillGaps": [
    { "skill": "skill name", "gapType": "Conceptual", "priority": "High" }
  ],
  "overallAnalysis": "Detailed explanation here..."
}`;

  const content = await callEvaluationAPI(systemPrompt, userPrompt, true);
  let result = safeParse(content);
  
  // Strict Validation Layer
  try {
    result = resultSchema.parse(result);
  } catch (zodErr) {
    console.error("❌ AI Response Validation Failed:", zodErr.message);
    // Fallback and force numeric types to prevent DB errors
    result = {
      confidence: typeof result?.confidence === 'number' ? result.confidence : confidence,
      estimatedReadinessWeeks: typeof result?.estimatedReadinessWeeks === 'number' ? result.estimatedReadinessWeeks : 4,
      topicClassification: result?.topicClassification || { strong: [], weak: [], unknown: [] },
      skillGaps: result?.skillGaps || [],
      overallAnalysis: result?.overallAnalysis || "Analysis completed with standard parameters."
    };
  }
  
  result.level = level; 
  result.mlConfidence = confidence;
  result.mlFactors = mlResult.top_factors || [];
  
  // Safety check: ensure all categorized topics are valid syllabus topics
  const classification = result.topicClassification || { strong: [], weak: [], unknown: [] };
  
  // Normalize helper to match exact syllabus strings
  const normalize = (t) => {
    const match = allSyllabusTopics.find(s => s.toLowerCase() === t.trim().toLowerCase());
    return match || t.trim();
  };

  // Merge results from verification + LLM analysis
  const strongTopics = [...new Set([...(classification.strong || []), ...correctTopics])].map(normalize);
  const weakTopics = [...new Set([...(classification.weak || []), ...gaps])].map(normalize);
  
  const finalStrong = new Set(strongTopics.filter(t => allSyllabusTopics.includes(t)));
  const finalWeak = new Set(weakTopics.filter(t => allSyllabusTopics.includes(t) && !finalStrong.has(t)));
  
  classification.strong = Array.from(finalStrong);
  classification.weak = Array.from(finalWeak);
  classification.unknown = allSyllabusTopics.filter(t => !finalStrong.has(t) && !finalWeak.has(t));

  result.topicClassification = classification;
  result.skillGaps = result.skillGaps || [];
  return result;
}
