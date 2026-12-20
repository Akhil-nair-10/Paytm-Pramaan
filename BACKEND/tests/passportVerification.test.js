import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { PassThrough } from "node:stream";
import app from "../src/app.js";
import User from "../src/models/User.js";
import FinancialProfile from "../src/models/FinancialProfile.js";
import DocumentModel from "../src/models/Document.js";
import FinancialRecord from "../src/models/FinancialRecord.js";
import {
  buildPassport,
  buildVerificationUrl,
  ensureUserPassportIdentity,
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

const createInMemoryProfileStore = () => {
  const profiles = new Map();

  const findOne = (query) => {
    let match = null;
    if (query.userId !== undefined) {
      match = profiles.get(String(query.userId)) || null;
    } else if (query["passportVerification.token"] !== undefined) {
      const target = query["passportVerification.token"];
      for (const p of profiles.values()) {
        if (p.passportVerification?.token === target) {
          match = p;
          break;
        }
      }
    }

    return {
      select: () => ({
        lean: async () => (match ? structuredClone(match) : null),
      }),
      populate: () => ({
        lean: async () =>
          match
            ? {
                ...structuredClone(match),
                userId: { fullName: "Ravi Kumar", email: "ravi@example.com" },
              }
            : null,
      }),
      lean: async () => (match ? structuredClone(match) : null),
    };
  };

  const findOneAndUpdate = (query, update, options = {}) => {
    const key = String(query.userId);
    const existing = profiles.get(key) || null;
    const set = update.$set || update;

    const matchesTokenCondition = () => {
      if (query["passportVerification.token"]) {
        return (
          existing?.passportVerification?.token ===
          query["passportVerification.token"]
        );
      }
      if (query.$or) {
        const tok = existing?.passportVerification?.token;
        return !tok;
      }
      return true;
    };

    const runUpdate = () => {
      if (existing && matchesTokenCondition()) {
        const next = structuredClone(existing);
        next.passportVerification = next.passportVerification || {};
        for (const [field, val] of Object.entries(set)) {
          if (field.startsWith("passportVerification.")) {
            const subKey = field.split(".")[1];
            next.passportVerification[subKey] = val;
          } else {
            next[field] = val;
          }
        }
        profiles.set(key, next);
        return structuredClone(next);
      }

      if (!existing && options.upsert) {
        const next = { userId: query.userId, passportVerification: {} };
        for (const [field, val] of Object.entries(set)) {
          if (field.startsWith("passportVerification.")) {
            const subKey = field.split(".")[1];
            next.passportVerification[subKey] = val;
          } else {
            next[field] = val;
          }
        }
        profiles.set(key, next);
        return structuredClone(next);
      }

      if (existing && !matchesTokenCondition() && options.upsert) {
        const dupError = new Error("E11000 duplicate key error");
        dupError.code = 11000;
        throw dupError;
      }

      return null;
    };

    return {
      select: () => ({
        lean: async () => runUpdate(),
      }),
      then: (resolve, reject) => Promise.resolve().then(runUpdate).then(resolve, reject),
    };
  };

  return { profiles, findOne, findOneAndUpdate };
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

test("Registering a new user creates a permanent FinancialProfile verification token without exposing it", async () => {
  const store = createInMemoryProfileStore();
  const origUserFindOne = User.findOne;
  const origUserCreate = User.create;
  const origProfileFindOne = FinancialProfile.findOne;
  const origProfileUpdate = FinancialProfile.findOneAndUpdate;
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

  User.findOne = async () => null;
  User.create = async (doc) => ({
    _id: "507f1f77bcf86cd799439022",
    ...doc,
  });
  FinancialProfile.findOne = store.findOne;
  FinancialProfile.findOneAndUpdate = store.findOneAndUpdate;

  const { server, baseUrl } = await startTestServer();

  try {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "New Rider",
        email: "newrider@example.com",
        password: "Password123!",
        city: "Delhi",
        occupation: "Rider",
        primaryPlatform: "Rapido",
      }),
    });

    const json = await response.json();
    assert.equal(response.status, 201);
    assert.equal("passportVerification" in json.data.user, false);

    const saved = store.profiles.get("507f1f77bcf86cd799439022");
    assert.ok(saved);
    assert.match(saved.passportVerification.token, /^[a-f0-9]{48}$/);
    assert.match(saved.passportVerification.passportId, /^PRM-[A-F0-9]{8}$/);
  } finally {
    User.findOne = origUserFindOne;
    User.create = origUserCreate;
    FinancialProfile.findOne = origProfileFindOne;
    FinancialProfile.findOneAndUpdate = origProfileUpdate;
    server.close();
  }
});

test("issuePassportVerification reuses permanent token and updates issue/expiry dates", async () => {
  const store = createInMemoryProfileStore();
  const origFindOne = FinancialProfile.findOne;
  const origFindOneAndUpdate = FinancialProfile.findOneAndUpdate;
  const prevExpiry = process.env.PASSPORT_EXPIRY_DAYS;

  FinancialProfile.findOne = store.findOne;
  FinancialProfile.findOneAndUpdate = store.findOneAndUpdate;

  try {
    process.env.PASSPORT_EXPIRY_DAYS = "45";
    assert.equal(getPassportExpiryDays(), 45);

    const userId = "507f1f77bcf86cd799439011";
    const first = await issuePassportVerification(
      userId,
      new Date("2026-01-01T00:00:00.000Z"),
    );
    const second = await issuePassportVerification(
      userId,
      new Date("2026-03-01T00:00:00.000Z"),
    );

    assert.equal(second.token, first.token);
    assert.equal(second.passportId, first.passportId);
    assert.equal(second.verificationUrl, first.verificationUrl);
    assert.equal(second.issuedAt.toISOString(), "2026-03-01T00:00:00.000Z");
    assert.equal(second.expiresAt.toISOString(), "2026-04-15T00:00:00.000Z");
  } finally {
    FinancialProfile.findOne = origFindOne;
    FinancialProfile.findOneAndUpdate = origFindOneAndUpdate;
    if (prevExpiry === undefined) delete process.env.PASSPORT_EXPIRY_DAYS;
    else process.env.PASSPORT_EXPIRY_DAYS = prevExpiry;
  }
});

test("Concurrent ensureUserPassportIdentity calls produce only one permanent token", async () => {
  const store = createInMemoryProfileStore();
  const origFindOne = FinancialProfile.findOne;
  const origFindOneAndUpdate = FinancialProfile.findOneAndUpdate;

  FinancialProfile.findOne = store.findOne;
  FinancialProfile.findOneAndUpdate = store.findOneAndUpdate;

  try {
    const userId = "507f1f77bcf86cd799439033";
    const results = await Promise.all([
      ensureUserPassportIdentity(userId),
      ensureUserPassportIdentity(userId),
      ensureUserPassportIdentity(userId),
      ensureUserPassportIdentity(userId),
    ]);

    const uniqueTokens = new Set(results.map((r) => r.token));
    assert.equal(uniqueTokens.size, 1);
    assert.equal(store.profiles.size, 1);
  } finally {
    FinancialProfile.findOne = origFindOne;
    FinancialProfile.findOneAndUpdate = origFindOneAndUpdate;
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

test("Two successive buildPassport PDFs reuse the exact same permanent QR verification URL", async () => {
  const store = createInMemoryProfileStore();
  const originalDocFind = DocumentModel.find;
  const originalRecFind = FinancialRecord.find;
  const originalProfileFindOne = FinancialProfile.findOne;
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

  FinancialProfile.findOne = store.findOne;
  FinancialProfile.findOneAndUpdate = store.findOneAndUpdate;

  const user = {
    _id: "507f1f77bcf86cd799439011",
    fullName: "Ravi Kumar",
    email: "ravi@example.com",
    city: "Bengaluru",
    occupation: "Delivery Partner",
    primaryPlatform: "Swiggy",
    platforms: ["Swiggy"],
  };

  const generatePdf = async () => {
    const chunks = [];
    const stream = new PassThrough();
    stream.on("data", (chunk) => chunks.push(chunk));
    const done = new Promise((resolve, reject) => {
      stream.on("finish", resolve);
      stream.on("error", reject);
    });
    await buildPassport(user, stream);
    await done;
    return Buffer.concat(chunks);
  };

  try {
    const pdf1 = await generatePdf();
    const tokenAfterFirst =
      store.profiles.get(user._id).passportVerification.token;

    const pdf2 = await generatePdf();
    const tokenAfterSecond =
      store.profiles.get(user._id).passportVerification.token;

    assert.equal(tokenAfterSecond, tokenAfterFirst);
    assert.ok(pdf1.subarray(0, 5).toString("ascii") === "%PDF-");
    assert.ok(pdf2.subarray(0, 5).toString("ascii") === "%PDF-");
    assert.match(pdf1.toString("latin1"), /\/Count 1\b/);
    assert.match(pdf1.toString("latin1"), /\/Subtype \/Image\b/);

    // Verify the stored token resolves as VALID via verifyPassportToken.
    const verified = await verifyPassportToken(tokenAfterFirst);
    assert.equal(verified.status, "VALID");
    assert.equal(verified.user.email, "ravi@example.com");
  } finally {
    DocumentModel.find = originalDocFind;
    FinancialRecord.find = originalRecFind;
    FinancialProfile.findOne = originalProfileFindOne;
    FinancialProfile.findOneAndUpdate = originalProfileUpdate;
  }
});

test("buildPassport aborts before PDF generation if persisting verification token fails", async () => {
  const originalDocFind = DocumentModel.find;
  const originalRecFind = FinancialRecord.find;
  const originalProfileFindOne = FinancialProfile.findOne;
  const originalProfileUpdate = FinancialProfile.findOneAndUpdate;

  DocumentModel.find = () => ({ sort: () => ({ lean: async () => [] }) });
  FinancialRecord.find = () => ({
    lean: async () => [
      {
        _id: "r1",
        recordType: "platform_earning",
        platform: "Swiggy",
        amount: 5000,
        grossAmount: 5000,
        netAmount: 5000,
        recordDate: new Date("2026-11-10T00:00:00.000Z"),
        settlementDate: new Date("2026-11-11T00:00:00.000Z"),
        reconciliationStatus: "matched",
        sourceReference: "ref-1",
      },
    ],
  });
  FinancialProfile.findOne = () => ({
    select: () => ({ lean: async () => null }),
  });
  FinancialProfile.findOneAndUpdate = () => ({
    select: () => ({
      lean: async () => {
        throw new Error("Database write failed");
      },
    }),
  });

  try {
    const chunks = [];
    const stream = new PassThrough();
    stream.on("data", (chunk) => chunks.push(chunk));

    await assert.rejects(
      () =>
        buildPassport(
          {
            _id: "507f1f77bcf86cd799439044",
            fullName: "Test",
            email: "t@example.com",
          },
          stream,
        ),
      /Database write failed/,
    );
    assert.equal(chunks.length, 0);
  } finally {
    DocumentModel.find = originalDocFind;
    FinancialRecord.find = originalRecFind;
    FinancialProfile.findOne = originalProfileFindOne;
    FinancialProfile.findOneAndUpdate = originalProfileUpdate;
  }
});
