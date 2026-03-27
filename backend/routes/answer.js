import express from "express";
import { createAnswer, getAnswersByQuestion } from "../controllers/answerController.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/", authenticate, createAnswer);

// ✅ Route GET: lấy tất cả câu trả lời đã được duyệt cho 1 câu hỏi
router.get("/question/:questionId", getAnswersByQuestion);

export default router;
