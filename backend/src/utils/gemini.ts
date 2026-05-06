import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AIzaSyCOFU8bukVrXTfE3xIQM3f9kbd4TU2XbfY';
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

// Prioritized model fallback list
const FALLBACK_MODELS = [
  process.env.GEMINI_MODEL || "gemini-2.5-flash", // Primary (requested)
  "gemini-2.0-flash",                             // Proven backup
  "gemini-1.5-flash-latest",                      // Standard backup
  "gemini-1.5-flash",                             // Legacy backup
  "gemini-pro"                                    // Final backup
];

/**
 * Call Gemini with exponential backoff & auto-fallback
 * Handles 429 (Rate Limit) with explicit 'retryDelay' support
 */
export async function callGemini(prompt: string, initialModel: string = FALLBACK_MODELS[0], maxRetries: number = 5): Promise<string> {
  const modelsToTry = [initialModel, ...FALLBACK_MODELS.filter(m => m !== initialModel)];
  let lastError: any;

  for (const currentModelName of modelsToTry) {
    try {
      console.log(`[Gemini API] Attempting call with model: ${currentModelName}`);
      const model = genAI.getGenerativeModel({ model: currentModelName });
      
      for (let i = 0; i < maxRetries; i++) {
        try {
          const result = await model.generateContent(prompt);
          const response = await result.response;
          return response.text();
        } catch (err: any) {
          lastError = err;
          
          // Detect 429 / 503
          const isRateLimited = err.message?.includes('429') || err.status === 429;
          const isOverloaded = err.message?.includes('503') || err.status === 503;

          if (isRateLimited || isOverloaded) {
            // Parse retryDelay from error (format might vary depending on SDK/API response)
            let waitTime = Math.pow(2, i) * 2000 + Math.random() * 1000;
            
            // Try to extract numerical wait from error message (e.g. "37s")
            const delayMatch = err.message?.match(/(\d+\.?\d*)s/);
            if (delayMatch && delayMatch[1]) {
              waitTime = (parseFloat(delayMatch[1]) + 1) * 1000;
              console.warn(`[Gemini API] Server requested ${delayMatch[1]}s wait. Sleeping...`);
            } else {
              console.warn(`[Gemini API] Quota limit. Retrying in ${Math.round(waitTime)}ms... (Attempt ${i + 1}/${maxRetries})`);
            }

            await new Promise(resolve => setTimeout(resolve, waitTime));
            continue;
          }
          
          // If it's a 404 (Model not found), break this inner loop and try next model
          if (err.message?.includes('404') || err.status === 404) {
            console.error(`[Gemini API] Model ${currentModelName} not found (404). Falling back...`);
            break; 
          }

          throw err; // For other errors, bubble up
        }
      }
    } catch (e: any) {
      lastError = e;
      console.error(`[Gemini API] Failure with ${currentModelName}:`, e.message);
      // Continue to next model in FALLBACK_MODELS
    }
  }

  throw new Error(`[Gemini API All Models Failed] Last Error: ${lastError?.message || 'Unknown'}`);
}

/**
 * Small helper to truncate text to prevent excessive payload sizes
 */
export function truncateText(text: string, maxLength: number = 15000): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '... [text truncated for processing]';
}
