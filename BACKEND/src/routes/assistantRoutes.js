import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import { chat } from "../controllers/assistantController.js";

const router = Router();

router.post("/chat", protect, chat);

export default router;
