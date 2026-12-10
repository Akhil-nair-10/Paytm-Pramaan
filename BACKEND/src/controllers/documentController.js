import mongoose from "mongoose";
import Document from "../models/Document.js";
import FinancialRecord from "../models/FinancialRecord.js";
import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import { DOCUMENT_TYPES } from "../constants/documentTypes.js";
import { processDocument } from "../services/documentExtractionService.js";
import { calculateOverview } from "../services/financialAnalysisService.js";
import { reconcile } from "../services/reconciliationService.js";
import { deleteStoredFile } from "../services/storageService.js";

const assertValidDocumentId = (documentId) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new ApiError(400, "Invalid document ID");
  }
};

const runDocumentPipeline = (document, userId) => {
  processDocument(document)
    .then(async (result) => {
      if (result && !result.skipped) {
        await reconcile(userId);
        await calculateOverview(userId);
      }
    })
    .catch((error) => {
      console.error("Document pipeline failed:", error.message);
    });
};

export const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "Select a supported file");
  }

  const { documentType, platform } = req.body;

  if (!DOCUMENT_TYPES.includes(documentType)) {
    throw new ApiError(400, "Choose a valid document type");
  }

  const document = await Document.create({
    userId: req.user._id,
    originalFileName: req.file.originalname,
    storedFileName: req.file.filename,
    documentType,
    platform,
    mimeType: req.file.mimetype,
    fileSize: req.file.size,
  });

  // Run AI extraction, reconciliation, and overview recalculation asynchronously.
  runDocumentPipeline(document, req.user._id);

  return ok(
    res,
    { document },
    "Upload received and processing started",
    202,
  );
});

export const listDocuments = asyncHandler(async (req, res) => {
  const documents = await Document.find({ userId: req.user._id }).sort({
    createdAt: -1,
  });

  return ok(res, { documents });
});

export const getDocument = asyncHandler(async (req, res) => {
  assertValidDocumentId(req.params.id);

  const document = await Document.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!document) {
    throw new ApiError(404, "Document not found");
  }

  return ok(res, { document });
});

export const removeDocument = asyncHandler(async (req, res) => {
  assertValidDocumentId(req.params.id);

  const document = await Document.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!document) {
    throw new ApiError(404, "Document not found");
  }

  await FinancialRecord.deleteMany({ documentId: document._id });
  await deleteStoredFile(document.storedFileName).catch(() => {});
  await document.deleteOne();

  await reconcile(req.user._id);
  await calculateOverview(req.user._id);

  return ok(res, null, "Document deleted");
});

export const retry = asyncHandler(async (req, res) => {
  assertValidDocumentId(req.params.id);

  const document = await Document.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!document) {
    throw new ApiError(404, "Document not found");
  }

  if (document.processingStatus === "processing") {
    throw new ApiError(409, "Document is already processing");
  }

  await FinancialRecord.deleteMany({ documentId: document._id });
  runDocumentPipeline(document, req.user._id);

  return ok(res, { document }, "Processing restarted", 202);
});
