import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

export const gemini = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
