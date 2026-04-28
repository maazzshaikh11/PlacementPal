import { callEvaluationAPI, safeParse } from './llm.js';

/**
 * Evaluator Service - Unified verification engine
 */

// ✅ SAFETY: Normalize answers for robust comparison
function normalizeAnswer(val) {
  return String(val || "").trim().toUpperCase();
}

// ✅ FIX 3: Normalize output for coding questions (whitespace-insensitive)
function normalizeOutput(val) {
  return String(val || "")
    .trim()
    .replace(/\s+/g, " ")  // Normalize all whitespace to single space
    .toLowerCase();
}

export async function verifyResponses(responses, questions) {
  // 1. Initial Local Processing (MCQs + Exact Matches)
  const results = responses.map((response, i) => {
    // ✅ FIXED: Use index-based lookup instead of questionNumber matching
    const q = questions[i];
    if (!q) {
      return { 
        index: i, 
        isCorrect: false, 
        score: 0, 
        correctAnswer: "N/A",
        explanation: "Question mapping failed",
        status: 'error' 
      };
    }

    // ✅ IMPROVED: Different comparison for MCQ vs Coding
    let userAns, correctAns;
    
    if (q.type === 'mcq') {
      // MCQ: Use normalizeAnswer (uppercase)
      userAns = normalizeAnswer(response.answer);
      correctAns = normalizeAnswer(q.correctAnswer);
    } else {
      // Coding: Use normalizeOutput (whitespace-insensitive)
      userAns = normalizeOutput(response.answer);
      correctAns = normalizeOutput(q.correctAnswer);
    }

    // Fast path: MCQ + Coding are evaluated deterministically.
    // Coding uses normalized output comparison to avoid whitespace/casing false negatives.
    if (q.type === 'mcq' || q.type === 'coding' || userAns === correctAns) {
      const isCorrect = userAns === correctAns;
      return {
        index: i,
        isCorrect,
        score: isCorrect ? 10 : 0,
        correctAnswer: q.correctAnswer || "Unknown",
        explanation: q.explanation || "",
        topic: q.topic || "General",
        status: 'done'
      };
    }

    // Needs AI evaluation (for complex coding answers)
    return { index: i, question: q, response, topic: q.topic || "General", status: 'pending' };
  });

  // 2. Batch AI Evaluation for Pending (Coding/Short Answer)
  const pending = results.filter(r => r.status === 'pending');
  if (pending.length > 0) {
    try {
      const sysPrompt = "You are a coding evaluator. Score 0-10. Return ONLY JSON array of { \"index\": number, \"score\": number, \"feedback\": \"string\" }.";
      const userPrompt = `Evaluate these ${pending.length} student answers against expected outputs (comparing normalized versions):
      ${pending.map(p => {
        const isCodeQuestion = p.question.type === 'coding';
        const expectedAns = isCodeQuestion ? normalizeOutput(p.question.correctAnswer) : p.question.correctAnswer;
        const studentAns = isCodeQuestion ? normalizeOutput(p.response.answer) : p.response.answer;
        return `
      Item Index: ${p.index}
      Type: ${p.question.type}
      Question: ${p.question.question}
      Expected: ${expectedAns}
      Student: ${studentAns}
      `;
      }).join('\n---\n')}
      
      For coding questions, compare the normalized outputs (whitespace-insensitive).
      Return a JSON array of scores.`;

      const content = await callEvaluationAPI(sysPrompt, userPrompt, true);
      const aiScores = safeParse(content);

      if (Array.isArray(aiScores)) {
        aiScores.forEach(s => {
          const item = results[s.index];
          if (item) {
            item.score = s.score || 0;
            item.isCorrect = item.score >= 7;
            item.explanation = s.feedback || item.question.explanation;
            item.correctAnswer = item.question.correctAnswer;
            item.status = 'done';
          }
        });
      }
    } catch (e) {
      console.error("Batch Eval Error:", e);
    }
  }

  // Final Cleanup
  const processedResults = results.map(r => ({
    index: r.index,
    isCorrect: r.isCorrect || false,
    score: r.score || 0,
    correctAnswer: r.correctAnswer || "N/A",
    explanation: r.explanation || "No explanation available",
    topic: r.topic || "General"
  }));

  const correctCount = processedResults.filter(r => r.isCorrect).length;
  const gaps = results.filter(r => !r.isCorrect).map(r => r.topic).filter(Boolean);
  const correctTopics = results.filter(r => r.isCorrect).map(r => r.topic).filter(Boolean);

  return {
    results: processedResults,
    correctCount,
    totalQuestions: questions.length,
    gaps: [...new Set(gaps)],
    correctTopics: [...new Set(correctTopics)]
  };
}
