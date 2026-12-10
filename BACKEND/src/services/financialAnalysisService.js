import FinancialRecord from "../models/FinancialRecord.js";
import FinancialProfile from "../models/FinancialProfile.js";
import {
  dayKey,
  isFiniteNumber,
  isValidDate,
  monthKey,
  money,
} from "../utils/financialHelpers.js";

/**
 * Canonical accounting rules for Paytm Pramaan:
 * 1. `platform_earning` is the primary earning event. Its `netAmount` is assumed
 *    to already reflect any embedded `incentiveAmount` and `deductionAmount`.
 *    Embedded incentives/deductions are tracked for transparency without
 *    adding them a second time to `netPayouts`.
 * 2. Standalone `incentive` / `deduction` records are only applied to totals
 *    when not already represented as a component of a `platform_earning` on
 *    the same document, platform, and date.
 * 3. `bank_credit` is settlement evidence only and never inflates earnings.
 * 4. `expense` is tracked strictly in `recordedExpenses`, separate from earnings.
 * 5. Incomplete (`needs_review`, invalid date, missing amount, non-INR) or
 *    duplicate records are excluded from totals and flagged via
 *    `hasIncompleteEvidence` and `excludedRecordCount`.
 */

const SUPPORTED_CURRENCIES = new Set(["INR"]);

const resolvePrimaryAmount = (record) => {
  if (isFiniteNumber(record.netAmount)) {
    return record.netAmount;
  }

  if (isFiniteNumber(record.grossAmount)) {
    return record.grossAmount;
  }

  return null;
};

const hasAnyFiniteAmount = (record) => {
  return (
    isFiniteNumber(record.netAmount) ||
    isFiniteNumber(record.grossAmount) ||
    isFiniteNumber(record.incentiveAmount) ||
    isFiniteNumber(record.deductionAmount)
  );
};

const validateRecordForAccounting = (record) => {
  if (record.verificationStatus === "needs_review") {
    return "One or more records require manual review before inclusion";
  }

  if (record.currency && !SUPPORTED_CURRENCIES.has(record.currency.toUpperCase())) {
    return `Unsupported currency (${record.currency}) excluded from INR totals`;
  }

  if (!isValidDate(record.transactionDate)) {
    return "One or more records have missing or invalid dates";
  }

  if (!hasAnyFiniteAmount(record)) {
    return "One or more records have missing amounts";
  }

  if (record.recordType !== "adjustment") {
    const primary = resolvePrimaryAmount(record);
    if (primary !== null && primary < 0) {
      return "One or more records have negative amounts outside adjustments";
    }
  }

  return null;
};

const buildDuplicateFingerprint = (record) => {
  const day = dayKey(record.transactionDate);
  const platform = (record.platform || "Other").trim().toLowerCase();
  const amount = resolvePrimaryAmount(record);
  const description = (record.description || "").trim().toLowerCase();

  return [
    record.recordType,
    platform,
    day,
    amount ?? "null",
    description,
  ].join("|");
};

const buildComponentKey = (record) => {
  const docId = record.documentId ? String(record.documentId) : "none";
  const platform = (record.platform || "Other").trim().toLowerCase();
  const day = dayKey(record.transactionDate);

  return `${docId}|${platform}|${day}`;
};

const calculateStandardDeviation = (values, mean) => {
  if (values.length <= 1) {
    return null;
  }

  const squaredVarianceSum = values.reduce(
    (sum, value) => sum + (value - mean) ** 2,
    0,
  );

  return money(Math.sqrt(squaredVarianceSum / values.length));
};

export function computeOverviewFromRecords(records) {
  const seenFingerprints = new Set();
  const incompleteReasons = new Set();
  const includedRecords = [];

  let excludedRecordCount = 0;
  let duplicateCount = 0;

  for (const record of records) {
    const exclusionReason = validateRecordForAccounting(record);

    if (exclusionReason) {
      excludedRecordCount += 1;
      incompleteReasons.add(exclusionReason);
      continue;
    }

    const fingerprint = buildDuplicateFingerprint(record);

    if (seenFingerprints.has(fingerprint)) {
      duplicateCount += 1;
      continue;
    }

    seenFingerprints.add(fingerprint);
    includedRecords.push(record);
  }

  const earningComponentKeysWithIncentive = new Set();
  const earningComponentKeysWithDeduction = new Set();

  for (const record of includedRecords) {
    if (record.recordType !== "platform_earning") {
      continue;
    }

    const key = buildComponentKey(record);

    if (isFiniteNumber(record.incentiveAmount) && record.incentiveAmount > 0) {
      earningComponentKeysWithIncentive.add(key);
    }

    if (isFiniteNumber(record.deductionAmount) && record.deductionAmount > 0) {
      earningComponentKeysWithDeduction.add(key);
    }
  }

  let totalGross = 0;
  let incentives = 0;
  let deductions = 0;
  let netPayouts = 0;
  let recordedExpenses = 0;

  const monthlyTotals = {};
  const platformTotals = {};
  const eventTimestamps = [];

  const addMonthlyAndPlatform = (record, amount) => {
    const month = monthKey(record.transactionDate);
    const platform = record.platform || "Other";

    if (month) {
      monthlyTotals[month] = (monthlyTotals[month] || 0) + amount;
    }

    platformTotals[platform] = (platformTotals[platform] || 0) + amount;
  };

  for (const record of includedRecords) {
    eventTimestamps.push(new Date(record.transactionDate).getTime());

    if (record.recordType === "bank_credit") {
      // Bank credits are settlement evidence only; never count as additional earnings.
      continue;
    }

    if (record.recordType === "expense") {
      const expenseAmount = resolvePrimaryAmount(record);
      if (expenseAmount !== null) {
        recordedExpenses += expenseAmount;
      }
      continue;
    }

    if (record.recordType === "platform_earning") {
      const embeddedIncentive = isFiniteNumber(record.incentiveAmount)
        ? record.incentiveAmount
        : 0;
      const embeddedDeduction = isFiniteNumber(record.deductionAmount)
        ? record.deductionAmount
        : 0;

      const hasGross = isFiniteNumber(record.grossAmount);
      const hasNet = isFiniteNumber(record.netAmount);

      if (!hasGross && !hasNet) {
        excludedRecordCount += 1;
        incompleteReasons.add("One or more platform earnings have missing amounts");
        continue;
      }

      const grossValue = hasGross
        ? record.grossAmount
        : record.netAmount + embeddedDeduction - embeddedIncentive;
      const netValue = hasNet
        ? record.netAmount
        : record.grossAmount + embeddedIncentive - embeddedDeduction;

      totalGross += grossValue;
      incentives += embeddedIncentive;
      deductions += embeddedDeduction;
      netPayouts += netValue;

      addMonthlyAndPlatform(record, netValue);
      continue;
    }

    if (record.recordType === "incentive") {
      const key = buildComponentKey(record);

      // Avoid double-counting if the incentive is already embedded in a platform_earning.
      if (earningComponentKeysWithIncentive.has(key)) {
        continue;
      }

      const incentiveValue = isFiniteNumber(record.incentiveAmount)
        ? record.incentiveAmount
        : resolvePrimaryAmount(record);

      if (incentiveValue === null) {
        excludedRecordCount += 1;
        incompleteReasons.add("One or more incentive records have missing amounts");
        continue;
      }

      incentives += incentiveValue;
      totalGross += incentiveValue;
      netPayouts += incentiveValue;
      addMonthlyAndPlatform(record, incentiveValue);
      continue;
    }

    if (record.recordType === "deduction") {
      const key = buildComponentKey(record);

      // Avoid double-counting if the deduction is already embedded in a platform_earning.
      if (earningComponentKeysWithDeduction.has(key)) {
        continue;
      }

      const deductionValue = isFiniteNumber(record.deductionAmount)
        ? record.deductionAmount
        : resolvePrimaryAmount(record);

      if (deductionValue === null) {
        excludedRecordCount += 1;
        incompleteReasons.add("One or more deduction records have missing amounts");
        continue;
      }

      const normalizedDeduction = Math.abs(deductionValue);
      deductions += normalizedDeduction;
      netPayouts -= normalizedDeduction;
      addMonthlyAndPlatform(record, -normalizedDeduction);
      continue;
    }

    if (record.recordType === "adjustment") {
      const adjustmentValue = resolvePrimaryAmount(record);

      if (adjustmentValue === null) {
        excludedRecordCount += 1;
        incompleteReasons.add("One or more adjustment records have missing amounts");
        continue;
      }

      if (adjustmentValue > 0) {
        totalGross += adjustmentValue;
      }

      netPayouts += adjustmentValue;
      addMonthlyAndPlatform(record, adjustmentValue);
    }
  }

  const monthlyData = Object.entries(monthlyTotals)
    .sort(([monthA], [monthB]) => monthA.localeCompare(monthB))
    .map(([month, net]) => ({
      month,
      net: money(net),
    }));

  const monthlyValues = monthlyData.map((entry) => entry.net);
  const averageMonthly = monthlyValues.length
    ? money(
        monthlyValues.reduce((sum, value) => sum + value, 0) /
          monthlyValues.length,
      )
    : 0;
  const variability = calculateStandardDeviation(monthlyValues, averageMonthly);

  const platformData = Object.entries(platformTotals).map(
    ([platform, amount]) => ({
      platform,
      amount: money(amount),
    }),
  );

  const dateRange = eventTimestamps.length
    ? {
        start: new Date(Math.min(...eventTimestamps)).toISOString().slice(0, 10),
        end: new Date(Math.max(...eventTimestamps)).toISOString().slice(0, 10),
      }
    : null;

  return {
    totalGross: money(totalGross),
    incentives: money(incentives),
    deductions: money(deductions),
    netPayouts: money(netPayouts),
    recordedExpenses: money(recordedExpenses),
    averageMonthly,
    variability,
    monthly: monthlyData,
    platforms: platformData,
    recordCount: records.length,
    includedRecordCount: includedRecords.length,
    excludedRecordCount,
    duplicateCount,
    hasIncompleteEvidence: excludedRecordCount > 0,
    incompleteReasons: Array.from(incompleteReasons),
    dateRange,
    activeMonths: monthlyValues.length,
  };
}

export async function calculateOverview(userId) {
  const records = await FinancialRecord.find({ userId }).lean();
  const profile = computeOverviewFromRecords(records);

  await FinancialProfile.findOneAndUpdate(
    { userId },
    { summary: profile, lastCalculated: new Date() },
    { upsert: true },
  );

  return profile;
}
