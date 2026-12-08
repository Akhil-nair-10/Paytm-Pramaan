import { GoogleGenAI } from '@google/genai';
export const gemini = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;
export const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
