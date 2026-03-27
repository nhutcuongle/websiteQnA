import express from "express";
import multer from "multer";
import { authenticate } from "../middlewares/authMiddleware.js";

import {
  uploadVideo,
  getVideoFeed,
  likeVideo,
  deleteVideo,
  getVideosByUserIdentifier,
  toggleHideVideo,
  getHiddenVideos,
} from "../controllers/videoController.js";
import { videoStorage } from "../utils/cloudinary.js";

const upload = multer({
  storage: videoStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

const router = express.Router();

router.post("/upload", authenticate, upload.single("video"), uploadVideo);
router.get("/feed", authenticate, getVideoFeed);
router.post("/:id/like", authenticate, likeVideo);
router.delete("/:id", authenticate, deleteVideo);

router.get("/user/:identifier", authenticate, getVideosByUserIdentifier);

router.post("/:id/hide", authenticate, toggleHideVideo);
router.get("/hidden/me", authenticate, getHiddenVideos);

export default router;
