import FinancialRecord from "../models/FinancialRecord.js";

const AMOUNT_TOLERANCE_INR = 2;
const DATE_TOLERANCE_MS = 3 * 24 * 60 * 60 * 1000;

const isMatchingCredit = (payout, credit, usedCreditIds) => {
  if (usedCreditIds.has(String(credit._id))) {
    return false;
  }

  const amountDifference = Math.abs(
    (credit.netAmount || 0) - (payout.netAmount || 0),
  );
  const timeDifference = Math.abs(
    new Date(credit.transactionDate) - new Date(payout.transactionDate),
  );

  return (
    amountDifference <= AMOUNT_TOLERANCE_INR &&
    timeDifference <= DATE_TOLERANCE_MS
  );
};

export async function reconcile(userId) {
  const records = await FinancialRecord.find({ userId });
  const payoutRecords = records.filter(
    (record) => record.recordType === "platform_earning",
  );
  const bankCredits = records.filter(
    (record) => record.recordType === "bank_credit",
  );

  const matchedCreditIds = new Set();

  for (const payout of payoutRecords) {
    const matchedCredit = bankCredits.find((credit) =>
      isMatchingCredit(payout, credit, matchedCreditIds),
    );

    if (matchedCredit) {
      payout.reconciliationStatus = "matched";
      payout.verificationStatus = "reconciled";

      matchedCredit.reconciliationStatus = "matched";
      matchedCredit.verificationStatus = "reconciled";

      matchedCreditIds.add(String(matchedCredit._id));
      await matchedCredit.save();
    } else {
      payout.reconciliationStatus = "unmatched";
    }

    await payout.save();
  }

  const matchedCount = payoutRecords.filter(
    (record) => record.reconciliationStatus === "matched",
  ).length;
  const unmatchedCount = payoutRecords.filter(
    (record) => record.reconciliationStatus === "unmatched",
  ).length;

  return {
    matched: matchedCount,
    unmatched: unmatchedCount,
    possible: 0,
    needsReview: 0,
  };
}
