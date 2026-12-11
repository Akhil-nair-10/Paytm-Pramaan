import PDFDocument from "pdfkit";
import DocumentModel from "../models/Document.js";
import FinancialRecord from "../models/FinancialRecord.js";
import ApiError from "../utils/ApiError.js";
import { calculateOverview } from "./financialAnalysisService.js";
import { inr } from "../utils/financialHelpers.js";

const PASSPORT_DISCLAIMER =
  "This Financial Passport is an informational summary generated from records provided by the user. It is not a credit score, loan approval, income guarantee or independent verification of all reported information. Financial institutions must independently assess the information and make their own decisions.";

const COLORS = {
  bg: "#080E1A",
  surface: "#0F172A",
  surfaceAlt: "#131F36",
  borderDarkBlue: "#002970",
  borderCyan: "#00BAF2",
  divider: "#1E293B",
  textPrimary: "#F8FAFC",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
  warning: "#F59E0B",
  warningBg: "#1F1A12",
  success: "#22C55E",
};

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

const drawPageFrame = (pdf) => {
  const pageWidth = pdf.page.width;
  const pageHeight = pdf.page.height;
  const halfHeight = pageHeight / 2;

  // Dark document surface
  pdf.rect(0, 0, pageWidth, pageHeight).fill(COLORS.bg);

  // Top 50% of double rounded border in dark blue (#002970)
  pdf.save();
  pdf.rect(0, 0, pageWidth, halfHeight).clip();
  pdf
    .lineWidth(2.5)
    .strokeColor(COLORS.borderDarkBlue)
    .roundedRect(18, 18, pageWidth - 36, pageHeight - 36, 14)
    .stroke();
  pdf
    .lineWidth(1)
    .strokeColor(COLORS.borderDarkBlue)
    .roundedRect(24, 24, pageWidth - 48, pageHeight - 48, 10)
    .stroke();
  pdf.restore();

  // Bottom 50% of double rounded border in cyan (#00BAF2)
  pdf.save();
  pdf.rect(0, halfHeight, pageWidth, halfHeight).clip();
  pdf
    .lineWidth(2.5)
    .strokeColor(COLORS.borderCyan)
    .roundedRect(18, 18, pageWidth - 36, pageHeight - 36, 14)
    .stroke();
  pdf
    .lineWidth(1)
    .strokeColor(COLORS.borderCyan)
    .roundedRect(24, 24, pageWidth - 48, pageHeight - 48, 10)
    .stroke();
  pdf.restore();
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
  const pdf = new PDFDocument({
    size: "A4",
    margin: 42,
    bufferPages: true,
  });

  pdf.pipe(stream);

  const pageWidth = pdf.page.width;
  const pageHeight = pdf.page.height;
  const contentLeft = 42;
  const contentWidth = pageWidth - 84;
  const contentBottom = pageHeight - 48;

  drawPageFrame(pdf);
  let cursorY = 40;

  const ensureSpace = (neededHeight) => {
    if (cursorY + neededHeight > contentBottom) {
      pdf.addPage();
      drawPageFrame(pdf);
      cursorY = 40;
    }
  };

  const drawSectionHeading = (title) => {
    ensureSpace(34);
    pdf
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor(COLORS.borderCyan)
      .text(title.toUpperCase(), contentLeft, cursorY, {
        width: contentWidth,
      });
    cursorY += 16;
    pdf
      .moveTo(contentLeft, cursorY)
      .lineTo(contentLeft + contentWidth, cursorY)
      .lineWidth(0.75)
      .strokeColor(COLORS.divider)
      .stroke();
    cursorY += 8;
  };

  const drawTable = (headers, rows, colWidths) => {
    const rowPaddingY = 6;
    const headerHeight = 22;

    ensureSpace(headerHeight + 24);

    // Table header
    pdf
      .rect(contentLeft, cursorY, contentWidth, headerHeight)
      .fill(COLORS.surfaceAlt);

    let colX = contentLeft + 8;
    headers.forEach((header, idx) => {
      const align = idx === headers.length - 1 && headers.length <= 2 ? "right" : "left";
      pdf
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(COLORS.textSecondary)
        .text(header, colX, cursorY + 6, {
          width: colWidths[idx] - 12,
          align,
        });
      colX += colWidths[idx];
    });

    cursorY += headerHeight;

    rows.forEach((row, rowIndex) => {
      const cellHeights = row.map((cell, idx) =>
        pdf.heightOfString(String(cell ?? "—"), {
          width: colWidths[idx] - 12,
          font: "Helvetica",
          size: 9,
        }),
      );
      const rowHeight = Math.max(20, Math.max(...cellHeights) + rowPaddingY * 2);

      ensureSpace(rowHeight);

      if (rowIndex % 2 === 0) {
        pdf
          .rect(contentLeft, cursorY, contentWidth, rowHeight)
          .fill(COLORS.surface);
      }

      let x = contentLeft + 8;
      row.forEach((cell, idx) => {
        const align = idx === headers.length - 1 && headers.length <= 2 ? "right" : "left";
        pdf
          .font("Helvetica")
          .fontSize(9)
          .fillColor(COLORS.textPrimary)
          .text(String(cell ?? "—"), x, cursorY + rowPaddingY, {
            width: colWidths[idx] - 12,
            align,
          });
        x += colWidths[idx];
      });

      cursorY += rowHeight;
    });

    cursorY += 12;
  };

  // Header
  pdf
    .font("Helvetica-Bold")
    .fontSize(20)
    .fillColor(COLORS.textPrimary)
    .text("Pay", contentLeft, cursorY, { continued: true })
    .fillColor(COLORS.borderCyan)
    .text("tm", { continued: true })
    .fillColor(COLORS.textPrimary)
    .text(" Pramaan");

  pdf
    .font("Helvetica")
    .fontSize(11)
    .fillColor(COLORS.borderCyan)
    .text("Financial Passport", contentLeft, cursorY + 24);

  pdf
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(COLORS.textSecondary)
    .text(
      `Generated: ${new Date().toLocaleDateString("en-IN")}`,
      contentLeft,
      cursorY + 6,
      { width: contentWidth, align: "right" },
    )
    .text(
      "Informational summary from user-provided records",
      contentLeft,
      cursorY + 19,
      { width: contentWidth, align: "right" },
    );

  cursorY += 46;
  pdf
    .moveTo(contentLeft, cursorY)
    .lineTo(contentLeft + contentWidth, cursorY)
    .lineWidth(1)
    .strokeColor(COLORS.borderCyan)
    .stroke();
  cursorY += 16;

  // 1. Worker Profile
  drawSectionHeading("1. Worker Profile");
  const platformList = (user.platforms || [user.primaryPlatform])
    .filter(Boolean)
    .join(", ");
  const historyPeriod = overview.dateRange
    ? `${overview.dateRange.start} to ${overview.dateRange.end}`
    : "Unavailable";

  drawTable(
    ["Field", "Details"],
    [
      ["Full Name", user.fullName || "—"],
      ["Occupation", user.occupation || "Gig worker"],
      ["City", user.city || "—"],
      ["Platforms", platformList || "—"],
      ["Available History Period", historyPeriod],
    ],
    [180, contentWidth - 180],
  );

  // 2. Financial Overview
  drawSectionHeading("2. Financial Overview");
  drawTable(
    ["Metric", "Amount (INR)"],
    [
      ["Total Gross Earnings", inr(overview.totalGross)],
      ["Total Net Payouts", inr(overview.netPayouts)],
      ["Average Monthly Earnings", inr(overview.averageMonthly)],
      ["Recorded Expenses", inr(overview.recordedExpenses)],
    ],
    [320, contentWidth - 320],
  );

  // 3. Earnings Summary
  drawSectionHeading("3. Earnings Summary");
  drawTable(
    ["Summary Item", "Value"],
    [
      ["Active Earning Months", String(overview.activeMonths ?? 0)],
      ["Included Financial Records", String(overview.includedRecordCount ?? overview.recordCount)],
      ["Excluded Incomplete Records", String(overview.excludedRecordCount ?? 0)],
      ["Duplicate Records Skipped", String(overview.duplicateCount ?? 0)],
    ],
    [320, contentWidth - 320],
  );

  // 4. Monthly Breakdown
  if (overview.monthly.length > 0) {
    drawSectionHeading("4. Monthly Breakdown");
    drawTable(
      ["Month", "Net Earnings (INR)"],
      overview.monthly.map((entry) => [entry.month, inr(entry.net)]),
      [320, contentWidth - 320],
    );
  }

  // 5. Platform Breakdown
  if (overview.platforms.length > 0) {
    drawSectionHeading("5. Platform Breakdown");
    drawTable(
      ["Platform", "Recorded Amount (INR)"],
      overview.platforms.map((entry) => [entry.platform, inr(entry.amount)]),
      [320, contentWidth - 320],
    );
  }

  // 6. Incentives and Deductions
  drawSectionHeading("6. Incentives and Deductions");
  drawTable(
    ["Component", "Amount (INR)"],
    [
      ["Incentives (Included in Payouts)", inr(overview.incentives)],
      ["Deductions", inr(overview.deductions)],
    ],
    [320, contentWidth - 320],
  );

  // 7. Payout Reconciliation
  drawSectionHeading("7. Payout Reconciliation");
  drawTable(
    ["Reconciliation Status", "Count"],
    [
      ["Total Platform Payouts", String(reconciliation.totalPayouts)],
      ["Matched with Bank Credits", String(reconciliation.matched)],
      ["Possible Matches", String(reconciliation.possible)],
      ["Needs Review", String(reconciliation.needsReview)],
      ["Unmatched", String(reconciliation.unmatched)],
    ],
    [320, contentWidth - 320],
  );

  // 8. Uploaded Evidence Summary
  drawSectionHeading("8. Uploaded Evidence Summary");
  if (documents.length > 0) {
    drawTable(
      ["Document", "Type", "Extraction Status"],
      documents.map((doc) => [
        doc.originalFileName || "Unnamed document",
        (doc.documentType || "other").replace(/_/g, " "),
        (doc.processingStatus || "uploaded").replace(/_/g, " "),
      ]),
      [250, 140, contentWidth - 390],
    );
  } else {
    pdf
      .font("Helvetica")
      .fontSize(9)
      .fillColor(COLORS.textSecondary)
      .text("No uploaded documents found.", contentLeft, cursorY);
    cursorY += 18;
  }

  // 9. Important Disclaimers
  drawSectionHeading("9. Important Disclaimers");
  if (overview.hasIncompleteEvidence) {
    const warningText = `Incomplete evidence notice: ${overview.excludedRecordCount} record(s) were excluded from totals (${overview.incompleteReasons.join("; ")}).`;
    const warningHeight = pdf.heightOfString(warningText, {
      width: contentWidth - 20,
      font: "Helvetica",
      size: 8.5,
    });
    ensureSpace(warningHeight + 16);
    pdf
      .rect(contentLeft, cursorY, contentWidth, warningHeight + 12)
      .fill(COLORS.warningBg);
    pdf
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(COLORS.warning)
      .text(warningText, contentLeft + 10, cursorY + 6, {
        width: contentWidth - 20,
      });
    cursorY += warningHeight + 18;
  }

  const disclaimerHeight = pdf.heightOfString(PASSPORT_DISCLAIMER, {
    width: contentWidth - 20,
    font: "Helvetica",
    size: 8.5,
  });
  ensureSpace(disclaimerHeight + 16);
  pdf
    .rect(contentLeft, cursorY, contentWidth, disclaimerHeight + 12)
    .fill(COLORS.surface);
  pdf
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(COLORS.textSecondary)
    .text(PASSPORT_DISCLAIMER, contentLeft + 10, cursorY + 6, {
      width: contentWidth - 20,
    });

  // Page numbering footer on all pages
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    pdf.switchToPage(i);
    pdf
      .font("Helvetica")
      .fontSize(8)
      .fillColor(COLORS.textMuted)
      .text(
        "Paytm Pramaan · Informational Financial Passport",
        contentLeft,
        pageHeight - 38,
        { width: contentWidth / 2, align: "left" },
      )
      .text(
        `Page ${i + 1} of ${range.count}`,
        contentLeft + contentWidth / 2,
        pageHeight - 38,
        { width: contentWidth / 2, align: "right" },
      );
  }

  pdf.end();

  return overview;
}
