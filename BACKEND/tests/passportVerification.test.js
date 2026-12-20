import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { PassThrough } from "node:stream";
import app from "../src/app.js";
import FinancialProfile from "../src/models/FinancialProfile.js";
import DocumentModel from "../src/models/Document.js";
import FinancialRecord from "../src/models/FinancialRecord.js";
import {
  buildPassport,
  buildVerificationUrl,
  getPassportExpiryDays,
  issuePassportVerification,
  verifyPassportToken,
} from "../src/services/passportService.js";

const startTestServer = async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
};

test("buildVerificationUrl uses configured frontend URL without trailing slash", () => {
  const prevBase = process.env.PASSPORT_VERIFICATION_BASE_URL;
  const prevFrontend = process.env.FRONTEND_URL;

  try {
    delete process.env.PASSPORT_VERIFICATION_BASE_URL;
    process.env.FRONTEND_URL = "https://pramaan.example.com///";
    assert.equal(
      buildVerificationUrl("abc123"),
      "https://pramaan.example.com/verify-passport/abc123",
    );

    process.env.PASSPORT_VERIFICATION_BASE_URL = "https://verify.example.com/";
    assert.equal(
      buildVerificationUrl("abc123"),
      "https://verify.example.com/verify-passport/abc123",
    );
  } finally {
    if (prevBase === undefined) delete process.env.PASSPORT_VERIFICATION_BASE_URL;
    else process.env.PASSPORT_VERIFICATION_BASE_URL = prevBase;

    if (prevFrontend === undefined) delete process.env.FRONTEND_URL;
    else process.env.FRONTEND_URL = prevFrontend;
  }
});

test("issuePassportVerification stores token, passportId, and configurable expiry", async () => {
  const originalFindOneAndUpdate = FinancialProfile.findOneAndUpdate;
  let capturedUpdate = null;
  const prevExpiry = process.env.PASSPORT_EXPIRY_DAYS;

  FinancialProfile.findOneAndUpdate = async (_query, update) => {
    capturedUpdate = update;
    return {};
  };

  try {
    process.env.PASSPORT_EXPIRY_DAYS = "45";
    assert.equal(getPassportExpiryDays(), 45);

    const now = new Date("2026-01-01T00:00:00.000Z");
    const issued = await issuePassportVerification("507f1f77bcf86cd799439011", now);

    assert.match(issued.passportId, /^PRM-[A-F0-9]{8}$/);
    assert.match(issued.token, /^[a-f0-9]{48}$/);
    assert.equal(issued.issuedAt.toISOString(), "2026-01-01T00:00:00.000Z");
    assert.equal(issued.expiresAt.toISOString(), "2026-02-15T00:00:00.000Z");
    assert.ok(issued.verificationUrl.endsWith(`/verify-passport/${issued.token}`));
    assert.equal(capturedUpdate.$set.passportVerification.token, issued.token);
  } finally {
    FinancialProfile.findOneAndUpdate = originalFindOneAndUpdate;
    if (prevExpiry === undefined) delete process.env.PASSPORT_EXPIRY_DAYS;
    else process.env.PASSPORT_EXPIRY_DAYS = prevExpiry;
  }
});

test("verifyPassportToken returns VALID, EXPIRED, and INVALID without financial data", async () => {
  const originalFindOne = FinancialProfile.findOne;
  const validToken = "a".repeat(48);
  const expiredToken = "b".repeat(48);

  FinancialProfile.findOne = (query) => {
    const token = query["passportVerification.token"];
    let doc = null;

    if (token === validToken) {
      doc = {
        passportVerification: {
          passportId: "PRM-11223344",
          token: validToken,
          issuedAt: new Date("2026-01-01T00:00:00.000Z"),
          expiresAt: new Date("2026-02-01T00:00:00.000Z"),
        },
        summary: { totalGross: 50000 },
        userId: { fullName: "Asha Devi", email: "asha@example.com" },
      };
    } else if (token === expiredToken) {
      doc = {
        passportVerification: {
          passportId: "PRM-99887766",
          token: expiredToken,
          issuedAt: new Date("2025-11-01T00:00:00.000Z"),
          expiresAt: new Date("2025-12-01T00:00:00.000Z"),
        },
        summary: { totalGross: 50000 },
        userId: { fullName: "Asha Devi", email: "asha@example.com" },
      };
    }

    return {
      populate: () => ({
        lean: async () => doc,
      }),
    };
  };

  try {
    const now = new Date("2026-01-15T00:00:00.000Z");

    const valid = await verifyPassportToken(validToken, now);
    assert.equal(valid.status, "VALID");
    assert.equal(valid.passportId, "PRM-11223344");
    assert.deepEqual(valid.user, {
      fullName: "Asha Devi",
      email: "asha@example.com",
    });
    assert.equal("summary" in valid, false);

    const expired = await verifyPassportToken(expiredToken, now);
    assert.equal(expired.status, "EXPIRED");
    assert.equal(expired.passportId, "PRM-99887766");
    assert.equal("summary" in expired, false);

    const missing = await verifyPassportToken("");
    assert.deepEqual(missing, { status: "INVALID" });

    const unknown = await verifyPassportToken("c".repeat(48), now);
    assert.deepEqual(unknown, { status: "INVALID" });
  } finally {
    FinancialProfile.findOne = originalFindOne;
  }
});

test("Public GET /api/passport/verify/:token endpoint works without authentication", async () => {
  const originalFindOne = FinancialProfile.findOne;
  const validToken = "d".repeat(48);

  FinancialProfile.findOne = (query) => ({
    populate: () => ({
      lean: async () =>
        query["passportVerification.token"] === validToken
          ? {
              passportVerification: {
                passportId: "PRM-AABBCCDD",
                token: validToken,
                issuedAt: new Date("2026-12-01T00:00:00.000Z"),
                expiresAt: new Date("2030-01-01T00:00:00.000Z"),
              },
              userId: { fullName: "Ravi Kumar", email: "ravi@example.com" },
            }
          : null,
    }),
  });

  const { server, baseUrl } = await startTestServer();

  try {
    const validRes = await fetch(`${baseUrl}/api/passport/verify/${validToken}`);
    assert.equal(validRes.status, 200);
    const validJson = await validRes.json();
    assert.equal(validJson.success, true);
    assert.equal(validJson.data.status, "VALID");
    assert.equal(validJson.data.passportId, "PRM-AABBCCDD");

    const invalidRes = await fetch(`${baseUrl}/api/passport/verify/unknown-token`);
    assert.equal(invalidRes.status, 200);
    const invalidJson = await invalidRes.json();
    assert.equal(invalidJson.data.status, "INVALID");

    const missingRes = await fetch(`${baseUrl}/api/passport/verify`);
    assert.equal(missingRes.status, 200);
    const missingJson = await missingRes.json();
    assert.equal(missingJson.data.status, "INVALID");
  } finally {
    FinancialProfile.findOne = originalFindOne;
    server.close();
  }
});

test("buildPassport generates a single-page PDF with embedded QR code", async () => {
  const originalDocFind = DocumentModel.find;
  const originalRecFind = FinancialRecord.find;
  const originalProfileUpdate = FinancialProfile.findOneAndUpdate;

  const sampleRecords = [
    {
      _id: "r1",
      recordType: "platform_earning",
      platform: "Swiggy",
      amount: 12500,
      grossAmount: 13000,
      netAmount: 12500,
      incentiveAmount: 500,
      deductionAmount: 500,
      recordDate: new Date("2026-11-10T00:00:00.000Z"),
      settlementDate: new Date("2026-11-11T00:00:00.000Z"),
      reconciliationStatus: "matched",
      sourceReference: "ref-1",
    },
  ];

  DocumentModel.find = () => ({
    sort: () => ({
      lean: async () => [
        {
          originalFileName: "swiggy-nov.pdf",
          documentType: "earnings_statement",
          processingStatus: "processed",
        },
      ],
    }),
  });

  FinancialRecord.find = () => ({
    lean: async () => sampleRecords,
  });

  FinancialProfile.findOneAndUpdate = async () => ({});

  try {
    const chunks = [];
    const stream = new PassThrough();
    stream.on("data", (chunk) => chunks.push(chunk));

    const done = new Promise((resolve, reject) => {
      stream.on("finish", resolve);
      stream.on("error", reject);
    });

    await buildPassport(
      {
        _id: "507f1f77bcf86cd799439011",
        fullName: "Ravi Kumar",
        email: "ravi@example.com",
        city: "Bengaluru",
        occupation: "Delivery Partner",
        primaryPlatform: "Swiggy",
        platforms: ["Swiggy"],
      },
      stream,
    );

    await done;
    const pdfBuffer = Buffer.concat(chunks);
    const pdfText = pdfBuffer.toString("latin1");

    assert.ok(pdfBuffer.subarray(0, 5).toString("ascii") === "%PDF-");
    assert.ok(pdfBuffer.length > 2000);
    // Single page check: PDFKit writes /Count 1 on the Pages tree.
    assert.match(pdfText, /\/Count 1\b/);
    // Embedded PNG QR image check: /Subtype /Image
    assert.match(pdfText, /\/Subtype \/Image\b/);
  } finally {
    DocumentModel.find = originalDocFind;
    FinancialRecord.find = originalRecFind;
    FinancialProfile.findOneAndUpdate = originalProfileUpdate;
  }
});
