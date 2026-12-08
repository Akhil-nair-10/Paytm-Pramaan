import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  overview,
  records,
  monthly,
  platforms,
  reconciliation,
  completeness,
} from "../controllers/financialController.js";

const router = Router();

router.use(protect);

router.get("/overview", overview);
router.get("/records", records);
router.get("/monthly", monthly);
router.get("/platforms", platforms);
router.get("/reconciliation", reconciliation);
router.get("/completeness", completeness);

export default router;
