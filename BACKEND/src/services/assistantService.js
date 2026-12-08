import FinancialRecord from "../models/FinancialRecord.js";
import { calculateOverview } from "./financialAnalysisService.js";
import { askGemini } from "./geminiService.js";

export async function answerQuestion(userId, question) {
  const [overview, recentRecords] = await Promise.all([
    calculateOverview(userId),
    FinancialRecord.find({ userId })
      .sort({ transactionDate: -1 })
      .limit(30)
      .lean(),
  ]);

  const context = {
    overview,
    records: recentRecords.map((record) => ({
      date: record.transactionDate,
      type: record.recordType,
      platform: record.platform,
      net: record.netAmount,
      status: record.reconciliationStatus,
    })),
  };

  const prompt = [
    "You are Pramaan's financial assistant.",
    "Answer only from this JSON data. Never invent figures, make lending promises, or claim verification.",
    "Say when data is unavailable.",
    `Context: ${JSON.stringify(context)}.`,
    `Question: ${question}`,
  ].join(" ");

  const rawResponse = await askGemini(prompt);

  try {
    const parsedResponse = JSON.parse(rawResponse);
    return parsedResponse.answer || parsedResponse.response || rawResponse;
  } catch {
    return rawResponse;
  }
}
