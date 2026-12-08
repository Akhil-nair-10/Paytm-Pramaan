import mongoose from "mongoose";

const financialRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true,
    },
    platform: String,
    recordType: {
      type: String,
      enum: [
        "platform_earning",
        "incentive",
        "deduction",
        "bank_credit",
        "expense",
        "adjustment",
      ],
      required: true,
    },
    transactionDate: Date,
    description: String,
    grossAmount: Number,
    incentiveAmount: Number,
    deductionAmount: Number,
    netAmount: Number,
    currency: {
      type: String,
      default: "INR",
    },
    sourceType: String,
    verificationStatus: {
      type: String,
      enum: [
        "extracted",
        "user_declared",
        "reconciled",
        "unmatched",
        "needs_review",
      ],
      default: "extracted",
    },
    extractionConfidence: Number,
    sourceReference: String,
    reconciliationStatus: {
      type: String,
      enum: ["matched", "unmatched", "possible_match", "needs_review"],
      default: "unmatched",
    },
  },
  { timestamps: true },
);

financialRecordSchema.index(
  { documentId: 1, sourceReference: 1 },
  { unique: true, sparse: true },
);

export default mongoose.model("FinancialRecord", financialRecordSchema);
