import test from "node:test";
import assert from "node:assert/strict";
import { validateAndNormalizeExtraction } from "../src/services/documentExtractionService.js";

const sampleDoc = {
  _id: "doc123",
  userId: "user123",
  originalFileName: "swiggy-may.pdf",
  documentType: "earnings_statement",
  platform: "Swiggy",
  mimeType: "application/pdf",
};

test("1. Valid Gemini extraction response produces extracted records (never source_authenticated)", () => {
  const payload = JSON.stringify({
    transactions: [
      {
        transactionDate: "2026-05-05",
        description: "Weekly payout",
        grossAmount: 12000,
        incentiveAmount: 1000,
        deductionAmount: 500,
        netAmount: 12500,
        recordType: "platform_earning",
        platform: "Swiggy",
        currency: "INR",
        confidence: 0.92,
        sourceReference: "PAY-001",
      },
    ],
    needsReview: false,
  });

  const result = validateAndNormalizeExtraction(payload, sampleDoc);

  assert.equal(result.acceptedRecords.length, 1);
  assert.equal(result.requiresReview, false);
  assert.equal(result.acceptedRecords[0].verificationStatus, "extracted");
  assert.notEqual(result.acceptedRecords[0].verificationStatus, "source_authenticated");
  assert.equal(result.acceptedRecords[0].originalFileName, "swiggy-may.pdf");
});

test("2. Malformed JSON throws validation error", () => {
  assert.throws(
    () => validateAndNormalizeExtraction("{not valid json", sampleDoc),
    /Malformed JSON/,
  );
});

test("3. Unsupported recordType fails Zod schema validation", () => {
  const payload = JSON.stringify({
    transactions: [
      {
        transactionDate: "2026-05-05",
        netAmount: 5000,
        recordType: "crypto_airdrop",
      },
    ],
    needsReview: false,
  });

  assert.throws(
    () => validateAndNormalizeExtraction(payload, sampleDoc),
    /schema validation/,
  );
});

test("4. Invalid dates reject transaction and flag needsReview", () => {
  const payload = JSON.stringify({
    transactions: [
      {
        transactionDate: "invalid-date",
        netAmount: 5000,
        recordType: "platform_earning",
      },
    ],
    needsReview: false,
  });

  const result = validateAndNormalizeExtraction(payload, sampleDoc);

  assert.equal(result.acceptedRecords.length, 0);
  assert.equal(result.rejectedTransactions.length, 1);
  assert.equal(result.requiresReview, true);
});

test("5. Negative non-adjustment amounts are rejected", () => {
  const payload = JSON.stringify({
    transactions: [
      {
        transactionDate: "2026-05-05",
        netAmount: -500,
        recordType: "platform_earning",
      },
    ],
    needsReview: false,
  });

  const result = validateAndNormalizeExtraction(payload, sampleDoc);

  assert.equal(result.acceptedRecords.length, 0);
  assert.equal(result.rejectedTransactions.length, 1);
  assert.equal(result.requiresReview, true);
});

test("6. Empty transactions array flags needsReview", () => {
  const payload = JSON.stringify({
    transactions: [],
    needsReview: false,
  });

  const result = validateAndNormalizeExtraction(payload, sampleDoc);

  assert.equal(result.acceptedRecords.length, 0);
  assert.equal(result.requiresReview, true);
});

test("7. Low confidence or needsReview=true marks records as needs_review", () => {
  const payload = JSON.stringify({
    transactions: [
      {
        transactionDate: "2026-05-05",
        netAmount: 4200,
        recordType: "platform_earning",
        confidence: 0.4,
      },
    ],
    needsReview: false,
  });

  const result = validateAndNormalizeExtraction(payload, sampleDoc);

  assert.equal(result.acceptedRecords.length, 1);
  assert.equal(result.acceptedRecords[0].verificationStatus, "needs_review");
  assert.equal(result.requiresReview, true);
});

test("8. Deterministic sourceReference prevents duplicate records on retry", () => {
  const payload = JSON.stringify({
    transactions: [
      {
        transactionDate: "2026-05-05",
        netAmount: 4200,
        recordType: "platform_earning",
      },
    ],
    needsReview: false,
  });

  const firstRun = validateAndNormalizeExtraction(payload, sampleDoc);
  const secondRun = validateAndNormalizeExtraction(payload, sampleDoc);

  assert.equal(
    firstRun.acceptedRecords[0].sourceReference,
    secondRun.acceptedRecords[0].sourceReference,
  );
});
