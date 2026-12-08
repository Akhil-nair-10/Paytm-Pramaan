import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import { calculateOverview } from "../services/financialAnalysisService.js";
import { buildPassport } from "../services/passportService.js";

export const preview = asyncHandler(async (req, res) => {
  const overviewData = await calculateOverview(req.user._id);

  return ok(res, { overview: overviewData });
});

export const download = asyncHandler(async (req, res) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="pramaan-financial-passport.pdf"',
  );

  await buildPassport(req.user, res);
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
        "evidence summary",
      ],
    },
    "Simulated lender sharing confirmed. No lender has received or approved this information.",
  );
});
