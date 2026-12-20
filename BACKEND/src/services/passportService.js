
import crypto from "crypto";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import DocumentModel from "../models/Document.js";
import FinancialProfile from "../models/FinancialProfile.js";
import FinancialRecord from "../models/FinancialRecord.js";
import ApiError from "../utils/ApiError.js";
import { calculateOverview } from "./financialAnalysisService.js";
import { inr } from "../utils/financialHelpers.js";

const DEFAULT_PASSPORT_EXPIRY_DAYS = 30;

export const getPassportExpiryDays = () => {
  const configured = Number(process.env.PASSPORT_EXPIRY_DAYS);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_PASSPORT_EXPIRY_DAYS;
};

export const getVerificationBaseUrl = () => {
  const raw =
    process.env.PASSPORT_VERIFICATION_BASE_URL ||
    process.env.FRONTEND_URL ||
    "http://localhost:5173";
  return raw.replace(/\/+$/, "");
};

export const buildVerificationUrl = (token) =>
  `${getVerificationBaseUrl()}/verify-passport/${encodeURIComponent(token)}`;

export async function ensureUserPassportIdentity(userId) {
  const existing = await FinancialProfile.findOne({ userId })
    .select("passportVerification")
    .lean();

  if (existing?.passportVerification?.token) {
    return {
      token: existing.passportVerification.token,
      passportId:
        existing.passportVerification.passportId ||
        `PRM-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
    };
  }

  const candidateToken = crypto.randomBytes(24).toString("hex");
  const candidatePassportId = `PRM-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  try {
    const initialized = await FinancialProfile.findOneAndUpdate(
      {
        userId,
        $or: [
          { "passportVerification.token": { $exists: false } },
          { "passportVerification.token": null },
          { "passportVerification.token": "" },
        ],
      },
      {
        $set: {
          "passportVerification.token": candidateToken,
          "passportVerification.passportId": candidatePassportId,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
      .select("passportVerification")
      .lean();

    if (initialized?.passportVerification?.token) {
      return {
        token: initialized.passportVerification.token,
        passportId:
          initialized.passportVerification.passportId || candidatePassportId,
      };
    }
  } catch (error) {
    // Concurrent upsert/update on the same userId hits E11000; fall through and read winner.
    if (error?.code !== 11000) {
      throw error;
    }
  }

  const settled = await FinancialProfile.findOne({ userId })
    .select("passportVerification")
    .lean();

  if (!settled?.passportVerification?.token) {
    throw new ApiError(500, "Could not persist passport verification identity");
  }

  return {
    token: settled.passportVerification.token,
    passportId: settled.passportVerification.passportId || candidatePassportId,
  };
}

export async function issuePassportVerification(userId, now = new Date()) {
  const identity = await ensureUserPassportIdentity(userId);
  const issuedAt = new Date(now);
  const expiresAt = new Date(
    issuedAt.getTime() + getPassportExpiryDays() * 24 * 60 * 60 * 1000,
  );

  const updated = await FinancialProfile.findOneAndUpdate(
    { userId, "passportVerification.token": identity.token },
    {
      $set: {
        "passportVerification.passportId": identity.passportId,
        "passportVerification.issuedAt": issuedAt,
        "passportVerification.expiresAt": expiresAt,
      },
    },
    { new: true },
  )
    .select("passportVerification")
    .lean();

  if (!updated?.passportVerification?.token) {
    throw new ApiError(500, "Could not update passport verification dates");
  }

  return {
    passportId: identity.passportId,
    token: identity.token,
    issuedAt,
    expiresAt,
    verificationUrl: buildVerificationUrl(identity.token),
  };
}

export async function verifyPassportToken(rawToken, now = new Date()) {
  const token = typeof rawToken === "string" ? rawToken.trim() : "";

  if (!token || !/^[a-f0-9]{16,128}$/i.test(token)) {
    return { status: "INVALID" };
  }

  const profile = await FinancialProfile.findOne({
    "passportVerification.token": token,
  })
    .populate("userId", "fullName email")
    .lean();

  if (!profile?.passportVerification || !profile?.userId) {
    return { status: "INVALID" };
  }

  const { passportId, issuedAt, expiresAt } = profile.passportVerification;
  const isExpired =
    !expiresAt || new Date(expiresAt).getTime() <= new Date(now).getTime();

  return {
    status: isExpired ? "EXPIRED" : "VALID",
    passportId,
    issuedAt,
    expiresAt,
    user: {
      fullName: profile.userId.fullName,
      email: profile.userId.email,
    },
  };
}

const PASSPORT_DISCLAIMER =
  "This Financial Passport is an informational summary generated from records provided by the user. It is not a credit score, loan approval, income guarantee or independent verification of all reported information. Financial institutions must independently assess the information and make their own decisions.";

const COLORS = {
  bg: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#F6F9FC",
  border: "#DCE5EF",
  borderDarkBlue: "#002970",
  borderCyan: "#00BAF2",
  divider: "#E7EDF3",
  textPrimary: "#172B4D",
  textSecondary: "#52647A",
  textMuted: "#8492A6",
  warning: "#9A6700",
  warningBg: "#FFF8E7",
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

const safeText = (value, fallback = "—") => {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value).replace(/\s+/g, " ").trim();
};

// Prevent long user-provided values from expanding the page.
const shorten = (value, max = 42) => {
  const text = safeText(value);
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
};

const drawPageFrame = (pdf) => {
  const w = pdf.page.width;
  const h = pdf.page.height;
  const half = h / 2;

  // White page background.
  pdf.save();
  pdf.rect(0, 0, w, h).fill(COLORS.bg);

  // Upper half: dark blue double border.
  pdf.save();
  pdf.rect(0, 0, w, half).clip();

  pdf
    .lineWidth(2.4)
    .strokeColor(COLORS.borderDarkBlue)
    .roundedRect(17, 17, w - 34, h - 34, 13)
    .stroke();

  pdf
    .lineWidth(0.8)
    .strokeColor(COLORS.borderDarkBlue)
    .roundedRect(23, 23, w - 46, h - 46, 9)
    .stroke();

  pdf.restore();

  // Lower half: cyan double border.
  pdf.save();
  pdf.rect(0, half, w, half).clip();

  pdf
    .lineWidth(2.4)
    .strokeColor(COLORS.borderCyan)
    .roundedRect(17, 17, w - 34, h - 34, 13)
    .stroke();

  pdf
    .lineWidth(0.8)
    .strokeColor(COLORS.borderCyan)
    .roundedRect(23, 23, w - 46, h - 46, 9)
    .stroke();

  pdf.restore();
  pdf.restore();
};

const drawHeader = (pdf, x, y, width) => {
  pdf
    .font("Helvetica-Bold")
    .fontSize(21)
    .fillColor(COLORS.borderDarkBlue)
    .text("Pay", x, y, { continued: true })
    .fillColor(COLORS.borderCyan)
    .text("tm", { continued: true })
    .fillColor(COLORS.textPrimary)
    .text(" Pramaan");

  pdf
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor(COLORS.textPrimary)
    .text("FINANCIAL PASSPORT", x, y + 28);

  pdf
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor(COLORS.textSecondary)
    .text("Informational summary from user-provided records", x, y + 42);

  pdf
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor(COLORS.textSecondary)
    .text("GENERATED", x + width - 125, y + 5, {
      width: 125,
      align: "right",
    });

  pdf
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(COLORS.textPrimary)
    .text(new Date().toLocaleDateString("en-IN"), x + width - 125, y + 18, {
      width: 125,
      align: "right",
    });

  pdf
    .moveTo(x, y + 63)
    .lineTo(x + width, y + 63)
    .lineWidth(1.2)
    .strokeColor(COLORS.borderCyan)
    .stroke();
};

// Fixed-height card. Content is deliberately compact and clipped by shortening
// long values rather than allowing PDFKit to create additional pages.
const drawCard = (pdf, { x, y, width, height, title, rows }) => {
  const padding = 9;
  const titleY = y + 9;
  const titleHeight = 17;
  const innerWidth = width - padding * 2;
  const labelWidth = Math.floor(innerWidth * 0.44);
  const valueWidth = innerWidth - labelWidth - 4;
  const rowTop = y + 32;
  const availableRowsHeight = height - 38;
  const rowHeight = availableRowsHeight / Math.max(rows.length, 1);

  pdf
    .roundedRect(x, y, width, height, 7)
    .lineWidth(0.7)
    .fillAndStroke(COLORS.surface, COLORS.border);

  pdf
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(COLORS.borderDarkBlue)
    .text(title.toUpperCase(), x + padding, titleY, {
      width: innerWidth,
      lineBreak: false,
    });

  pdf
    .moveTo(x + padding, y + 27)
    .lineTo(x + width - padding, y + 27)
    .lineWidth(1)
    .strokeColor(COLORS.borderCyan)
    .stroke();

  rows.forEach((row, index) => {
    const currentY = rowTop + index * rowHeight;

    if (index % 2 === 0) {
      pdf
        .rect(x + 5, currentY, width - 10, rowHeight)
        .fill(COLORS.surfaceAlt);
    }

    const baseline = currentY + Math.max(2, (rowHeight - 8) / 2);

    pdf
      .font("Helvetica")
      .fontSize(7)
      .fillColor(COLORS.textSecondary)
      .text(shorten(row.label, 30), x + padding, baseline, {
        width: labelWidth,
        height: 9,
        lineBreak: false,
      });

    pdf
      .font(row.emphasis ? "Helvetica-Bold" : "Helvetica")
      .fontSize(7.2)
      .fillColor(row.emphasis ? COLORS.borderDarkBlue : COLORS.textPrimary)
      .text(shorten(row.value, 39), x + padding + labelWidth + 4, baseline, {
        width: valueWidth,
        height: 9,
        lineBreak: false,
        align: "right",
      });
  });
};

const drawDisclaimer = (pdf, x, y, width, incompleteNotice) => {
  const padding = 9;
  const boxHeight = 83;

  pdf
    .roundedRect(x, y, width, boxHeight, 7)
    .fillAndStroke(COLORS.surfaceAlt, COLORS.border);

  pdf
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(COLORS.borderDarkBlue)
    .text("9. IMPORTANT DISCLAIMERS", x + padding, y + 8);

  pdf
    .moveTo(x + padding, y + 24)
    .lineTo(x + width - padding, y + 24)
    .lineWidth(0.8)
    .strokeColor(COLORS.borderCyan)
    .stroke();

  let textY = y + 31;

  if (incompleteNotice) {
    pdf
      .font("Helvetica-Bold")
      .fontSize(6.5)
      .fillColor(COLORS.warning)
      .text(shorten(incompleteNotice, 175), x + padding, textY, {
        width: width - padding * 2,
        height: 11,
        lineBreak: false,
      });

    textY += 13;
  }

  pdf
    .font("Helvetica")
    .fontSize(7)
    .fillColor(COLORS.textSecondary)
    .text(PASSPORT_DISCLAIMER, x + padding, textY, {
      width: width - padding * 2,
      height: 42,
      lineGap: 1,
    });
};

export async function buildPassport(user, stream) {
  const [overview, documents, records] = await Promise.all([
    calculateOverview(user._id),
    DocumentModel.find({ userId: user._id })
      .sort({ uploadDate: -1 })
      .lean(),
    FinancialRecord.find({ userId: user._id }).lean(),
  ]);

  if (!overview.recordCount) {
    throw new ApiError(
      400,
      "Upload meaningful financial records before creating a passport",
    );
  }

  const reconciliation = summarizeReconciliationFromRecords(records);
  const verification = await issuePassportVerification(user._id);
  const qrBuffer = await QRCode.toBuffer(verification.verificationUrl, {
    type: "png",
    width: 180,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: COLORS.borderDarkBlue,
      light: COLORS.bg,
    },
  });

  // One A4 page only. No automatic pagination.
  const pdf = new PDFDocument({
    size: "A4",
    margin: 0,
    bufferPages: false,
    autoFirstPage: true,
    compress: true,
  });

  pdf.pipe(stream);

  drawPageFrame(pdf);

  const pageWidth = pdf.page.width;
  const pageHeight = pdf.page.height;

  const left = 35;
  const contentWidth = pageWidth - left * 2;
  const gap = 10;
  const columnWidth = (contentWidth - gap) / 2;

  const leftX = left;
  const rightX = left + columnWidth + gap;

  // Header.
  drawHeader(pdf, left, 39, contentWidth);

  // Prepare profile data.
  const platformList = (user.platforms || [user.primaryPlatform])
    .filter(Boolean)
    .join(", ");

  const historyPeriod = overview.dateRange
    ? `${overview.dateRange.start} to ${overview.dateRange.end}`
    : "Unavailable";

  // Keep monthly and platform breakdowns concise.
  const monthlyRows = (overview.monthly || [])
    .slice(0, 4)
    .map((entry) => ({
      label: entry.month,
      value: inr(entry.net),
    }));

  if ((overview.monthly || []).length > 4) {
    monthlyRows.push({
      label: "Additional months",
      value: `${overview.monthly.length - 4} more`,
    });
  }

  if (monthlyRows.length === 0) {
    monthlyRows.push({
      label: "Monthly data",
      value: "Unavailable",
    });
  }

  const platformRows = (overview.platforms || [])
    .slice(0, 4)
    .map((entry) => ({
      label: entry.platform,
      value: inr(entry.amount),
    }));

  if ((overview.platforms || []).length > 4) {
    platformRows.push({
      label: "Additional platforms",
      value: `${overview.platforms.length - 4} more`,
    });
  }

  if (platformRows.length === 0) {
    platformRows.push({
      label: "Platform data",
      value: "Unavailable",
    });
  }

  // Keep uploaded evidence concise.
  const evidenceRows = documents.slice(0, 4).map((doc, index) => ({
    label: doc.originalFileName || `Document ${index + 1}`,
    value: `${(doc.documentType || "other").replace(/_/g, " ")} · ${(doc.processingStatus || "uploaded").replace(/_/g, " ")}`,
  }));

  if (documents.length > 4) {
    evidenceRows.push({
      label: "Additional documents",
      value: `${documents.length - 4} more`,
    });
  }

  if (evidenceRows.length === 0) {
    evidenceRows.push({
      label: "Uploaded documents",
      value: "None found",
    });
  }

  // Fixed two-column layout.
  // Every section gets a predetermined space on the same A4 page.

  // Row 1: Sections 1 and 2.
  const row1Y = 119;
  const row1Height = 116;

  drawCard(pdf, {
    x: leftX,
    y: row1Y,
    width: columnWidth,
    height: row1Height,
    title: "1. Worker Profile",
    rows: [
      { label: "Full Name", value: user.fullName || "—" },
      { label: "Occupation", value: user.occupation || "Gig worker" },
      { label: "City", value: user.city || "—" },
      { label: "Platforms", value: platformList || "—" },
      { label: "History Period", value: historyPeriod },
    ],
  });

  drawCard(pdf, {
    x: rightX,
    y: row1Y,
    width: columnWidth,
    height: row1Height,
    title: "2. Financial Overview",
    rows: [
      { label: "Gross Earnings", value: inr(overview.totalGross), emphasis: true },
      { label: "Net Payouts", value: inr(overview.netPayouts), emphasis: true },
      { label: "Avg. Monthly", value: inr(overview.averageMonthly) },
      { label: "Recorded Expenses", value: inr(overview.recordedExpenses) },
    ],
  });

  // Row 2: Sections 3 and 4.
  const row2Y = 245;
  const row2Height = 106;

  drawCard(pdf, {
    x: leftX,
    y: row2Y,
    width: columnWidth,
    height: row2Height,
    title: "3. Earnings Summary",
    rows: [
      { label: "Active Months", value: String(overview.activeMonths ?? 0) },
      {
        label: "Included Records",
        value: String(overview.includedRecordCount ?? overview.recordCount),
      },
      {
        label: "Excluded Records",
        value: String(overview.excludedRecordCount ?? 0),
      },
      { label: "Duplicates Skipped", value: String(overview.duplicateCount ?? 0) },
    ],
  });

  drawCard(pdf, {
    x: rightX,
    y: row2Y,
    width: columnWidth,
    height: row2Height,
    title: "4. Monthly Breakdown",
    rows: monthlyRows,
  });

  // Row 3: Sections 5 and 6.
  const row3Y = 361;
  const row3Height = 106;

  drawCard(pdf, {
    x: leftX,
    y: row3Y,
    width: columnWidth,
    height: row3Height,
    title: "5. Platform Breakdown",
    rows: platformRows,
  });

  drawCard(pdf, {
    x: rightX,
    y: row3Y,
    width: columnWidth,
    height: row3Height,
    title: "6. Incentives & Deductions",
    rows: [
      { label: "Incentives", value: inr(overview.incentives) },
      { label: "Deductions", value: inr(overview.deductions) },
    ],
  });

  // Row 4: Sections 7 and 8.
  const row4Y = 477;
  const row4Height = 116;

  drawCard(pdf, {
    x: leftX,
    y: row4Y,
    width: columnWidth,
    height: row4Height,
    title: "7. Payout Reconciliation",
    rows: [
      { label: "Total Payouts", value: String(reconciliation.totalPayouts) },
      { label: "Matched", value: String(reconciliation.matched) },
      { label: "Possible Matches", value: String(reconciliation.possible) },
      { label: "Needs Review", value: String(reconciliation.needsReview) },
      { label: "Unmatched", value: String(reconciliation.unmatched) },
    ],
  });

  drawCard(pdf, {
    x: rightX,
    y: row4Y,
    width: columnWidth,
    height: row4Height,
    title: "8. Uploaded Evidence",
    rows: evidenceRows,
  });

  // Section 9: Disclaimer.
  const incompleteNotice = overview.hasIncompleteEvidence
    ? `Incomplete evidence: ${overview.excludedRecordCount} record(s) excluded. ${(overview.incompleteReasons || []).join("; ")}`
    : null;

  drawDisclaimer(pdf, left, 606, contentWidth, incompleteNotice);

  // QR verification block (bottom-right, inside inner border, above footer).
  const qrSize = 64;
  const qrX = left + contentWidth - qrSize;
  const qrY = 699;
  const qrLabelWidth = 150;
  const qrLabelX = left + contentWidth - qrLabelWidth;
  const qrLabelY = qrY + qrSize + 4;

  pdf.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

  pdf
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor(COLORS.borderDarkBlue)
    .text("Verify Passport", qrLabelX, qrLabelY, {
      width: qrLabelWidth,
      align: "right",
      lineBreak: false,
    });

  pdf
    .font("Helvetica")
    .fontSize(6.5)
    .fillColor(COLORS.textSecondary)
    .text(
      `Expires: ${new Date(verification.expiresAt).toLocaleDateString("en-IN")}`,
      qrLabelX,
      qrLabelY + 10,
      {
        width: qrLabelWidth,
        align: "right",
        lineBreak: false,
      },
    );

  // Footer.
  pdf
    .font("Helvetica")
    .fontSize(7)
    .fillColor(COLORS.textMuted)
    .text(
      "Paytm Pramaan · Informational Financial Passport",
      left,
      pageHeight - 39,
      {
        width: contentWidth / 2,
        lineBreak: false,
      },
    )
    .text("Page 1 of 1", left + contentWidth / 2, pageHeight - 39, {
      width: contentWidth / 2,
      align: "right",
      lineBreak: false,
    });

  pdf.end();

  return overview;
}
