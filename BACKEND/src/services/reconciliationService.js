import FinancialRecord from "../models/FinancialRecord.js";
import {
  dayKey,
  isFiniteNumber,
  isValidDate,
  money,
} from "../utils/financialHelpers.js";

const EXACT_AMOUNT_TOLERANCE_INR = 2;
const EXACT_DATE_TOLERANCE_DAYS = 3;
const DELAYED_DATE_TOLERANCE_DAYS = 10;
const PARTIAL_WINDOW_DAYS = 7;
const KNOWN_PLATFORMS = ["rapido", "swiggy", "zomato", "uber"];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const getRecordAmount = (record) => {
  if (isFiniteNumber(record.netAmount)) {
    return record.netAmount;
  }

  if (isFiniteNumber(record.grossAmount)) {
    return record.grossAmount;
  }

  return null;
};

const getDayDifference = (dateA, dateB) => {
  return Math.abs(new Date(dateA) - new Date(dateB)) / MS_PER_DAY;
};

const hasConflictingPlatform = (payoutPlatform, credit) => {
  const normalizedPayout = (payoutPlatform || "").trim().toLowerCase();

  if (!normalizedPayout || normalizedPayout === "other") {
    return false;
  }

  const creditText = `${credit.platform || ""} ${credit.description || ""}`
    .trim()
    .toLowerCase();

  for (const platformName of KNOWN_PLATFORMS) {
    if (
      platformName !== normalizedPayout &&
      creditText.includes(platformName) &&
      !creditText.includes(normalizedPayout)
    ) {
      return true;
    }
  }

  return false;
};

const creditMatchesPlatformOrRef = (payout, credit) => {
  const payoutPlatform = (payout.platform || "").trim().toLowerCase();
  const creditText = `${credit.platform || ""} ${credit.description || ""}`
    .trim()
    .toLowerCase();

  if (payoutPlatform && payoutPlatform !== "other" && creditText.includes(payoutPlatform)) {
    return true;
  }

  if (
    payout.sourceReference &&
    credit.description &&
    credit.description.toLowerCase().includes(payout.sourceReference.toLowerCase())
  ) {
    return true;
  }

  return false;
};

const findPartialCreditCombo = (payout, payoutAmount, availableCredits) => {
  const windowCredits = availableCredits.filter((credit) => {
    const amount = getRecordAmount(credit);
    if (!isFiniteNumber(amount) || amount <= 0 || amount >= payoutAmount) {
      return false;
    }

    if (hasConflictingPlatform(payout.platform, credit)) {
      return false;
    }

    return getDayDifference(credit.transactionDate, payout.transactionDate) <= PARTIAL_WINDOW_DAYS;
  });

  if (windowCredits.length < 2) {
    return null;
  }

  // Check pairs of credits first, then full window sum for simplicity and predictability.
  for (let i = 0; i < windowCredits.length; i += 1) {
    for (let j = i + 1; j < windowCredits.length; j += 1) {
      const sum =
        getRecordAmount(windowCredits[i]) + getRecordAmount(windowCredits[j]);
      if (Math.abs(sum - payoutAmount) <= EXACT_AMOUNT_TOLERANCE_INR) {
        return [windowCredits[i], windowCredits[j]];
      }
    }
  }

  const totalWindowSum = windowCredits.reduce(
    (sum, credit) => sum + getRecordAmount(credit),
    0,
  );

  if (Math.abs(totalWindowSum - payoutAmount) <= EXACT_AMOUNT_TOLERANCE_INR) {
    return windowCredits;
  }

  return null;
};

export function computeReconciliation(records) {
  const payouts = records.filter(
    (record) => record.recordType === "platform_earning",
  );
  const rawCredits = records.filter(
    (record) => record.recordType === "bank_credit",
  );
  const otherRecords = records.filter(
    (record) =>
      record.recordType !== "platform_earning" &&
      record.recordType !== "bank_credit",
  );

  const updates = [];

  for (const record of otherRecords) {
    updates.push({
      id: record._id,
      reconciliationStatus: "not_applicable",
      reconciliationNote: null,
      matchedRecordIds: [],
    });
  }

  // Identify duplicate bank credits so they are flagged instead of double-matching.
  const seenCreditSignatures = new Set();
  const availableCredits = [];

  for (const credit of rawCredits) {
    const amount = getRecordAmount(credit);

    if (
      credit.verificationStatus === "needs_review" ||
      !isValidDate(credit.transactionDate) ||
      !isFiniteNumber(amount)
    ) {
      updates.push({
        id: credit._id,
        reconciliationStatus: "needs_review",
        reconciliationNote: "Incomplete bank credit record requires review",
        matchedRecordIds: [],
      });
      continue;
    }

    const signature = [
      dayKey(credit.transactionDate),
      amount,
      (credit.description || "").trim().toLowerCase(),
    ].join("|");

    if (seenCreditSignatures.has(signature)) {
      updates.push({
        id: credit._id,
        reconciliationStatus: "needs_review",
        reconciliationNote: "Possible duplicate bank credit record",
        matchedRecordIds: [],
      });
      continue;
    }

    seenCreditSignatures.add(signature);
    availableCredits.push(credit);
  }

  const usedCreditIds = new Set();
  const items = [];

  for (const payout of payouts) {
    const payoutAmount = getRecordAmount(payout);

    if (
      payout.verificationStatus === "needs_review" ||
      !isValidDate(payout.transactionDate) ||
      !isFiniteNumber(payoutAmount)
    ) {
      const note = "Incomplete payout record requires review";
      updates.push({
        id: payout._id,
        reconciliationStatus: "needs_review",
        reconciliationNote: note,
        matchedRecordIds: [],
      });
      items.push({
        id: payout._id,
        transactionDate: payout.transactionDate || null,
        platform: payout.platform || "Other",
        amount: payoutAmount,
        status: "needs_review",
        note,
        matchedCredit: null,
        sourceDocument: payout.originalFileName || null,
        sourceReference: payout.sourceReference || null,
      });
      continue;
    }

    const unusedCredits = availableCredits.filter(
      (credit) => !usedCreditIds.has(String(credit._id)),
    );

    const exactCandidates = unusedCredits.filter((credit) => {
      if (hasConflictingPlatform(payout.platform, credit)) {
        return false;
      }

      const creditAmount = getRecordAmount(credit);
      const amountDiff = Math.abs(creditAmount - payoutAmount);
      const dayDiff = getDayDifference(
        credit.transactionDate,
        payout.transactionDate,
      );

      return (
        amountDiff <= EXACT_AMOUNT_TOLERANCE_INR &&
        dayDiff <= EXACT_DATE_TOLERANCE_DAYS
      );
    });

    if (exactCandidates.length > 1) {
      // Narrow down by platform/reference mention if one candidate clearly matches.
      const strongMatches = exactCandidates.filter((credit) =>
        creditMatchesPlatformOrRef(payout, credit),
      );

      if (strongMatches.length === 1) {
        exactCandidates.splice(0, exactCandidates.length, strongMatches[0]);
      } else {
        const note =
          "Multiple bank credits match this payout; manual review required";
        updates.push({
          id: payout._id,
          reconciliationStatus: "needs_review",
          reconciliationNote: note,
          matchedRecordIds: [],
        });
        items.push({
          id: payout._id,
          transactionDate: payout.transactionDate,
          platform: payout.platform || "Other",
          amount: money(payoutAmount),
          status: "needs_review",
          note,
          matchedCredit: null,
          sourceDocument: payout.originalFileName || null,
          sourceReference: payout.sourceReference || null,
        });
        continue;
      }
    }

    if (exactCandidates.length === 1) {
      const matchedCredit = exactCandidates[0];
      const note = "Matched by amount and settlement window";

      usedCreditIds.add(String(matchedCredit._id));

      updates.push({
        id: payout._id,
        reconciliationStatus: "matched",
        verificationStatus: "reconciled",
        reconciliationNote: note,
        matchedRecordIds: [matchedCredit._id],
      });
      updates.push({
        id: matchedCredit._id,
        reconciliationStatus: "matched",
        verificationStatus: "reconciled",
        reconciliationNote: note,
        matchedRecordIds: [payout._id],
      });

      items.push({
        id: payout._id,
        transactionDate: payout.transactionDate,
        platform: payout.platform || "Other",
        amount: money(payoutAmount),
        status: "matched",
        note,
        matchedCredit: {
          id: matchedCredit._id,
          transactionDate: matchedCredit.transactionDate,
          amount: money(getRecordAmount(matchedCredit)),
          sourceDocument: matchedCredit.originalFileName || null,
          sourceReference: matchedCredit.sourceReference || null,
        },
        sourceDocument: payout.originalFileName || null,
        sourceReference: payout.sourceReference || null,
      });
      continue;
    }

    // Check delayed settlement or close-amount possible matches.
    const possibleCandidates = unusedCredits.filter((credit) => {
      if (hasConflictingPlatform(payout.platform, credit)) {
        return false;
      }

      const creditAmount = getRecordAmount(credit);
      const amountDiff = Math.abs(creditAmount - payoutAmount);
      const dayDiff = getDayDifference(
        credit.transactionDate,
        payout.transactionDate,
      );

      const isDelayedExact =
        amountDiff <= EXACT_AMOUNT_TOLERANCE_INR &&
        dayDiff > EXACT_DATE_TOLERANCE_DAYS &&
        dayDiff <= DELAYED_DATE_TOLERANCE_DAYS;

      const closeTolerance = Math.max(50, payoutAmount * 0.05);
      const isCloseAmount =
        amountDiff > EXACT_AMOUNT_TOLERANCE_INR &&
        amountDiff <= closeTolerance &&
        dayDiff <= EXACT_DATE_TOLERANCE_DAYS;

      return isDelayedExact || isCloseAmount;
    });

    if (possibleCandidates.length > 0) {
      const candidate = possibleCandidates[0];
      const dayDiff = getDayDifference(
        candidate.transactionDate,
        payout.transactionDate,
      );
      const note =
        dayDiff > EXACT_DATE_TOLERANCE_DAYS
          ? "Possible delayed settlement match; confirm manually"
          : "Possible partial or fee-adjusted match; confirm manually";

      usedCreditIds.add(String(candidate._id));

      updates.push({
        id: payout._id,
        reconciliationStatus: "possible_match",
        reconciliationNote: note,
        matchedRecordIds: [candidate._id],
      });
      updates.push({
        id: candidate._id,
        reconciliationStatus: "possible_match",
        reconciliationNote: note,
        matchedRecordIds: [payout._id],
      });

      items.push({
        id: payout._id,
        transactionDate: payout.transactionDate,
        platform: payout.platform || "Other",
        amount: money(payoutAmount),
        status: "possible_match",
        note,
        matchedCredit: {
          id: candidate._id,
          transactionDate: candidate.transactionDate,
          amount: money(getRecordAmount(candidate)),
          sourceDocument: candidate.originalFileName || null,
          sourceReference: candidate.sourceReference || null,
        },
        sourceDocument: payout.originalFileName || null,
        sourceReference: payout.sourceReference || null,
      });
      continue;
    }

    // Check multiple credits summing to a single payout (partial payouts).
    const partialCombo = findPartialCreditCombo(
      payout,
      payoutAmount,
      unusedCredits,
    );

    if (partialCombo) {
      const note =
        "Multiple bank credits sum to payout amount (possible partial settlements)";
      const creditIds = partialCombo.map((credit) => credit._id);

      for (const credit of partialCombo) {
        usedCreditIds.add(String(credit._id));
        updates.push({
          id: credit._id,
          reconciliationStatus: "possible_match",
          reconciliationNote: note,
          matchedRecordIds: [payout._id],
        });
      }

      updates.push({
        id: payout._id,
        reconciliationStatus: "possible_match",
        reconciliationNote: note,
        matchedRecordIds: creditIds,
      });

      items.push({
        id: payout._id,
        transactionDate: payout.transactionDate,
        platform: payout.platform || "Other",
        amount: money(payoutAmount),
        status: "possible_match",
        note,
        matchedCredit: {
          id: partialCombo[0]._id,
          transactionDate: partialCombo[0].transactionDate,
          amount: money(
            partialCombo.reduce((sum, c) => sum + getRecordAmount(c), 0),
          ),
          sourceDocument: partialCombo[0].originalFileName || null,
          sourceReference: `${partialCombo.length} combined credits`,
        },
        sourceDocument: payout.originalFileName || null,
        sourceReference: payout.sourceReference || null,
      });
      continue;
    }

    const unmatchedNote = "No corresponding bank credit found";
    updates.push({
      id: payout._id,
      reconciliationStatus: "unmatched",
      reconciliationNote: unmatchedNote,
      matchedRecordIds: [],
    });

    items.push({
      id: payout._id,
      transactionDate: payout.transactionDate,
      platform: payout.platform || "Other",
      amount: money(payoutAmount),
      status: "unmatched",
      note: unmatchedNote,
      matchedCredit: null,
      sourceDocument: payout.originalFileName || null,
      sourceReference: payout.sourceReference || null,
    });
  }

  for (const credit of availableCredits) {
    if (!usedCreditIds.has(String(credit._id))) {
      updates.push({
        id: credit._id,
        reconciliationStatus: "unmatched",
        reconciliationNote: "No corresponding platform payout found",
        matchedRecordIds: [],
      });
    }
  }

  const matched = items.filter((item) => item.status === "matched").length;
  const unmatched = items.filter((item) => item.status === "unmatched").length;
  const possible = items.filter((item) => item.status === "possible_match").length;
  const needsReview = items.filter((item) => item.status === "needs_review").length;

  return {
    summary: {
      matched,
      unmatched,
      possible,
      needsReview,
      totalPayouts: payouts.length,
      items,
    },
    updates,
  };
}

export async function reconcile(userId) {
  const records = await FinancialRecord.find({ userId });
  const { summary, updates } = computeReconciliation(records);

  const recordMap = new Map(
    records.map((record) => [String(record._id), record]),
  );

  for (const update of updates) {
    const doc = recordMap.get(String(update.id));
    if (!doc) {
      continue;
    }

    doc.reconciliationStatus = update.reconciliationStatus;
    doc.reconciliationNote = update.reconciliationNote;
    doc.matchedRecordIds = update.matchedRecordIds;

    if (update.verificationStatus) {
      doc.verificationStatus = update.verificationStatus;
    } else if (doc.verificationStatus === "reconciled") {
      doc.verificationStatus = "extracted";
    }

    await doc.save();
  }

  return summary;
}
