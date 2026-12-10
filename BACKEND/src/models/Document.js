import mongoose from "mongoose";
import { DOCUMENT_TYPES } from "../constants/documentTypes.js";

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    originalFileName: String,
    storedFileName: String,
    documentType: {
      type: String,
      enum: DOCUMENT_TYPES,
      required: true,
    },
    platform: String,
    mimeType: String,
    fileSize: Number,
    processingStatus: {
      type: String,
      enum: ["uploaded", "processing", "processed", "failed", "needs_review"],
      default: "uploaded",
    },
    extractionStatus: {
      type: String,
      default: "pending",
    },
    extractedData: mongoose.Schema.Types.Mixed,
    extractionSummary: mongoose.Schema.Types.Mixed,
    uploadDate: {
      type: Date,
      default: Date.now,
    },
    processingError: String,
  },
  { timestamps: true },
);

export default mongoose.model("Document", documentSchema);
