import PDFDocument from "pdfkit";
import DocumentModel from "../models/Document.js";
import FinancialRecord from "../models/FinancialRecord.js";
import ApiError from "../utils/ApiError.js";
import { calculateOverview } from "./financialAnalysisService.js";
import { inr } from "../utils/financialHelpers.js";

const PASSPORT_DISCLAIMER =
  "This Financial Passport is an informational summary generated from records provided by the user. It is not a credit score, loan approval, income guarantee or independent verification of all reported information. Financial institutions must independently assess the information and make their own decisions.";

const summarizeReconciliationFromRecords = (records) => {
  const payouts = records.filter(
    (record) => record.recordType === "platform_earning",
  );

  return {
    totalPayouts: payouts.length,
    matched: payouts.filter((r) => r.reconciliationStatus === "matched").length,
    unmatched: payouts.filter((r) => r.reconciliationStatus === "unmatched").length,
    possible: payouts.filter((r) => r.reconciliationStatus === "possible_match").length,
    needsReview: payouts.filter((r) => r.reconciliationStatus === "needs_review").length,
  };
};

export async function buildPassport(user, stream) {
  const [overview, documents, records] = await Promise.all([
    calculateOverview(user._id),
    DocumentModel.find({ userId: user._id }).sort({ uploadDate: -1 }).lean(),
    FinancialRecord.find({ userId: user._id }).lean(),
  ]);

  if (!overview.recordCount) {
    throw new ApiError(
      400,
      "Upload meaningful financial records before creating a passport",
    );
  }

  const reconciliation = summarizeReconciliationFromRecords(records);
  const pdf = new PDFDocument({ margin: 48 });

  pdf.pipe(stream);

  pdf
    .fontSize(22)
    .fillColor("#002970")
    .text("Paytm Pramaan — Financial Passport");

  pdf
    .moveDown(0.3)
    .fontSize(10)
    .fillColor("#64748B")
    .text(
      `Generated ${new Date().toLocaleDateString("en-IN")} · Informational summary from user-provided records`,
    );

  const platformList = (user.platforms || [user.primaryPlatform])
    .filter(Boolean)
    .join(", ");

  pdf.moveDown().fillColor("#172B4D").fontSize(14).text("Worker profile");
  pdf
    .fontSize(10.5)
    .text(
      `${user.fullName} · ${user.occupation || "Gig worker"} · ${user.city || "India"} · ${platformList}`,
    );

  if (overview.dateRange) {
    pdf
      .fontSize(10)
      .fillColor("#64748B")
      .text(
        `Available financial history period: ${overview.dateRange.start} to ${overview.dateRange.end} (${overview.activeMonths} active month(s))`,
      );
  }

  pdf.moveDown().fillColor("#172B4D").fontSize(14).text("Financial overview");

  const overviewRows = [
    ["Total gross earnings", overview.totalGross],
    ["Incentives (included in payouts)", overview.incentives],
    ["Deductions", overview.deductions],
    ["Total net payouts", overview.netPayouts],
    ["Average monthly earnings", overview.averageMonthly],
    ["Recorded expenses", overview.recordedExpenses],
  ];

  for (const [label, amount] of overviewRows) {
    pdf.fontSize(10.5).text(`${label}: ${inr(amount)}`);
  }

  if (overview.hasIncompleteEvidence) {
    pdf
      .moveDown(0.5)
      .fontSize(9.5)
      .fillColor("#D97706")
      .text(
        `Incomplete evidence notice: ${overview.excludedRecordCount} record(s) were excluded from totals (${overview.incompleteReasons.join("; ")}).`,
      );
    pdf.fillColor("#172B4D");
  }

  if (overview.monthly.length > 0) {
    pdf.moveDown().fontSize(14).text("Monthly breakdown");
    for (const entry of overview.monthly) {
      pdf.fontSize(10).text(`${entry.month}    ${inr(entry.net)}`);
    }
  }

  if (overview.platforms.length > 0) {
    pdf.moveDown().fontSize(14).text("Platform breakdown");
    for (const entry of overview.platforms) {
      pdf.fontSize(10).text(`${entry.platform}    ${inr(entry.amount)}`);
    }
  }

  pdf.moveDown().fontSize(14).text("Payout reconciliation summary");
  pdf
    .fontSize(10)
    .text(
      `Total payouts: ${reconciliation.totalPayouts} · Matched with bank credits: ${reconciliation.matched} · Possible matches: ${reconciliation.possible} · Needs review: ${reconciliation.needsReview} · Unmatched: ${reconciliation.unmatched}`,
    );

  pdf.moveDown().fontSize(14).text("Evidence summary (user-uploaded documents)");
  for (const document of documents) {
    pdf
      .fontSize(9.5)
      .text(
        `${document.originalFileName} · ${document.documentType.replace("_", " ")} · Status: ${document.processingStatus.replace("_", " ")}`,
      );
  }

  pdf
    .moveDown()
    .fontSize(9)
    .fillColor("#64748B")
    .text(PASSPORT_DISCLAIMER);

  pdf.end();

  return overview;
}
