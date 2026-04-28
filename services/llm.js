import dotenv from 'dotenv';
import pLimit from 'p-limit';
dotenv.config();

import { callOllama } from "./ollama.js";

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_RESUME_API_KEY = process.env.GROQ_RESUME_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

// ✅ Allow 2 parallel calls (MCQ + Coding)
const limit = pLimit(2);

/**
 * Main Groq API wrapper (Assessment)
 */
export async function callGroqAPI(systemPrompt, userPrompt, jsonMode = false, retries = 3) {
  return limit(() => callWithRetry(GROQ_API_KEY, systemPrompt, userPrompt, jsonMode, retries));
}

/**
 * Groq API wrapper for Resume Chat (Separate Key)
 */
export async function callGroqResumeAPI(systemPrompt, userPrompt, jsonMode = false, retries = 3) {
  // Use a separate limit or no limit for chat? Let's use no limit for now to ensure speed
  return callWithRetry(GROQ_RESUME_API_KEY || GROQ_API_KEY, systemPrompt, userPrompt, jsonMode, retries);
}

// Aliases
export const callEvaluationAPI = callGroqAPI;
export const callNvidiaAPI = callGroqAPI;
export const callCohereAPI = callGroqAPI;

/**
 * Ollama fallback
 */
export async function callOllamaAPI(systemPrompt, userPrompt, jsonMode = false) {
  return callOllama(userPrompt, systemPrompt, jsonMode);
}

/**
 * Core API call with retry + fallback
 */
async function callWithRetry(apiKey, systemPrompt, userPrompt, jsonMode, retries, delay = 3000) {
  if (!apiKey) {
    throw new Error("❌ API Key missing in .env");
  }

  // ✅ FIX 1: Prompt validation (CRITICAL)
  if (!userPrompt || typeof userPrompt !== "string" || userPrompt.trim() === "") {
    throw new Error("❌ userPrompt is empty or invalid");
  }

  try {
    const messages = [];

    if (systemPrompt && systemPrompt.trim() !== "") {
      messages.push({ role: "system", content: systemPrompt });
    }

    messages.push({ role: "user", content: userPrompt });

    const payload = {
      model: "llama-3.3-70b-versatile",
      messages,
      temperature: 0.5,
      max_tokens: 4096
    };

    if (jsonMode) {
      payload.response_format = { type: "json_object" };
    }

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    // 🔁 Handle rate limit
    if (response.status === 429 && retries > 0) {
      const wait = delay + Math.random() * 1000;
      console.warn(`⚠️ Rate limited. Retrying in ${(wait / 1000).toFixed(1)}s...`);
      await new Promise(res => setTimeout(res, wait));
      return callWithRetry(apiKey, systemPrompt, userPrompt, jsonMode, retries - 1, delay * 2);
    }

    // ❌ Other errors
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq Error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;

    // ✅ FIX 2: Empty response check
    if (!content || content.trim() === "") {
      throw new Error("❌ Empty response from Groq");
    }

    return content;

  } catch (error) {
    if (retries > 0) {
      const wait = delay + Math.random() * 1000;
      console.warn(`⚠️ Error: ${error.message}. Retrying in ${(wait / 1000).toFixed(1)}s...`);
      await new Promise(res => setTimeout(res, wait));
      return callWithRetry(apiKey, systemPrompt, userPrompt, jsonMode, retries - 1, delay * 2);
    }

    // 🛟 FINAL FALLBACK
    console.warn("⚠️ Groq failed. Falling back to Ollama...");
    try {
      return await callOllamaAPI(systemPrompt, userPrompt, jsonMode);
    } catch (ollamaErr) {
      console.error("❌ Ollama also failed:", ollamaErr.message);
      throw error;
    }
  }
}


/**
 * Safe JSON parser
 */
export function safeParse(text) {
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    try {
      const match =
        text.match(/```json\n([\s\S]*?)\n```/) ||
        text.match(/```([\s\S]*?)```/);

      if (match) return JSON.parse(match[1].trim());

      const start = Math.min(
        ...[text.indexOf('{'), text.indexOf('[')].filter(i => i !== -1)
      );
      const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));

      if (start !== -1 && end !== -1) {
        return JSON.parse(text.substring(start, end + 1));
      }
    } catch {
      console.error("❌ JSON Parse Failed:", text);
    }
  }

  return {};
}