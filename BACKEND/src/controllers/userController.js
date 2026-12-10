import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import { updateProfileSchema } from "../utils/validators.js";

export const profile = asyncHandler(async (req, res) => {
  return ok(res, { user: req.user });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const validatedUpdates = updateProfileSchema.parse(req.body);

  for (const [field, value] of Object.entries(validatedUpdates)) {
    if (value !== undefined) {
      req.user[field] = value;
    }
  }

  await req.user.save();

  return ok(res, { user: req.user }, "Profile updated");
});
