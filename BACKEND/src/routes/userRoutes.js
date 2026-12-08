import { Router } from "express";
import { profile, updateProfile } from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/profile", profile);
router.put("/profile", updateProfile);

export default router;
