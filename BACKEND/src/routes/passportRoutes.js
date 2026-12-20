import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  preview,
  download,
  share,
  verify,
} from "../controllers/passportController.js";

const router = Router();

router.get("/verify", verify);
router.get("/verify/:token", verify);

router.use(protect);

router.get("/preview", preview);
router.get("/download", download);
router.post("/share", share);

export default router;
