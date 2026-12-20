import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import { registerSchema, loginSchema } from "../utils/validators.js";
import { ensureUserPassportIdentity } from "../services/passportService.js";

const createAuthToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

const formatSafeUser = (user) => {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    occupation: user.occupation,
    primaryPlatform: user.primaryPlatform,
    platforms: user.platforms,
  };
};

export const register = asyncHandler(async (req, res) => {
  const payload = registerSchema.parse(req.body);
  const existingUser = await User.findOne({ email: payload.email });

  if (existingUser) {
    throw new ApiError(409, "Email is already registered");
  }

  const hashedPassword = await bcrypt.hash(payload.password, 12);
  const user = await User.create({
    ...payload,
    password: hashedPassword,
    platforms: [payload.primaryPlatform],
  });

  await ensureUserPassportIdentity(user._id);

  const token = createAuthToken(user._id);

  return ok(res, { user: formatSafeUser(user), token }, "Account created", 201);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password");
  }

  const token = createAuthToken(user._id);

  return ok(res, { user: formatSafeUser(user), token }, "Signed in");
});

export const me = asyncHandler(async (req, res) => {
  return ok(res, { user: formatSafeUser(req.user) });
});
