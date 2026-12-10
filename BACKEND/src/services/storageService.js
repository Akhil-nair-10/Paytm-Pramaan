import fs from "fs";
import fsPromises from "fs/promises";
import path from "path";

const DEFAULT_UPLOAD_DIR = path.resolve(process.cwd(), "uploads");

export const getUploadDir = () => {
  const configuredDir = process.env.UPLOAD_DIR?.trim();
  return configuredDir ? path.resolve(configuredDir) : DEFAULT_UPLOAD_DIR;
};

export const ensureUploadDirExists = () => {
  const uploadDir = getUploadDir();

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  return uploadDir;
};

export const resolveStoredFilePath = (storedFileName) => {
  if (!storedFileName || typeof storedFileName !== "string") {
    throw new Error("Invalid stored filename");
  }

  const safeFileName = path.basename(storedFileName);

  if (safeFileName !== storedFileName) {
    throw new Error("Invalid file path");
  }

  return path.join(getUploadDir(), safeFileName);
};

export const readStoredFile = async (storedFileName) => {
  const filePath = resolveStoredFilePath(storedFileName);
  return fsPromises.readFile(filePath);
};

export const deleteStoredFile = async (storedFileName) => {
  if (!storedFileName) {
    return;
  }

  try {
    const filePath = resolveStoredFilePath(storedFileName);
    await fsPromises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
};
