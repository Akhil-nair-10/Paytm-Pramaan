import { gemini, geminiModel } from "../config/gemini.js";
import ApiError from "../utils/ApiError.js";

export async function askGemini(prompt) {
  if (!gemini) {
    throw new ApiError(
      503,
      "AI service is not configured. Add GEMINI_API_KEY to enable this feature.",
    );
  }

  const result = await gemini.models.generateContent({
    model: geminiModel,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  return result.text;
}
