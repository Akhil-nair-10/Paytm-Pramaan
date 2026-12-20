import DocumentModel from "../models/Document.js";
import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import { calculateOverview } from "../services/financialAnalysisService.js";
import { reconcile } from "../services/reconciliationService.js";
import {
  buildPassport,
  verifyPassportToken,
} from "../services/passportService.js";

export const preview = asyncHandler(async (req, res) => {
  const [overviewData, reconciliationData, documents] = await Promise.all([
    calculateOverview(req.user._id),
    reconcile(req.user._id),
    DocumentModel.find({ userId: req.user._id })
      .select("originalFileName documentType platform processingStatus uploadDate")
      .sort({ uploadDate: -1 })
      .lean(),
  ]);

  return ok(res, {
    overview: overviewData,
    reconciliation: reconciliationData,
    documents,
  });
});

export const download = asyncHandler(async (req, res) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="pramaan-financial-passport.pdf"',
  );

  await buildPassport(req.user, res);
});

export const verify = asyncHandler(async (req, res) => {
  const token = req.params.token || req.query.token || "";
  const result = await verifyPassportToken(token);
  return ok(res, result);
});

export const share = asyncHandler(async (req, res) => {
  const overview = await calculateOverview(req.user._id);

  if (!overview.recordCount) {
    throw new ApiError(400, "Upload meaningful financial records first");
  }

  return ok(
    res,
    {
      shared: true,
      included: [
        "financial overview",
        "monthly breakdown",
        "platform breakdown",
        "reconciliation summary",
        "evidence summary",
      ],
    },
    "Simulated lender sharing confirmed. No lender has received or approved this information.",
  );
});
