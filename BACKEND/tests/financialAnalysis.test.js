import test from "node:test";
import assert from "node:assert/strict";
import { computeOverviewFromRecords } from "../src/services/financialAnalysisService.js";

test("1. Normal platform earnings", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Swiggy",
      transactionDate: "2026-01-15T00:00:00.000Z",
      grossAmount: 15000,
      netAmount: 15000,
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.totalGross, 15000);
  assert.equal(overview.netPayouts, 15000);
  assert.equal(overview.hasIncompleteEvidence, false);
  assert.deepEqual(overview.monthly, [{ month: "2026-01", net: 15000 }]);
  assert.deepEqual(overview.platforms, [{ platform: "Swiggy", amount: 15000 }]);
});

test("2. Earnings with incentives and deductions without double counting", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Rapido",
      transactionDate: "2026-02-10T00:00:00.000Z",
      grossAmount: 18000,
      incentiveAmount: 2500,
      deductionAmount: 1000,
      netAmount: 19500,
      currency: "INR",
      verificationStatus: "extracted",
    },
    // Component breakdown on same document/platform/date must not be added again.
    {
      documentId: "doc1",
      recordType: "incentive",
      platform: "Rapido",
      transactionDate: "2026-02-10T00:00:00.000Z",
      netAmount: 2500,
      currency: "INR",
      verificationStatus: "extracted",
    },
    {
      documentId: "doc1",
      recordType: "deduction",
      platform: "Rapido",
      transactionDate: "2026-02-10T00:00:00.000Z",
      netAmount: 1000,
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.totalGross, 18000);
  assert.equal(overview.incentives, 2500);
  assert.equal(overview.deductions, 1000);
  assert.equal(overview.netPayouts, 19500);
});

test("3. Bank credit matching an existing payout does not inflate earnings", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Zomato",
      transactionDate: "2026-03-05T00:00:00.000Z",
      grossAmount: 12000,
      netAmount: 12000,
      currency: "INR",
      verificationStatus: "reconciled",
    },
    {
      documentId: "doc2",
      recordType: "bank_credit",
      platform: "Other",
      transactionDate: "2026-03-06T00:00:00.000Z",
      netAmount: 12000,
      description: "NEFT ZOMATO PAYOUT",
      currency: "INR",
      verificationStatus: "reconciled",
    },
  ]);

  assert.equal(overview.totalGross, 12000);
  assert.equal(overview.netPayouts, 12000);
  assert.deepEqual(overview.platforms, [{ platform: "Zomato", amount: 12000 }]);
});

test("4. Duplicate records are skipped without inflating totals", () => {
  const record = {
    documentId: "doc1",
    recordType: "platform_earning",
    platform: "Uber",
    transactionDate: "2026-03-10T00:00:00.000Z",
    grossAmount: 8000,
    netAmount: 8000,
    description: "Weekly payout",
    currency: "INR",
    verificationStatus: "extracted",
  };

  const overview = computeOverviewFromRecords([record, { ...record, documentId: "doc2" }]);

  assert.equal(overview.netPayouts, 8000);
  assert.equal(overview.duplicateCount, 1);
});

test("5. Missing amounts are excluded and flagged as incomplete evidence", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Rapido",
      transactionDate: "2026-03-10T00:00:00.000Z",
      grossAmount: null,
      netAmount: null,
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.netPayouts, 0);
  assert.equal(overview.excludedRecordCount, 1);
  assert.equal(overview.hasIncompleteEvidence, true);
});

test("6. Invalid dates are excluded safely without crashing", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Swiggy",
      transactionDate: "not-a-date",
      grossAmount: 5000,
      netAmount: 5000,
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.netPayouts, 0);
  assert.equal(overview.excludedRecordCount, 1);
  assert.equal(overview.hasIncompleteEvidence, true);
});

test("7. Multiple platforms aggregate accurately", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Swiggy",
      transactionDate: "2026-04-01T00:00:00.000Z",
      grossAmount: 10000,
      netAmount: 10000,
      currency: "INR",
      verificationStatus: "extracted",
    },
    {
      documentId: "doc2",
      recordType: "platform_earning",
      platform: "Zomato",
      transactionDate: "2026-04-05T00:00:00.000Z",
      grossAmount: 7500,
      netAmount: 7500,
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.netPayouts, 17500);
  assert.equal(overview.platforms.length, 2);
});

test("8. Expenses remain separate from earnings", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Rapido",
      transactionDate: "2026-04-10T00:00:00.000Z",
      grossAmount: 14000,
      netAmount: 14000,
      currency: "INR",
      verificationStatus: "extracted",
    },
    {
      documentId: "doc2",
      recordType: "expense",
      platform: "Rapido",
      transactionDate: "2026-04-12T00:00:00.000Z",
      netAmount: 3200,
      description: "Fuel",
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.netPayouts, 14000);
  assert.equal(overview.recordedExpenses, 3200);
});

test("9. Partial payouts sum accurately across installments", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Uber",
      transactionDate: "2026-05-02T00:00:00.000Z",
      grossAmount: 6000,
      netAmount: 6000,
      description: "Part 1",
      currency: "INR",
      verificationStatus: "extracted",
    },
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Uber",
      transactionDate: "2026-05-04T00:00:00.000Z",
      grossAmount: 4000,
      netAmount: 4000,
      description: "Part 2",
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.equal(overview.netPayouts, 10000);
  assert.deepEqual(overview.monthly, [{ month: "2026-05", net: 10000 }]);
});

test("10. Earnings received in a different calendar month from work period use settlement date", () => {
  const overview = computeOverviewFromRecords([
    {
      documentId: "doc1",
      recordType: "platform_earning",
      platform: "Swiggy",
      payoutPeriodStart: "2026-04-24T00:00:00.000Z",
      payoutPeriodEnd: "2026-04-30T00:00:00.000Z",
      transactionDate: "2026-05-02T00:00:00.000Z",
      grossAmount: 9000,
      netAmount: 9000,
      currency: "INR",
      verificationStatus: "extracted",
    },
  ]);

  assert.deepEqual(overview.monthly, [{ month: "2026-05", net: 9000 }]);
});
