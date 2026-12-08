import PDFDocument from "pdfkit";
import DocumentModel from "../models/Document.js";
import ApiError from "../utils/ApiError.js";
import { calculateOverview } from "./financialAnalysisService.js";
import { inr } from "../utils/financialHelpers.js";

const PASSPORT_DISCLAIMER =
  "This Financial Passport is an informational summary generated from records provided by the user. It is not a credit score, loan approval, income guarantee or independent verification of all reported information. Financial institutions must independently assess the information and make their own decisions.";

export async function buildPassport(user, stream) {
  const overview = await calculateOverview(user._id);

  if (!overview.recordCount) {
    throw new ApiError(
      400,
      "Upload meaningful financial records before creating a passport",
    );
  }

  const documents = await DocumentModel.find({ userId: user._id }).lean();
  const pdf = new PDFDocument({ margin: 48 });

  pdf.pipe(stream);

  pdf
    .fontSize(23)
    .fillColor("#002970")
    .text("Paytm Pramaan — Financial Passport");

  pdf
    .moveDown(0.4)
    .fontSize(10)
    .fillColor("#64748B")
    .text(`Generated ${new Date().toLocaleDateString("en-IN")}`);

  const platformList = (user.platforms || [user.primaryPlatform])
    .filter(Boolean)
    .join(", ");

  pdf.moveDown().fillColor("#172B4D").fontSize(15).text("Worker profile");
  pdf
    .fontSize(11)
    .text(
      `${user.fullName} · ${user.occupation || "Gig worker"} · ${platformList}`,
    );

  pdf.moveDown().fontSize(15).text("Financial overview");

  const overviewRows = [
    ["Total gross earnings", overview.totalGross],
    ["Total net payouts", overview.netPayouts],
    ["Average monthly earnings", overview.averageMonthly],
    ["Recorded expenses", overview.recordedExpenses],
  ];

  for (const [label, amount] of overviewRows) {
    pdf.fontSize(11).text(`${label}: ${inr(amount)}`);
  }

  pdf.moveDown().fontSize(15).text("Monthly breakdown");
  for (const entry of overview.monthly) {
    pdf.fontSize(10).text(`${entry.month}    ${inr(entry.net)}`);
  }

  pdf.moveDown().fontSize(15).text("Platform breakdown");
  for (const entry of overview.platforms) {
    pdf.fontSize(10).text(`${entry.platform}    ${inr(entry.amount)}`);
  }

  pdf.moveDown().fontSize(15).text("Evidence summary");
  for (const document of documents) {
    pdf
      .fontSize(9)
      .text(`${document.originalFileName} — ${document.processingStatus}`);
  }

  pdf
    .moveDown()
    .fontSize(9)
    .fillColor("#64748B")
    .text(PASSPORT_DISCLAIMER);

  pdf.end();

  return overview;
}
