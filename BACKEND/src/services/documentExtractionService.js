import fs from "fs/promises";
import Document from "../models/Document.js";
import FinancialRecord from "../models/FinancialRecord.js";
import { askGemini } from "./geminiService.js";

const EXTRACTION_SCHEMA = [
  "Return JSON only:",
  "{",
  "  transactions: [{",
  "    transactionDate: string | null,",
  "    description: string | null,",
  "    grossAmount: number | null,",
  "    incentiveAmount: number | null,",
  "    deductionAmount: number | null,",
  "    netAmount: number | null,",
  '    recordType: "platform_earning" | "incentive" | "deduction" | "bank_credit" | "expense" | "adjustment",',
  "    platform: string | null,",
  "    currency: string | null,",
  "    confidence: number | null,",
  "    sourceReference: string | null",
  "  }],",
  "  needsReview: boolean",
  "}.",
  "Never infer missing values; use null.",
].join(" ");

const parseExtractionResponse = (rawResponse) => {
  const cleanedJson = rawResponse.replace(/^```json|```$/g, "").trim();
  const parsedData = JSON.parse(cleanedJson);

  if (!Array.isArray(parsedData.transactions)) {
    throw new Error("Invalid AI extraction format");
  }

  return parsedData;
};

export async function processDocument(document) {
  await Document.findByIdAndUpdate(document._id, {
    processingStatus: "processing",
  });

  try {
    const fileBytes = await fs.readFile(`uploads/${document.storedFileName}`);
    const prompt = `You extract financial records from a user-provided ${document.mimeType} document. ${EXTRACTION_SCHEMA}`;

    const rawResponse = await askGemini([
      { text: prompt },
      {
        inlineData: {
          mimeType: document.mimeType,
          data: fileBytes.toString("base64"),
        },
      },
    ]);

    const extractedData = parseExtractionResponse(rawResponse);
    const verificationStatus = extractedData.needsReview
      ? "needs_review"
      : "extracted";

    for (const transaction of extractedData.transactions) {
      if (!transaction.transactionDate || !transaction.recordType) {
        continue;
      }

      const fallbackReference = `${document._id}-${transaction.transactionDate}-${transaction.description || ""}`;

      await FinancialRecord.create({
        userId: document.userId,
        documentId: document._id,
        platform: transaction.platform || document.platform,
        recordType: transaction.recordType,
        transactionDate: new Date(transaction.transactionDate),
        description: transaction.description,
        grossAmount: transaction.grossAmount,
        incentiveAmount: transaction.incentiveAmount,
        deductionAmount: transaction.deductionAmount,
        netAmount: transaction.netAmount,
        currency: transaction.currency || "INR",
        sourceType: "document",
        verificationStatus,
        extractionConfidence: transaction.confidence,
        sourceReference: transaction.sourceReference || fallbackReference,
      });
    }

    await Document.findByIdAndUpdate(document._id, {
      processingStatus: extractedData.needsReview ? "needs_review" : "processed",
      extractionStatus: "complete",
      extractedData,
      processingError: null,
    });
  } catch (error) {
    await Document.findByIdAndUpdate(document._id, {
      processingStatus: "failed",
      extractionStatus: "failed",
      processingError:
        "Extraction could not be completed. Please retry with a clearer document.",
    });
  }
}
