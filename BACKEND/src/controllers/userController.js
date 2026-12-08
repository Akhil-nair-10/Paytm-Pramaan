import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";

const UPDATABLE_PROFILE_FIELDS = [
  "fullName",
  "phone",
  "city",
  "occupation",
  "primaryPlatform",
  "platforms",
];

export const profile = asyncHandler(async (req, res) => {
  return ok(res, { user: req.user });
});

export const updateProfile = asyncHandler(async (req, res) => {
  for (const field of UPDATABLE_PROFILE_FIELDS) {
    if (req.body[field] !== undefined) {
      req.user[field] = req.body[field];
    }
  }

  await req.user.save();

  return ok(res, { user: req.user }, "Profile updated");
});
