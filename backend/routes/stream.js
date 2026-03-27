import express from "express";
import { authenticate } from "../middlewares/authMiddleware.js";
import {
  createStream,
  startStream,
  endStream,
  listLiveStreams,
  getStreamById,
  getMyActiveStream,
  getStreamLikes,
} from "../controllers/stream/streamController.js";

const router = express.Router();

// 🔹 Tạo livestream mới
router.post("/", authenticate, createStream);

// Kiểm tra livestream hiện tại của user
router.get("/my-active", authenticate, getMyActiveStream);

// 🔹 Bắt đầu livestream
router.patch("/:streamId/start", authenticate, startStream);

// 🔹 Kết thúc livestream
router.patch("/:streamId/end", authenticate, endStream);

// 🔹 Lấy danh sách livestream đang live
router.get("/live", listLiveStreams);

// 🔹 Lấy livestream theo ID
router.get("/:streamId", getStreamById);

router.get("/:streamId/likes", getStreamLikes);
export default router;
