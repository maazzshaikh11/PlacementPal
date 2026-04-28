/**
 * Ollama Service - Local LLM Integration
 */
export async function callOllama(prompt, systemPrompt = "You are a helpful assistant.", jsonMode = false) {
  try {
    console.log("🤖 Calling Local Ollama...");
    
    const response = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2:1b",
        prompt: prompt,
        system: systemPrompt,
        stream: false,
        format: jsonMode ? "json" : undefined,
        options: { 
          temperature: 0.3, 
          num_predict: 1024 // Increased for batch generation
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama Error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.response;
  } catch (error) {
    console.error("❌ Ollama Call Failed:", error.message);
    throw error;
  }
}

// Alias for backward compatibility
export const callOllamaAPI = callOllama;
