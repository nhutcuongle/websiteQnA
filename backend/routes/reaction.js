import express from "express";
import { authenticate } from "../middlewares/authMiddleware.js";
import { sendReaction, getReactionsByStream } from "../controllers/reaction/reactionController.js";

const router = express.Router();

// 🔹 Gửi reaction cho livestream
router.post("/", authenticate, sendReaction);

// 🔹 Lấy danh sách reaction theo stream
router.get("/:streamId", authenticate, getReactionsByStream);

export default router;
