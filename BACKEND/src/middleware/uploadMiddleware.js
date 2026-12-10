import multer from "multer";
import path from "path";
import crypto from "crypto";
import ApiError from "../utils/ApiError.js";
import { ensureUploadDirExists } from "../services/storageService.js";

const ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    try {
      const uploadDir = ensureUploadDirExists();
      callback(null, uploadDir);
    } catch (error) {
      callback(error);
    }
  },
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${crypto.randomUUID()}${extension}`;
    callback(null, uniqueName);
  },
});

const fileFilter = (req, file, callback) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    callback(null, true);
    return;
  }

  callback(new ApiError(400, "Only PDF, JPG, JPEG and PNG files are allowed"));
};

export const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter,
});
