// @ts-nocheck
import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Map tracks to specific topics to guide the LLM
const trackTopics: Record<string, string> = {
  'Programming & DSA': 'Data Structures, Algorithms & Problem Solving. Test your skills in arrays, trees, graphs, sorting, dynamic programming, and competitive coding concepts, Sorting Algorithms, Heaps & Priority Queues, Graph Algorithms, Dynamic Programming.',
  'Data Science & ML': 'Machine Learning, Deep Learning & Analytics. Evaluate your understanding of ML algorithms, neural networks, model evaluation, and data analysis techniques. Neural Networks, Activation Functions, Model Evaluation, Deep Learning.',
  'Database Management & SQL': 'SQL, Normalization, Indexing & Transactions. Assess your knowledge of relational databases, SQL queries, normalization, indexing, and ACID properties. Normalization, SQL Joins, Indexing & Optimization, Transactions & ACID.',
  'Backend / Web Dev': 'Node.js, REST APIs, Authentication & HTTP. Test your expertise in building backend systems with Node.js, Express, REST APIs, JWT authentication, and HTTP protocols. REST APIs, HTTP Status Codes, Node.js & Express, Authentication & JWT.'
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { track, numQuestions = 15 } = await req.json();

    if (!track) {
      throw new Error("Track is required");
    }

    const topics = trackTopics[track] || 'General technical concepts';
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured");
    }
    
    // We want a mix of MCQ and practical/coding questions
    const mcqCount = Math.ceil(numQuestions * 0.6); // 60% MCQ
    const codingCount = numQuestions - mcqCount;    // 40% practical

    const systemPrompt = `You are an expert technical interviewer and examiner.
Generate an assessment for the "${track}" track. The assessment must cover these topics: ${topics}.

You MUST generate EXACTLY ${numQuestions} questions in total:
- ${mcqCount} Multiple Choice Questions (type: "mcq")
- ${codingCount} Practical/Coding/Short-Answer Questions (type: "coding")

Mix the difficulty levels (Easy, Medium, Hard).

Return ONLY a perfectly valid JSON array containing the question objects. No markdown formatting, no \`\`\`json wrappers, just the raw array starting with [ and ending with ].

Format for MCQ:
{
  "id": "unique-id-1",
  "type": "mcq",
  "question": "The actual question text",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswer": 1, // The ZERO-BASED INDEX of the correct option (integer)
  "topic": "Specific Topic (e.g., Arrays)",
  "explanation": "Why this is the correct answer",
  "difficulty": "Easy" | "Medium" | "Hard"
}

Format for Coding/Short-Answer:
{
  "id": "unique-id-2",
  "type": "coding",
  "question": "A coding problem, code snippet, or technical question that requires a short typed answer. (e.g., 'What is the time complexity of Bubble Sort? Express in Big-O notation.')",
  "options": null,
  "correctAnswer": "The exact expected string or number (e.g., 'O(n^2)')",
  "topic": "Specific Topic",
  "explanation": "Why this is correct",
  "difficulty": "Easy" | "Medium" | "Hard"
}`;

    console.log(`Generating ${numQuestions} dynamic questions for ${track} using Gemini 2.0 Flash Lite...`);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt }] }],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
          }
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API Error:", response.status, errorText);
      throw new Error(`AI generation failed: ${response.status}`);
    }

    const data = await response.json();
    const aiContent = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!aiContent) {
      throw new Error("Empty response from AI");
    }

    // Clean up potential markdown formatting if the model disobeys instructions
    let jsonContent = aiContent.trim();
    if (jsonContent.startsWith('```json')) jsonContent = jsonContent.slice(7);
    if (jsonContent.startsWith('```')) jsonContent = jsonContent.slice(3);
    if (jsonContent.endsWith('```')) jsonContent = jsonContent.slice(0, -3);
    jsonContent = jsonContent.trim();

    let generatedQuestions;
    try {
      generatedQuestions = JSON.parse(jsonContent);
    } catch (parseErr) {
      console.error("Failed to parse AI response as JSON:", jsonContent);
      // Try to find array brackets via regex as fallback
      const match = jsonContent.match(/\[[\s\S]*\]/);
      if (match) {
        generatedQuestions = JSON.parse(match[0]);
      } else {
        throw new Error("AI did not return a valid JSON array");
      }
    }

    if (!Array.isArray(generatedQuestions)) {
      throw new Error("AI did not return an array of questions");
    }

    // Enforce questionNumber field for frontend
    const finalQuestions = generatedQuestions.map((q, idx) => ({
      ...q,
      questionNumber: idx + 1,
      id: q.id || `gen-${idx}-${Date.now()}`
    }));

    console.log(`Successfully generated ${finalQuestions.length} AI questions`);

    return new Response(
      JSON.stringify({
        success: true,
        questions: finalQuestions,
        totalQuestions: finalQuestions.length,
        selectedCount: finalQuestions.length,
        version: "2.2-lite-flash-2.0"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Dynamic Assessment generation error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
