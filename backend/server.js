import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import http from "http";
import { Server } from "socket.io";
import connectDB from "./config/db.js";
import initRTMPServer from "./rtmpServer.js";
import path from "path";
// Routes
import authRoutes from "./routes/auth.js";
import { authenticate, isAdmin } from "./middlewares/authMiddleware.js";
import questionRoutes from "./routes/question.js";
import answerRoutes from "./routes/answer.js";
import voteRoutes from "./routes/vote.js";
import uploadRoutes from "./routes/upload.js";
import moderationRoutes from "./routes/moderation.js";
import statsRoutes from "./routes/statistics.js";
import filteredWordRoutes from "./routes/filteredWords.js";
import notificationRoutes from "./routes/notification.js";
import adminQuestionRoutes from "./routes/adminQuestion.js";
import adminUserRoutes from "./routes/adminUser.js";
import userRoutes from "./routes/user.js";
import savedQuestionRoutes from "./routes/savedQuestion.js";
import hashtagRoutes from "./routes/hashtag.js";
import adminHashtagRoutes from "./routes/adminHashtag.js";
import followRoutes from "./routes/follow.js";
import videoRoutes from "./routes/video.js";
import conversationRoutes from "./routes/conversation.js";
import messageRoutes from "./routes/message.js";
import streamRoutes from "./routes/stream.js";
import commentRoutes from "./routes/comment.js";
import replyRoutes from "./routes/reply.js";
import streamCommentRoutes from "./routes/streamComment.js";
import reactionRoutes from "./routes/reaction.js";
// Socket
import initSocket from "./socket/socket.js";
import initWebRTC from "./socket/webrtc.js";
dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());

app.use("/live", express.static(path.join(process.cwd(), "media", "live")));

// Gắn socket vào app để controller có thể emit event
app.set("io", io);

// ==============================
// ROUTES
// ==============================
app.use("/api/auth", authRoutes);
app.use("/api/protected", authenticate, (req, res) => {
  res.json({ message: `Xin chào ${req.user.role}`, id: req.user.id });
});
app.use("/api/admin-only", authenticate, isAdmin, (req, res) => {
  res.json({ message: "Bạn là admin!" });
});

app.use("/api/questions", questionRoutes);
app.use("/api/answers", answerRoutes);
app.use("/api/votes", voteRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/moderation", moderationRoutes);
app.use("/api/statistics", statsRoutes);
app.use("/api/filtered-words", filteredWordRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminQuestionRoutes);
app.use("/api/admin/users", adminUserRoutes);
app.use("/api/user", userRoutes);
app.use("/api/saved-questions", savedQuestionRoutes);
app.use("/api/hashtags", hashtagRoutes);
app.use("/api/admin/hashtags", adminHashtagRoutes);
app.use("/api/follow", followRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/streams", streamRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/replies", replyRoutes);
app.use("/api/stream-comments", streamCommentRoutes);

app.use("/api/reactions", reactionRoutes);
// Static video files
app.use("/uploads/videos", express.static("uploads/videos"));
app.use("/uploads", express.static("uploads"));

// ==============================
// SOCKET.IO
// ==============================
initSocket(io);

initWebRTC(io);
// ==============================
// START SERVER
// ==============================
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  initRTMPServer(io, app);

  server.listen(PORT, () => {
    console.log(`-> Server running on http://localhost:${PORT}`);
  });
});
