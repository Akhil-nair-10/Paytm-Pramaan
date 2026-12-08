import asyncHandler from "../utils/asyncHandler.js";
import { ok } from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import { answerQuestion } from "../services/assistantService.js";

export const chat = asyncHandler(async (req, res) => {
  const question = req.body.question?.trim();

  if (!question) {
    throw new ApiError(400, "Ask a question first");
  }

  const answer = await answerQuestion(req.user._id, question);

  return ok(res, { answer });
});
