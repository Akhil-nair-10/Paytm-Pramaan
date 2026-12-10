import test from "node:test";
import assert from "node:assert/strict";
import { computeReconciliation } from "../src/services/reconciliationService.js";

test("1. Exact match reconciles payout and credit", () => {
  const { summary } = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Swiggy",
      transactionDate: "2026-05-10",
      netAmount: 10000,
    },
    {
      _id: "c1",
      recordType: "bank_credit",
      platform: "Other",
      transactionDate: "2026-05-11",
      netAmount: 10000,
      description: "IMPS SWIGGY PAYOUT",
    },
  ]);

  assert.equal(summary.matched, 1);
  assert.equal(summary.unmatched, 0);
  assert.equal(summary.items[0].status, "matched");
});

test("2. Amount mismatch leaves payout unmatched", () => {
  const { summary } = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Zomato",
      transactionDate: "2026-05-10",
      netAmount: 10000,
    },
    {
      _id: "c1",
      recordType: "bank_credit",
      transactionDate: "2026-05-11",
      netAmount: 7000,
      description: "NEFT CREDIT",
    },
  ]);

  assert.equal(summary.matched, 0);
  assert.equal(summary.unmatched, 1);
});

test("3. Delayed settlement (4-10 days) marks possible_match; >10 days is unmatched", () => {
  const delayed = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Rapido",
      transactionDate: "2026-05-01",
      netAmount: 5000,
    },
    {
      _id: "c1",
      recordType: "bank_credit",
      transactionDate: "2026-05-07",
      netAmount: 5000,
      description: "RAPIDO",
    },
  ]);

  assert.equal(delayed.summary.possible, 1);
  assert.equal(delayed.summary.matched, 0);

  const tooLate = computeReconciliation([
    {
      _id: "p2",
      recordType: "platform_earning",
      platform: "Rapido",
      transactionDate: "2026-05-01",
      netAmount: 5000,
    },
    {
      _id: "c2",
      recordType: "bank_credit",
      transactionDate: "2026-05-25",
      netAmount: 5000,
      description: "RAPIDO",
    },
  ]);

  assert.equal(tooLate.summary.unmatched, 1);
});

test("4. Duplicate bank credit is flagged needs_review and not double-matched", () => {
  const { summary, updates } = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Uber",
      transactionDate: "2026-05-10",
      netAmount: 4000,
    },
    {
      _id: "c1",
      recordType: "bank_credit",
      transactionDate: "2026-05-11",
      netAmount: 4000,
      description: "UBER PAYOUT",
    },
    {
      _id: "c2",
      recordType: "bank_credit",
      transactionDate: "2026-05-11",
      netAmount: 4000,
      description: "UBER PAYOUT",
    },
  ]);

  assert.equal(summary.matched, 1);
  const duplicateCreditUpdate = updates.find((u) => u.id === "c2");
  assert.equal(duplicateCreditUpdate.reconciliationStatus, "needs_review");
});

test("5. Partial payout (two bank credits summing to one payout) marks possible_match", () => {
  const { summary } = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Swiggy",
      transactionDate: "2026-05-10",
      netAmount: 10000,
    },
    {
      _id: "c1",
      recordType: "bank_credit",
      transactionDate: "2026-05-11",
      netAmount: 6000,
      description: "SWIGGY PART 1",
    },
    {
      _id: "c2",
      recordType: "bank_credit",
      transactionDate: "2026-05-12",
      netAmount: 4000,
      description: "SWIGGY PART 2",
    },
  ]);

  assert.equal(summary.possible, 1);
  assert.equal(summary.items[0].status, "possible_match");
});

test("6. Multiple ambiguous exact candidates mark payout as needs_review", () => {
  const { summary } = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Swiggy",
      transactionDate: "2026-05-10",
      netAmount: 3000,
    },
    {
      _id: "c1",
      recordType: "bank_credit",
      transactionDate: "2026-05-10",
      netAmount: 3000,
      description: "NEFT TRANSFER A",
    },
    {
      _id: "c2",
      recordType: "bank_credit",
      transactionDate: "2026-05-11",
      netAmount: 3000,
      description: "NEFT TRANSFER B",
    },
  ]);

  assert.equal(summary.needsReview, 1);
  assert.equal(summary.matched, 0);
});

test("7. Unmatched payout remains unmatched", () => {
  const { summary } = computeReconciliation([
    {
      _id: "p1",
      recordType: "platform_earning",
      platform: "Zomato",
      transactionDate: "2026-05-10",
      netAmount: 8500,
    },
  ]);

  assert.equal(summary.unmatched, 1);
  assert.equal(summary.items[0].status, "unmatched");
});
