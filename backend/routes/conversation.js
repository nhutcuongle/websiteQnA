import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import {
  startConversation,
  getConversations,
  acceptRequest,
  rejectRequest,
  deleteConversationLocal,
  pinConversation,
  unpinConversation,
  createGroup,
  leaveConversation,
  addMember,
  removeMember,
  updateAdmin,
  getCandidates,
  updateGroupAvatar,
  updateGroupName, // <-- add here
  setNickname, // <-- added
} from "../controllers/conversation/conversationController.js";

import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();

/* ========== MULTER SETUP ========== */
const uploadDir = path.join(process.cwd(), "uploads/groups");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) =>
    cb(
      null,
      Date.now() +
        "-" +
        Math.random().toString(36).slice(2) +
        path.extname(file.originalname)
    ),
});

const upload = multer({ storage });

/* ---------- STATIC ROUTES ---------- */

router.post("/group", authenticate, createGroup);
router.post("/:id/leave", authenticate, leaveConversation);

// Group management
router.post("/:id/members", authenticate, addMember);
router.delete("/:id/members/:userId", authenticate, removeMember);

router.post("/:id/admins", authenticate, updateAdmin);

router.get("/:id/candidates", authenticate, getCandidates);

/* === AVATAR UPLOAD WITH MULTER === */
router.post("/:id/avatar", authenticate, upload.single("file"), updateGroupAvatar);

/* === RENAME GROUP === */
router.patch("/:id/name", authenticate, updateGroupName);

/* === NICKNAME (setter -> target) ===
   PUT /conversations/:id/nickname
   body: { targetUserId: String, nickname: String }
   Note: nickname can be null/empty to remove.
*/
router.put("/:id/nickname", authenticate, setNickname);

/* ---------- DYNAMIC ROUTES ---------- */

router.post("/", authenticate, startConversation);
router.get("/", authenticate, getConversations);

router.post("/:id/accept", authenticate, acceptRequest);
router.post("/:id/reject", authenticate, rejectRequest);

router.delete("/:id", authenticate, deleteConversationLocal);

router.post("/:id/pin", authenticate, pinConversation);
router.post("/:id/unpin", authenticate, unpinConversation);

export default router;
