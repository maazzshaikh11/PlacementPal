import { callGroqAPI, callOllamaAPI, safeParse } from "./llm.js";
import { getAllTopics, getSyllabus } from "./syllabus.js";

const MAX_RETRIES = 3;

// ----------------------------
// 🔹 HELPER: Normalize Answer (MCQ)
// ----------------------------
function normalizeAnswer(val) {
  return String(val || "").trim().toUpperCase();
}

// ----------------------------
// 🔹 HELPER: Normalize Output (Coding)
// ----------------------------
function normalizeOutput(val) {
  return String(val || "")
    .trim()
    .replace(/\s+/g, " ")  // Normalize all whitespace to single space
    .toLowerCase();
}

// ----------------------------
// 🔹 GET TOPICS (ALL OR WEEK)
// ----------------------------
function getTopics(track, week = null) {
  if (week) {
    const syllabus = getSyllabus(track);
    const w = syllabus.find(x => x.week === week);
    return w ? w.topics : [];
  }
  return getAllTopics(track);
}

// ----------------------------
// 🔹 ADAPTIVE TOPIC SELECTION
// ----------------------------
function selectTopics(track, week, weakTopics = []) {
  const syllabusTopics = getTopics(track, week);

  // If we have weak topics, prioritize them
  if (weakTopics && weakTopics.length > 0) {
    // Remove duplicates and merge weak topics with syllabus topics
    const combined = [...new Set([...weakTopics, ...syllabusTopics])];
    // Take up to 6 topics
    return combined.slice(0, 6);
  }

  return syllabusTopics;
}

// ----------------------------
// 🔹 ADAPTIVE DIFFICULTY
// ----------------------------
function getDifficultyDistribution(level, mode) {
  if (mode === "weekly") {
    return { description: "4 Easy, 3 Medium, 3 Hard", weights: { Easy: 4, Medium: 3, Hard: 3 } };
  }

  if (level === "Beginner") {
    return { description: "6 Easy, 2 Medium, 1 Hard", weights: { Easy: 6, Medium: 2, Hard: 1 } };
  }

  if (level === "Intermediate") {
    return { description: "3 Easy, 3 Medium, 3 Hard", weights: { Easy: 3, Medium: 3, Hard: 3 } };
  }

  // Ready level
  return { description: "2 Easy, 3 Medium, 4 Hard", weights: { Easy: 2, Medium: 3, Hard: 4 } };
}

// ----------------------------
// 🔹 TRACK RULES
// ----------------------------
function getCodingRules(track) {
  if (track.includes("Programming")) {
    return "Use Python. Focus on arrays, loops, recursion, DP.";
  }
  if (track.includes("Data Science")) {
    return "Use Python (NumPy, Pandas). Ask output like shape/values.";
  }
  if (track.includes("Database")) {
    return "Use SQL. Provide table + query. Ask output rows.";
  }
  if (track.includes("Backend")) {
    return "Use JavaScript (Node.js). Ask function/API output.";
  }
  return "Use general programming logic.";
}

// ----------------------------
// 🔹 CLEAN RESPONSE
// ----------------------------
function clean(text) {
  return text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .replace(/"""/g, "")
    .trim();
}

// ----------------------------
// 🔹 CODE NORMALIZATION HELPERS
// ----------------------------
function normalizeCodeBlock(rawCode) {
  if (rawCode == null) return "";

  let code = "";

  if (typeof rawCode === "string") {
    code = rawCode;
  } else if (Array.isArray(rawCode)) {
    code = rawCode.map((line) => String(line)).join("\n");
  } else if (typeof rawCode === "object") {
    // Handle LLM variants like { code: "..." } or { text: "..." }
    code = String(rawCode.code || rawCode.text || rawCode.content || "");
  } else {
    code = String(rawCode);
  }

  code = code
    .replace(/```[a-zA-Z]*\n?/g, "")
    .replace(/```/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();

  // Improve readability for one-line semicolon-heavy snippets without breaking for-loop headers
  if (!code.includes("\n") && code.includes(";") && !/for\s*\(/i.test(code)) {
    code = code.replace(/;\s*/g, ";\n").trim();
  }

  return code;
}

function extractCodeFromQuestionText(questionText = "") {
  const text = String(questionText || "").trim();
  if (!text) return { question: "", code: "" };

  // Prefer fenced code blocks if the model embedded code in question
  const fencedMatch = text.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
  if (fencedMatch?.[1]) {
    const code = normalizeCodeBlock(fencedMatch[1]);
    const question = text.replace(/```[a-zA-Z]*\n[\s\S]*?```/g, "").trim();
    return { question, code };
  }

  return { question: text, code: "" };
}

function detectLanguage(code = "") {
  const value = String(code || "").toLowerCase();

  if (value.includes("select ") || value.includes(" from ") || value.includes("where ")) return "sql";
  if (value.includes("def ") || value.includes("print(") || value.includes("import ")) return "python";
  if (value.includes("function ") || value.includes("console.log") || value.includes("=>")) return "javascript";
  return "plaintext";
}

// ----------------------------
// 🔹 VALIDATION
// ----------------------------
function validate(qs) {
  if (!qs || qs.length < 10) return false;

  const hasAllFields = qs.every(q => 
    q.question && 
    q.correctAnswer && 
    (q.type === "mcq" ? q.options : q.code)
  );

  if (!hasAllFields) return false;

  // Check type distribution (9 MCQ, 6 coding for full mode)
  if (qs.length === 15) {
    const mcq = qs.filter(q => q.type === "mcq");
    const coding = qs.filter(q => q.type === "coding");
    if (mcq.length !== 9 || coding.length !== 6) return false;
  }

  // Validate coding questions have proper code
  for (const q of qs.filter(q => q.type === "coding")) {
    if (!q.code || q.code.length < 3) return false;
  }

  return true;
}

// ----------------------------
// 🔹 MCQ PROMPT (STRICT SCHEMA)
// ----------------------------
function mcqPrompt(track, topics, difficulty = "3 Easy, 3 Medium, 3 Hard") {
  return `Generate EXACTLY 9 MCQ questions.

CRITICAL: Return ONLY valid JSON. No markdown, no explanation outside JSON.

Topics: ${topics.join(", ")}
Difficulty: ${difficulty}
Track: ${track}

Use EXACT schema:
{
  "questions": [
    {
      "type": "mcq",
      "question": "Question text here?",
      "options": {
        "A": "Option A text",
        "B": "Option B text",
        "C": "Option C text",
        "D": "Option D text"
      },
      "correctAnswer": "A",
      "explanation": "Why this is correct",
      "topic": "Topic name",
      "difficulty": "Easy"
    }
  ]
}

Rules:
- correctAnswer MUST be A, B, C, or D (letter)
- All 4 options required
- Exactly one correct answer
- No markdown
- Valid JSON only
`;
}

// ----------------------------
// 🔹 CODING PROMPT (STRICT SCHEMA)
// ----------------------------
function codingPrompt(track, topics, difficulty = "2 Easy, 2 Medium, 2 Hard") {
  const rules = getCodingRules(track);

  return `Generate EXACTLY 6 coding questions.

CRITICAL: Return ONLY valid JSON. No markdown, no explanation outside JSON.

Topics: ${topics.join(", ")}
Difficulty: ${difficulty}
Track: ${track}

Code Rules:
${rules}
- Code must be 3–6 lines
- Output must be deterministic
- No input(), no randomness
- No placeholders

Use EXACT schema:
{
  "questions": [
    {
      "type": "coding",
      "question": "What is the output of this program?",
      "code": "x = 2\ny = 3\nprint(x + y)",
      "correctAnswer": "5",
      "explanation": "Explanation here",
      "topic": "Topic name",
      "difficulty": "Easy"
    }
  ]
}

Rules:
- Put ALL code only inside the "code" field (never embed code in "question")
- "code" MUST be real multi-line code (2+ lines), not prose
- correctAnswer MUST be the exact output string
- No markdown
- Valid JSON only
`;
}

// ----------------------------
// 🔹 NORMALIZE QUESTIONS (FIX LLM INCONSISTENCIES)
// ----------------------------
// 🔹 NORMALIZE QUESTIONS (FIX LLM INCONSISTENCIES)
// ----------------------------
function normalizeQuestions(questions) {
  return questions.map((q, i) => {
    // ✅ BULLETPROOF: Handle ALL possible LLM option formats
    let optionsArray = [];
    
    if (q.type === "mcq") {
      if (Array.isArray(q.options)) {
        // Format 1: Already array → check if objects or strings
        optionsArray = q.options.map((opt, idx) => {
          if (typeof opt === "object" && opt !== null && opt.key && opt.text) {
            // Already {key, text} format
            return {
              key: String(opt.key).toUpperCase(),
              text: String(opt.text)
            };
          } else if (typeof opt === "string") {
            // Plain string → convert to {key, text}
            return {
              key: String.fromCharCode(65 + idx), // A, B, C, D
              text: String(opt)
            };
          } else if (typeof opt === "object" && opt !== null) {
            // Object with different key names (value, option, etc)
            const text = opt.text || opt.value || opt.option || String(opt);
            return {
              key: String.fromCharCode(65 + idx),
              text: String(text)
            };
          }
          return {
            key: String.fromCharCode(65 + idx),
            text: String(opt)
          };
        });
      } else if (typeof q.options === "object" && q.options !== null) {
        // Format 2: Object { A: "...", B: "...", ... } → convert to array
        optionsArray = Object.entries(q.options).map(([key, value]) => ({
          key: String(key).toUpperCase(),
          text: String(value)
        }));
      }

      // ✅ FIX 2: DETECT DUPLICATE OPTIONS
      const uniqueTexts = new Set(optionsArray.map(o => normalizeAnswer(o.text)));
      if (uniqueTexts.size < optionsArray.length) {
        console.warn(`⚠️ Duplicate options detected (${optionsArray.length} → ${uniqueTexts.size}): "${q.question.substring(0, 50)}..."`);
        return null; // Skip this question
      }

      // ✅ FIX 1: MAP CORRECTANSWER TEXT → KEY
      let correctAnswer = q.correctAnswer;
      
      // If correctAnswer is text (e.g., "O(log n)"), find matching key
      if (correctAnswer && !['A', 'B', 'C', 'D'].includes(normalizeAnswer(correctAnswer))) {
        const matchingOption = optionsArray.find(opt =>
          normalizeAnswer(opt.text) === normalizeAnswer(correctAnswer)
        );
        if (matchingOption) {
          correctAnswer = matchingOption.key;
          console.log(`✅ Mapped correctAnswer "${q.correctAnswer}" → key "${correctAnswer}"`);
        }
      }

      // Ensure correctAnswer is letter format
      if (typeof correctAnswer === 'number') {
        // Convert 0-3 index to A-D
        correctAnswer = ['A', 'B', 'C', 'D'][correctAnswer] || correctAnswer;
      }
      correctAnswer = normalizeAnswer(correctAnswer);

      return {
        id: `q-${i}`,
        type: q.type || "mcq",
        question: String(q.question || "").trim() || "Missing question",
        options: optionsArray, // ✅ ALWAYS ARRAY
        code: null,
        correctAnswer: correctAnswer || "UNKNOWN",
        explanation: String(q.explanation || "").trim() || "No explanation",
        topic: String(q.topic || "").trim() || "General",
        difficulty: (q.difficulty || "Medium").trim(),
        questionNumber: i + 1
      };
    } else if (q.type === "coding") {
      const parsedFromQuestion = extractCodeFromQuestionText(q.question);
      const normalizedCode = normalizeCodeBlock(q.code || parsedFromQuestion.code);

      return {
        id: `q-${i}`,
        type: q.type,
        question: String(parsedFromQuestion.question || q.question || "").trim() || "Missing question",
        options: null,
        code: normalizedCode || null,
        language: detectLanguage(normalizedCode),
        correctAnswer: String(q.correctAnswer || "").trim() || "UNKNOWN",
        explanation: String(q.explanation || "").trim() || "No explanation",
        topic: String(q.topic || "").trim() || "General",
        difficulty: (q.difficulty || "Medium").trim(),
        questionNumber: i + 1
      };
    }

    return null;
  }).filter(q => q !== null); // Remove null entries (duplicates, invalid)
}

// ----------------------------
// 🔹 VALIDATE NORMALIZED QUESTIONS
// ----------------------------
// ----------------------------
// 🔹 VALIDATE NORMALIZED QUESTIONS (BULLETPROOF)
// ----------------------------
function validateNormalized(questions) {
  return questions.filter(q => {
    // Basic validation
    const hasQuestion = q.question && q.question !== "Missing question";
    const hasAnswer = q.correctAnswer && q.correctAnswer !== "UNKNOWN";

    if (!hasQuestion || !hasAnswer) return false;

    // Type-specific validation
    if (q.type === "mcq") {
      // Must have array of options
      if (!Array.isArray(q.options) || q.options.length < 4) {
        console.warn(`Invalid MCQ (not enough options): ${q.question.substring(0, 40)}...`);
        return false;
      }
      // All options must have key and text
      const allValid = q.options.every(opt => opt.key && opt.text);
      if (!allValid) {
        console.warn(`Invalid MCQ (malformed options): ${q.question.substring(0, 40)}...`);
        return false;
      }
      return true;
    } else if (q.type === "coding") {
      // Coding questions must have code
      if (!q.code || q.code.length < 10) {
        console.warn(`Invalid coding (code too short): ${q.question.substring(0, 40)}...`);
        return false;
      }

      // Must look like structured code (at least 2 non-empty lines)
      const lines = String(q.code)
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        console.warn(`Invalid coding (not multiline code): ${q.question.substring(0, 40)}...`);
        return false;
      }
      return true;
    }

    return true;
  });
}

// ----------------------------
// 🔹 GROQ GENERATION (2 CALLS)
// ----------------------------
async function generateGroq(track, topics, difficulty = "3 Easy, 3 Medium, 3 Hard") {
  const [mcqRaw, codingRaw] = await Promise.all([
    callGroqAPI("You are a strict JSON generator. Return ONLY JSON.", mcqPrompt(track, topics, difficulty), true),
    callGroqAPI("You are a strict JSON generator. Return ONLY JSON.", codingPrompt(track, topics, difficulty.replace(/3 Easy, 3 Medium, 3 Hard/, "2 Easy, 2 Medium, 2 Hard")), true)
  ]);

  const mcqParsed = safeParse(clean(mcqRaw))?.questions || [];
  const codingParsed = safeParse(clean(codingRaw))?.questions || [];

  // ✅ NORMALIZE both MCQ and coding questions
  const mcqNormalized = normalizeQuestions(mcqParsed);
  const codingNormalized = normalizeQuestions(codingParsed);

  // Combine and validate
  const allQuestions = [...mcqNormalized, ...codingNormalized];
  const validated = validateNormalized(allQuestions);

  console.log(`Generated: ${mcqParsed.length} MCQs, ${codingParsed.length} Coding`);
  console.log(`Validated: ${validated.length} questions`);

  return validated;
}

// ----------------------------
// 🔹 FALLBACK (OLLAMA)
// ----------------------------
async function generateFallback(track, topics) {
  console.log("⚠️ Using Ollama fallback");

  const systemPrompt = "You are a quiz generator. Return ONLY valid JSON. No explanation.";
  const userPrompt = `Generate 15 questions for: ${track}
Topics: ${topics.join(", ")}

Use JSON schema from main prompts. Return ONLY JSON.`;

  const res = await callOllamaAPI(systemPrompt, userPrompt, true);
  const questions = safeParse(clean(res))?.questions || [];
  
  // ✅ Normalize fallback output too
  const normalized = normalizeQuestions(questions);
  return validateNormalized(normalized);
}

// ----------------------------
// 🔹 WEEKLY TEST GENERATION
// ----------------------------
async function generateWeeklyTest(track, week) {
  const topics = getTopics(track, week);

  const prompt = `Generate EXACTLY 10 MCQ questions.

CRITICAL: Return ONLY valid JSON. No markdown, no explanation outside JSON.

Domain: ${track}
Week: ${week}
Topics: ${topics.join(", ")}

Difficulty: 4 Easy, 3 Medium, 3 Hard

Use EXACT schema:
{
  "questions": [
    {
      "type": "mcq",
      "question": "Question text here?",
      "options": {
        "A": "Option A text",
        "B": "Option B text",
        "C": "Option C text",
        "D": "Option D text"
      },
      "correctAnswer": "A",
      "explanation": "Why this is correct",
      "topic": "Topic name",
      "difficulty": "Easy"
    }
  ]
}

Rules:
- ONLY MCQ (no coding)
- correctAnswer MUST be A, B, C, or D
- All 4 options required
- No markdown
- Valid JSON only
`;

  const res = await callGroqAPI(
    "You are a strict JSON generator. Return ONLY JSON.",
    prompt,
    true
  );

  const questions = safeParse(clean(res))?.questions || [];
  // ✅ Normalize weekly test questions
  const normalized = normalizeQuestions(questions);
  return validateNormalized(normalized);
}

// ----------------------------
// 🔹 MAIN FUNCTION
// ----------------------------
export async function generateAssessment({ 
  track, 
  mode = "full", 
  week = null, 
  topics = [],
  weakTopics = [],
  level = "Intermediate"
}) {
  const isWeekly = mode === "weekly";

  if (isWeekly) {
    console.log(`🚀 Weekly Mode: Generating 10 MCQs for ${track} (Week ${week})`);
    const qs = await generateWeeklyTest(track, week);
    return qs.slice(0, 10);
  }

  // Adaptive: Select topics based on weak topics
  const selectedTopics = topics.length > 0 ? topics : selectTopics(track, week, weakTopics);
  const difficultyDist = getDifficultyDistribution(level, mode);
  
  console.log(`🚀 Full Adaptive Mode:`);
  console.log(`   Level: ${level}`);
  console.log(`   Weak Topics: ${weakTopics.length > 0 ? weakTopics.join(", ") : "none"}`);
  console.log(`   Selected Topics: ${selectedTopics.join(", ")}`);
  console.log(`   Difficulty Distribution: ${difficultyDist.description}`);

  // 🔁 ACCUMULATE questions until we hit 15
  let finalQuestions = [];
  let attempts = 0;
  const TARGET_COUNT = 15;

  while (finalQuestions.length < TARGET_COUNT && attempts < MAX_RETRIES) {
    try {
      console.log(`📝 Generation Attempt ${attempts + 1}: Current ${finalQuestions.length}/${TARGET_COUNT} questions`);
      const freshQuestions = await generateGroq(track, selectedTopics, difficultyDist.description);

      if (validate(freshQuestions)) {
        // Merge with accumulated questions, avoid duplicates by question text
        const existingTexts = new Set(finalQuestions.map(q => q.question));
        const newUnique = freshQuestions.filter(q => !existingTexts.has(q.question));
        
        finalQuestions.push(...newUnique);
        console.log(`✅ Added ${newUnique.length} new questions (total: ${finalQuestions.length}/${TARGET_COUNT})`);
      } else {
        console.log(`⚠️ Generated batch failed validation (had ${freshQuestions.length} after filtering)`);
      }
    } catch (err) {
      console.log(`❌ Generation error on attempt ${attempts + 1}:`, err.message);
    }

    attempts++;
  }

  // 🎯 FINAL: Check if we succeeded
  if (finalQuestions.length >= TARGET_COUNT) {
    console.log(`✅ SUCCESS: Generated ${finalQuestions.length} questions (returning 15)`);
    return finalQuestions.slice(0, 15);
  }

  // ⚠️ PARTIAL: If we got some but not 15
  if (finalQuestions.length > 0) {
    console.warn(`⚠️ PARTIAL: Only ${finalQuestions.length} questions after ${attempts} attempts (fallback to top-up)`);
    
    // Try fallback to fill gaps
    try {
      const fallback = await generateFallback(track, selectedTopics);
      const fallbackUnique = fallback.filter(q => 
        !finalQuestions.find(existing => existing.question === q.question)
      );
      finalQuestions.push(...fallbackUnique.slice(0, TARGET_COUNT - finalQuestions.length));
      console.log(`✅ Fallback topped up to ${finalQuestions.length} questions`);
    } catch (e) {
      console.warn(`❌ Fallback also failed: ${e.message}`);
    }

    return finalQuestions.slice(0, 15);
  }

  // 🔴 FAILURE: Couldn't get ANY questions
  console.error("🔴 CRITICAL: No valid questions generated. Using emergency fallback.");
  const emergency = await generateFallback(track, selectedTopics);
  return emergency.slice(0, 15);
}