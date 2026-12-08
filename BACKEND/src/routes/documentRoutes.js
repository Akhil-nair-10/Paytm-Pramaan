import { Router } from "express";
import { upload } from "../middleware/uploadMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  uploadDocument,
  listDocuments,
  getDocument,
  removeDocument,
  retry,
} from "../controllers/documentController.js";

const router = Router();

router.use(protect);

router.post("/upload", upload.single("file"), uploadDocument);
router.get("/", listDocuments);
router.get("/:id", getDocument);
router.delete("/:id", removeDocument);
router.post("/:id/retry", retry);

export default router;
