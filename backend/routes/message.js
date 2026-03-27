import express from "express";
import {
  getMessages,
  markAsRead,
  sendMessage,
  recallMessage,
  deleteMessageLocal,
  editMessage,
  uploadMessageFile,
  reactToMessage,
  forwardMessage,
  // mới — pin/unpin
  pinMessage,
  unpinMessage,
  getPinnedMessages,
} from "../controllers/message/messageController.js";

import { authenticate } from "../middlewares/authMiddleware.js";

import multer from "multer";
import { storage } from "../utils/cloudinary.js";

// ⭐ Cho phép upload image + video + audio
const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB video max
  },
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype.startsWith("image") ||
      file.mimetype.startsWith("video") ||
      file.mimetype.startsWith("audio")
    ) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type"), false);
    }
  },
});

const router = express.Router();

// ===========================
//        MESSAGE CRUD
// ===========================
router.post("/", authenticate, sendMessage);
router.get("/:conversationId", authenticate, getMessages);
router.post("/:conversationId/read", authenticate, markAsRead);
router.post("/:id/recall", authenticate, recallMessage);
router.post("/:id/delete", authenticate, deleteMessageLocal);
router.put("/:id", authenticate, editMessage);

// ===========================
//       UPLOAD FILE
// ===========================
router.post(
  "/upload",
  authenticate,
  upload.single("file"),
  uploadMessageFile
);

// ===========================
//     REACTION (emoji)
// ===========================
router.post("/:id/react", authenticate, reactToMessage);

// ===========================
//    FORWARD MESSAGE
// ===========================
router.post("/forward", authenticate, forwardMessage);

// ===========================
//    PIN / UNPIN / GET PINNED
// ===========================
router.post("/:id/pin", authenticate, pinMessage);
router.post("/:id/unpin", authenticate, unpinMessage);
router.get("/:conversationId/pinned", authenticate, getPinnedMessages);

export default router;
