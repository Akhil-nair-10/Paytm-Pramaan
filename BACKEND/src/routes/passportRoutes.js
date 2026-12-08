import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import { preview, download, share } from "../controllers/passportController.js";

const router = Router();

router.use(protect);

router.get("/preview", preview);
router.get("/download", download);
router.post("/share", share);

export default router;
