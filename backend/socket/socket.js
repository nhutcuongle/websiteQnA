import Stream from "../models/Stream.js";
import { batchSaveReactions } from "../controllers/reaction/reactionController.js";

export default function initSocket(io) {
  const streamViewers = {};
  const reactionBuffer = {};
  const totalLikesMemory = {};

  io.on("connection", (socket) => {
    const handshakeUserId = socket.handshake?.query?.userId;
    if (handshakeUserId) socket.join(String(handshakeUserId));

    socket.on("join", (userId) => {
      if (userId) socket.join(String(userId));
    });

    socket.on("join_conversation", ({ conversationId }) => {
      if (conversationId) socket.join(`conv-${conversationId}`);
    });

    socket.on("leave_conversation", ({ conversationId }) => {
      if (conversationId) socket.leave(`conv-${conversationId}`);
    });
    socket.on("send_message", ({ conversationId, message }) => {
      if (!conversationId || !message) return;
      io.to(`conv-${conversationId}`).emit("message_created", {
        conversationId,
        message,
      });
      io.to(`conv-${conversationId}`).emit("conversation_updated", {
        conversation: {
          _id: conversationId,
          lastMessage: message,
          updatedAt: new Date(),
        },
      });
    });
    socket.on("join_video", (videoId) => {
      if (videoId) socket.join(`video_${videoId}`);
    });

    socket.on("leave_video", (videoId) => {
      if (videoId) socket.leave(`video_${videoId}`);
    });

    socket.on("join_question", (questionId) => {
      if (questionId) socket.join(String(questionId));
    });

    socket.on("leave_question", (questionId) => {
      if (questionId) socket.leave(String(questionId));
    });

    socket.on("send_reply", ({ commentId, reply }) => {
      if (commentId && reply) io.emit("new_reply", { commentId, reply });
    });

    socket.on("follow_notification", ({ toUserId, notification }) => {
      if (toUserId)
        io.to(String(toUserId)).emit("follow_notification", notification);
    });

    socket.on("join_stream", async (streamId) => {
      socket.join(`stream_${streamId}`);
      if (!streamViewers[streamId]) streamViewers[streamId] = new Set();
      streamViewers[streamId].add(socket.id);

      if (!totalLikesMemory[streamId]) {
        try {
          const s = await Stream.findById(streamId);
          totalLikesMemory[streamId] = s?.likes || 0;
        } catch {
          totalLikesMemory[streamId] = 0;
        }
      }

      socket.emit("sync_total_likes", {
        totalLikes: totalLikesMemory[streamId],
      });
      io.to(`stream_${streamId}`).emit("viewer_update", {
        streamId,
        viewers: streamViewers[streamId].size,
      });
    });

    socket.on("leave_stream", (streamId) => {
      socket.leave(`stream_${streamId}`);
      streamViewers[streamId]?.delete(socket.id);
      io.to(`stream_${streamId}`).emit("viewer_update", {
        streamId,
        viewers: streamViewers[streamId]?.size || 0,
      });
    });

    socket.on("send_stream_comment", (data) => {
      io.to(`stream_${data.streamId}`).emit("new_stream_comment", data);
    });

    socket.on("send_reaction", (data) => {
      const { streamId, type, clickedBy } = data;

      if (!reactionBuffer[streamId]) {
        reactionBuffer[streamId] = { likes: 0, exclude: new Set() };
      }

      if (type === "like") {
        reactionBuffer[streamId].likes++;
        reactionBuffer[streamId].exclude.add(clickedBy);

        if (!totalLikesMemory[streamId]) totalLikesMemory[streamId] = 0;
        totalLikesMemory[streamId]++;
      }
    });

    socket.on("disconnect", () => {
      for (const streamId in streamViewers) {
        if (streamViewers[streamId].has(socket.id)) {
          streamViewers[streamId].delete(socket.id);
          io.to(`stream_${streamId}`).emit("viewer_update", {
            streamId,
            viewers: streamViewers[streamId].size,
          });
        }
      }
    });
  });

  /* ================== GIỮ NGUYÊN ================== */

  setInterval(() => {
    for (const streamId in reactionBuffer) {
      const buffer = reactionBuffer[streamId];
      if (buffer.likes > 0) {
        const increment = buffer.likes;
        const exclude = [...buffer.exclude];

        exclude.forEach((id) => {
          const s = io.sockets.sockets.get(id);
          if (s) s.leave(`stream_${streamId}`);
        });

        io.to(`stream_${streamId}`).emit("new_reaction_batch", {
          streamId,
          increment,
        });

        exclude.forEach((id) => {
          const s = io.sockets.sockets.get(id);
          if (s) s.join(`stream_${streamId}`);
        });

        buffer.likes = 0;
        buffer.exclude.clear();
      }
    }
  }, 5000);

  setInterval(async () => {
    try {
      for (const streamId in streamViewers) {
        const viewers = streamViewers[streamId].size;
        await Stream.findByIdAndUpdate(streamId, {
          viewers,
          likes: totalLikesMemory[streamId],
        });
      }
      await batchSaveReactions();
    } catch (err) {
      console.error(err);
    }
  }, 5000);
}
