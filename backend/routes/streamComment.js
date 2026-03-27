import express from "express";
import { authenticate } from "../middlewares/authMiddleware.js";
import {
  createStreamComment,
  getStreamComments,
  toggleLikeStreamComment,
  deleteStreamComment,
} from "../controllers/streamComment/streamCommentController.js";

const router = express.Router();

// Tạo comment livestream
router.post("/", authenticate, createStreamComment);

// Lấy comment livestream
router.get("/", getStreamComments);

// Toggle like comment
router.post("/:id/like", authenticate, toggleLikeStreamComment);

// Xóa comment
router.delete("/:id", authenticate, deleteStreamComment);

export default router;
