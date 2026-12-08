import FinancialRecord from "../models/FinancialRecord.js";
import Document from "../models/Document.js";
import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import { calculateOverview } from "../services/financialAnalysisService.js";
import { reconcile } from "../services/reconciliationService.js";

export const overview = asyncHandler(async (req, res) => {
  const overviewData = await calculateOverview(req.user._id);

  return ok(res, { overview: overviewData });
});

export const records = asyncHandler(async (req, res) => {
  const financialRecords = await FinancialRecord.find({
    userId: req.user._id,
  }).sort({ transactionDate: -1 });

  return ok(res, { records: financialRecords });
});

export const monthly = asyncHandler(async (req, res) => {
  const overviewData = await calculateOverview(req.user._id);

  return ok(res, { monthly: overviewData.monthly });
});

export const platforms = asyncHandler(async (req, res) => {
  const overviewData = await calculateOverview(req.user._id);

  return ok(res, { platforms: overviewData.platforms });
});

export const reconciliation = asyncHandler(async (req, res) => {
  const reconciliationSummary = await reconcile(req.user._id);

  return ok(res, { reconciliation: reconciliationSummary });
});

export const completeness = asyncHandler(async (req, res) => {
  const [documentCount, overviewData] = await Promise.all([
    Document.countDocuments({ userId: req.user._id }),
    calculateOverview(req.user._id),
  ]);

  const completenessScore = Math.min(
    100,
    documentCount * 20 + overviewData.activeMonths * 10,
  );

  return ok(res, {
    completeness: completenessScore,
    documents: documentCount,
    activeMonths: overviewData.activeMonths,
  });
});
