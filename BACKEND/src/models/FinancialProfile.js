import mongoose from "mongoose";

const financialProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
    },
    summary: mongoose.Schema.Types.Mixed,
    lastCalculated: Date,
    passportVerification: {
      passportId: {
        type: String,
        index: true,
      },
      token: {
        type: String,
        unique: true,
        sparse: true,
      },
      issuedAt: Date,
      expiresAt: Date,
    },
  },
  { timestamps: true },
);

export default mongoose.model("FinancialProfile", financialProfileSchema);
