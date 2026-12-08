import FinancialRecord from "../models/FinancialRecord.js";
import FinancialProfile from "../models/FinancialProfile.js";
import { monthKey, money } from "../utils/financialHelpers.js";

const EARNING_RECORD_TYPES = ["platform_earning", "incentive", "adjustment"];

const sumByField = (records, getAmount) => {
  const total = records.reduce((sum, record) => sum + (getAmount(record) || 0), 0);
  return money(total);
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

export async function calculateOverview(userId) {
  const records = await FinancialRecord.find({ userId }).lean();
  const earnings = records.filter((record) =>
    EARNING_RECORD_TYPES.includes(record.recordType),
  );
  const expenses = records.filter((record) => record.recordType === "expense");

  const totalGross = sumByField(earnings, (record) => record.grossAmount);
  const incentives = sumByField(earnings, (record) => record.incentiveAmount);
  const deductions = sumByField(earnings, (record) => record.deductionAmount);
  const netPayouts = sumByField(earnings, (record) => record.netAmount);
  const recordedExpenses = sumByField(
    expenses,
    (record) => record.netAmount || record.grossAmount,
  );

  const monthlyTotals = {};
  const platformTotals = {};

  for (const record of earnings) {
    if (!record.transactionDate) {
      continue;
    }

    const month = monthKey(record.transactionDate);
    const platform = record.platform || "Other";
    const amount = record.netAmount || record.grossAmount || 0;

    monthlyTotals[month] = (monthlyTotals[month] || 0) + amount;
    platformTotals[platform] = (platformTotals[platform] || 0) + amount;
  }

  const monthlyData = Object.entries(monthlyTotals)
    .sort()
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

  const profile = {
    totalGross,
    incentives,
    deductions,
    netPayouts,
    recordedExpenses,
    averageMonthly,
    variability,
    monthly: monthlyData,
    platforms: platformData,
    recordCount: records.length,
    activeMonths: monthlyValues.length,
  };

  await FinancialProfile.findOneAndUpdate(
    { userId },
    { summary: profile, lastCalculated: new Date() },
    { upsert: true },
  );

  return profile;
}
