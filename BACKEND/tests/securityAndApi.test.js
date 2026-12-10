import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { resolveStoredFilePath } from "../src/services/storageService.js";
import { getDocument, removeDocument } from "../src/controllers/documentController.js";
import DocumentModel from "../src/models/Document.js";

const startTestServer = async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
};

test("Unauthenticated users cannot access protected routes", async () => {
  const { server, baseUrl } = await startTestServer();

  try {
    const protectedEndpoints = [
      ["GET", "/api/documents"],
      ["GET", "/api/financial/overview"],
      ["GET", "/api/passport/preview"],
      ["POST", "/api/assistant/chat"],
      ["GET", "/api/users/profile"],
    ];

    for (const [method, endpoint] of protectedEndpoints) {
      const response = await fetch(`${baseUrl}${endpoint}`, { method });
      assert.equal(response.status, 401, `${method} ${endpoint} must return 401`);
    }
  } finally {
    server.close();
  }
});

test("Invalid or expired JWT returns 401 instead of 500", async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
  const { server, baseUrl } = await startTestServer();

  try {
    const expiredToken = jwt.sign({ id: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET, {
      expiresIn: "-1s",
    });

    const response = await fetch(`${baseUrl}/api/documents`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });

    assert.equal(response.status, 401);
  } finally {
    server.close();
  }
});

test("Invalid registration input returns HTTP 400 with structured validation errors", async () => {
  const { server, baseUrl } = await startTestServer();

  try {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test Worker",
        email: "worker@example.com",
        password: "123",
        city: "Delhi",
        occupation: "Rider",
        primaryPlatform: "Rapido",
      }),
    });

    const json = await response.json();
    assert.equal(response.status, 400);
    assert.equal(json.success, false);
    assert.ok(Array.isArray(json.errors));
    assert.equal(json.errors[0].field, "password");
  } finally {
    server.close();
  }
});

test("Storage path resolution blocks directory traversal", () => {
  assert.throws(() => resolveStoredFilePath("../.env"), /Invalid file path/);
  assert.throws(() => resolveStoredFilePath("sub/file.pdf"), /Invalid file path/);
});

test("User A cannot access or delete User B's document (ownership-scoped query)", async () => {
  const originalFindOne = DocumentModel.findOne;
  let capturedQuery = null;

  DocumentModel.findOne = async (query) => {
    capturedQuery = query;
    return null;
  };

  try {
    const req = {
      params: { id: "507f1f77bcf86cd799439011" },
      user: { _id: "userA_id" },
    };

    const callWithNext = (handler, request) =>
      new Promise((resolve) => {
        handler(request, {}, (err) => resolve(err));
      });

    const nextError = await callWithNext(getDocument, req);

    assert.deepEqual(capturedQuery, {
      _id: "507f1f77bcf86cd799439011",
      userId: "userA_id",
    });
    assert.equal(nextError.status, 404);

    const deleteError = await callWithNext(removeDocument, req);
    assert.equal(deleteError.status, 404);
  } finally {
    DocumentModel.findOne = originalFindOne;
  }
});
