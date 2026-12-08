import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    phone: String,
    city: String,
    occupation: String,
    primaryPlatform: {
      type: String,
      enum: ["Rapido", "Swiggy", "Zomato", "Uber", "Other"],
    },
    platforms: [String],
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
