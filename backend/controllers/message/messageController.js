// backend/controllers/message/messageController.js
import Message from "../../models/Message.js";
import Conversation from "../../models/Conversation.js";
import mongoose from "mongoose";

/**
 * Get messages for a conversation
 * Returns { messages, status }
 */
export const searchMessages = async (req, res) => {
  const { conversationId } = req.params;
  const { q } = req.query;

  const messages = await Message.find({
    conversation: conversationId,
    text: { $regex: q, $options: "i" },
    deletedFor: { $ne: req.user._id },
  })
    .populate("sender", "username avatar")
    .sort({ createdAt: -1 });

  res.json({ messages });
};

export const getConversationMedia = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    const messages = await Message.find({
      conversation: conversationId,
      deletedFor: { $ne: userId },
      attachments: { $exists: true, $ne: [] },
    })
      .select("attachments sender createdAt")
      .populate("sender", "username avatar identifier")
      .sort({ createdAt: 1 })
      .lean();

    const media = [];

    messages.forEach((msg) => {
      msg.attachments.forEach((att) => {
        const type = att.type?.startsWith("video") ? "video" : "image";
        media.push({
          url: att.url || att,
          type,
          senderName: msg.sender?.username,
          createdAt: msg.createdAt,
        });
      });
    });

    res.json({ media });
  } catch (err) {
    console.error("[getConversationMedia]", err);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    console.log(
      "[getMessages] conversationId:",
      conversationId,
      "user:",
      req.user?._id
    );

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      console.warn("[getMessages] conversation not found:", conversationId);
      return res.status(404).json({ message: "Không tìm thấy hội thoại" });
    }

    const messages = await Message.find({
      conversation: conversationId,
      deletedFor: { $ne: req.user._id },
    })
      .populate("sender", "username avatar identifier")
      .populate({
        path: "replyTo",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar" },
      })
      .populate({
        path: "forwardedFrom",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar identifier" },
      })
      .populate({
        path: "reactions.user",
        select: "username avatar",
      })
      .sort({ createdAt: 1 });

    res.json({ messages, status: conversation.status });
  } catch (err) {
    console.error("[getMessages] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Mark messages as read
 */
export const markAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;
    const io = req.app.get("io");

    console.log(
      "[markAsRead] conversationId:",
      conversationId,
      "user:",
      userId
    );

    // 1️⃣ Update message status
    await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: userId },
        status: { $ne: "read" },
      },
      { $set: { status: "read" } }
    );

    // 2️⃣ Reset unread count trong DB
    await Conversation.updateOne(
      { _id: conversationId, "unreadCounts.user": userId },
      { $set: { "unreadCounts.$.count": 0 } }
    );

    // 3️⃣ 🔥 EMIT SOCKET → SIDEBAR UPDATE REALTIME
    if (io) {
      io.to(String(userId)).emit("conversation_read", {
        conversationId: String(conversationId),
      });
    }

    res.json({ message: "Đã đánh dấu đọc" });
  } catch (err) {
    console.error("[markAsRead] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Send text message (supports replyTo)
 * Returns { conversation, message } to keep compatibility
 */
export const sendMessage = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { conversationId, recipientId, text, replyTo } = req.body;
    const io = req.app.get("io");

    console.log(
      "[sendMessage] sender:",
      senderId,
      "conversationId:",
      conversationId,
      "recipientId:",
      recipientId
    );

    if (!conversationId && recipientId) {
      return res.status(400).json({ message: "Missing conversationId" });
    }
    if (!conversationId) {
      return res.status(400).json({ message: "Missing conversationId" });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      console.warn("[sendMessage] conversation not found:", conversationId);
      return res.status(404).json({ message: "Không tìm thấy hội thoại" });
    }

    const createPayload = {
      conversation: conversationId,
      sender: senderId,
      text: text || "",
      replyTo: replyTo || null,
    };

    const message = await Message.create(createPayload);

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "username avatar identifier")
      .populate({
        path: "replyTo",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar" },
      })
      .populate({
        path: "forwardedFrom",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar identifier" },
      })
      .populate({
        path: "reactions.user",
        select: "username avatar",
      });

    // update conversation lastMessage
    conversation.lastMessage = {
      text: text || "",
      sender: senderId,
      createdAt: message.createdAt,
    };

    // update unreadCounts
    conversation.unreadCounts = (conversation.unreadCounts || []).map((uc) => {
      if (uc.user.toString() !== senderId.toString()) {
        return { user: uc.user, count: (uc.count || 0) + 1 };
      }
      return uc;
    });

    await conversation.save();

    // Populate conversation for returning to client
    const populatedConversation = await Conversation.findById(conversation._id)
      .populate("participants", "username avatar identifier")
      .populate("lastMessage.sender", "username avatar identifier");

    // 1️⃣ Emit cho chat box
    io.to(`conv-${conversation._id}`).emit("new_message", {
      conversationId: conversation._id.toString(),
      message: populatedMessage,
    });

    // 2️⃣ 🔥 Emit cho SIDEBAR (QUAN TRỌNG)
    const populatedForSidebar = await Conversation.findById(conversation._id)
      .populate("participants", "username avatar identifier")
      .populate("lastMessage.sender", "username avatar identifier")
      .lean();

    (populatedForSidebar.participants || []).forEach((p) => {
      const uid = String(p._id);

      io.to(uid).emit("conversation_updated", {
        conversation: populatedForSidebar,
      });
    });
    res.status(200).json({
      conversation: populatedConversation,
      message: populatedMessage,
    });
  } catch (err) {
    console.error("[sendMessage] Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Upload file for message (image/video/audio)
 */
export const uploadMessageFile = async (req, res) => {
  try {
    console.log("=== uploadMessageFile called ===");
    console.log(
      "req.user:",
      req.user && req.user._id ? req.user._id : req.user
    );
    console.log("req.body:", req.body);
    console.log("req.file keys:", Object.keys(req.file || {}));
    console.log("req.file (full):", req.file);

    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const senderId = req.user._id;
    const { conversationId, recipientId } = req.body;
    const io = req.app.get("io");

    // get url/mimetype from multer-storage-cloudinary
    const fileUrl =
      req.file?.path ||
      req.file?.secure_url ||
      (req.file && req.file.location) ||
      null;
    const mime = req.file?.mimetype || "application/octet-stream";

    if (!fileUrl) {
      return res.status(400).json({ message: "File upload failed" });
    }

    const attachmentsPayload = [{ url: fileUrl, type: mime }];

    // Detect schema caster type for attachments (string vs object)
    let attachmentsToSave = attachmentsPayload;
    try {
      const attPath = Message.schema.path("attachments");
      if (attPath && attPath.caster && attPath.caster.instance) {
        const casterType = String(attPath.caster.instance).toLowerCase();
        console.log("attachments schema caster type:", casterType);
        if (casterType === "string") {
          attachmentsToSave = attachmentsPayload.map((a) => a.url);
        } else {
          attachmentsToSave = attachmentsPayload;
        }
      } else {
        attachmentsToSave = attachmentsPayload;
      }
    } catch (e) {
      console.warn(
        "Could not inspect Message.schema.attachments - using object form by default",
        e
      );
      attachmentsToSave = attachmentsPayload;
    }

    const message = new Message({
      conversation: conversationId,
      sender: senderId,
      text: "",
      attachments: attachmentsToSave,
    });

    await message.save();

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "username avatar identifier")
      .populate({
        path: "reactions.user",
        select: "username avatar",
      });

    const conversation = await Conversation.findById(conversationId);
    if (conversation) {
      conversation.lastMessage = {
        text: "",
        sender: senderId,
        createdAt: message.createdAt,
      };
      conversation.unreadCounts = (conversation.unreadCounts || []).map(
        (uc) => {
          if (uc.user.toString() !== senderId.toString()) {
            return { user: uc.user, count: (uc.count || 0) + 1 };
          }
          return uc;
        }
      );
      await conversation.save();

      io.to(`conv-${conversation._id}`).emit("new_message", {
        conversationId: conversation._id.toString(),
        message: populatedMessage,
      });
    }

    console.log("uploadMessageFile: saved message id=", message._id);
    res.status(200).json({ message: populatedMessage });
  } catch (err) {
    console.error("uploadMessageFile error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Recall message (unsend for all)
 */
export const recallMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const message = await Message.findById(req.params.id);

    if (!message)
      return res.status(404).json({ message: "Không tìm thấy tin nhắn" });
    if (message.sender.toString() !== userId.toString())
      return res.status(403).json({ message: "Không được phép thu hồi" });

    message.isRecalled = true;
    message.text = "";
    message.attachments = Array.isArray(message.attachments) ? [] : [];
    await message.save();

    const io = req.app.get("io");
    io.to(`conv-${message.conversation.toString()}`).emit("message_recalled", {
      messageId: message._id,
    });

    res.json({ success: true });
  } catch (err) {
    console.error("[recallMessage] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Delete message locally (for current user)
 */
export const deleteMessageLocal = async (req, res) => {
  try {
    const userId = req.user._id;
    const message = await Message.findById(req.params.id);

    if (!message)
      return res.status(404).json({ message: "Không tìm thấy tin nhắn" });

    if (!message.deletedFor.map(String).includes(String(userId))) {
      message.deletedFor.push(userId);
      await message.save();
    }

    res.json({ success: true });
  } catch (err) {
    console.error("[deleteMessageLocal] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Edit message
 */
export const editMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const { text } = req.body;
    const messageId = req.params.id;

    const message = await Message.findById(messageId);
    if (!message)
      return res.status(404).json({ message: "Không tìm thấy tin nhắn" });
    if (message.sender.toString() !== userId.toString())
      return res.status(403).json({ message: "Không được phép chỉnh sửa" });

    message.text = text;
    message.edited = true;
    await message.save();

    const io = req.app.get("io");
    io.to(`conv-${message.conversation.toString()}`).emit("message_edited", {
      messageId: message._id,
      text: message.text,
      edited: true,
    });

    res.json({ success: true, message });
  } catch (err) {
    console.error("[editMessage] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * React to message (toggle)
 */
export const reactToMessage = async (req, res) => {
  try {
    console.log("=== reactToMessage called ===");
    console.log(
      "req.user:",
      req.user && req.user._id ? req.user._id.toString() : req.user
    );
    console.log("params:", req.params);
    console.log("body:", req.body);

    const userId = req.user._id;
    const { emoji } = req.body;
    const messageId = req.params.id;

    if (!messageId) {
      console.warn("[reactToMessage] missing messageId param");
      return res
        .status(400)
        .json({ success: false, message: "Missing messageId" });
    }
    if (!emoji || typeof emoji !== "string") {
      console.warn("[reactToMessage] missing or invalid emoji");
      return res.status(400).json({ success: false, message: "Missing emoji" });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      console.warn("[reactToMessage] message not found:", messageId);
      return res.status(404).json({ message: "Not found" });
    }

    if (!Array.isArray(message.reactions)) message.reactions = [];

    const uidStr = String(userId);

    const existingIndex = message.reactions.findIndex(
      (r) => String(r.user) === uidStr && r.emoji === emoji
    );

    if (existingIndex >= 0) {
      // remove
      console.log(
        "[reactToMessage] removing existing reaction at index",
        existingIndex
      );
      message.reactions.splice(existingIndex, 1);
    } else {
      // add
      console.log("[reactToMessage] adding reaction", { user: uidStr, emoji });
      message.reactions.push({ user: userId, emoji });
    }

    await message.save();

    // populate reactions' users for response
    const populated = await Message.findById(message._id)
      .populate("reactions.user", "username avatar")
      .populate("sender", "username avatar");

    const io = req.app.get("io");
    io.to(`conv-${message.conversation.toString()}`).emit("message_reacted", {
      messageId: message._id,
      reactions: populated.reactions,
    });

    console.log("[reactToMessage] done, reactions:", populated.reactions);
    return res.json({ success: true, reactions: populated.reactions });
  } catch (err) {
    console.error("[reactToMessage] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Forward message
 */
export const forwardMessage = async (req, res) => {
  try {
    console.log("[forwardMessage] body:", req.body, "user:", req.user?._id);
    const userId = req.user._id;
    const { targetConversationId, sourceMessageId } = req.body;

    if (!targetConversationId || !sourceMessageId) {
      return res
        .status(400)
        .json({ message: "Missing targetConversationId or sourceMessageId" });
    }

    const targetConversation = await Conversation.findById(
      targetConversationId
    );
    if (!targetConversation) {
      console.warn(
        "[forwardMessage] target conversation not found:",
        targetConversationId
      );
      return res.status(404).json({ message: "Conversation not found" });
    }

    const sourceMsg = await Message.findById(sourceMessageId);
    if (!sourceMsg) {
      console.warn(
        "[forwardMessage] source message not found:",
        sourceMessageId
      );
      return res.status(404).json({ message: "Source message not found" });
    }

    const newMsg = await Message.create({
      conversation: targetConversationId,
      sender: userId,
      text: sourceMsg.text || "",
      attachments: Array.isArray(sourceMsg.attachments)
        ? sourceMsg.attachments
        : [],
      forwardedFrom: sourceMsg._id,
    });

    const populatedMessage = await Message.findById(newMsg._id)
      .populate("sender", "username avatar identifier")
      .populate({
        path: "forwardedFrom",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar identifier" },
      })
      .populate("reactions.user", "username avatar");

    // update conversation lastMessage & unreadCounts
    targetConversation.lastMessage = {
      text: newMsg.text,
      sender: userId,
      createdAt: newMsg.createdAt,
    };
    targetConversation.unreadCounts = (
      targetConversation.unreadCounts || []
    ).map((uc) =>
      uc.user.toString() !== userId.toString()
        ? { user: uc.user, count: (uc.count || 0) + 1 }
        : uc
    );
    await targetConversation.save();

    // emit to conversation room
    req.app.get("io").to(`conv-${targetConversationId}`).emit("new_message", {
      conversationId: targetConversationId,
      message: populatedMessage,
    });

    console.log("[forwardMessage] forwarded", {
      from: sourceMessageId,
      to: targetConversationId,
      created: newMsg._id,
    });
    res.json({ success: true, message: populatedMessage });
  } catch (err) {
    console.error("[forwardMessage] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Get pinned messages for a conversation
 * GET /message/:conversationId/pinned
 */
export const getPinnedMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user && (req.user._id || req.user.id);

    console.log(
      "[getPinnedMessages] conversationId:",
      conversationId,
      "user:",
      userId
    );

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      console.warn(
        "[getPinnedMessages] conversation not found:",
        conversationId
      );
      return res.status(404).json({ message: "Không tìm thấy hội thoại" });
    }

    const members = conversation.participants || conversation.members || [];
    const isMember = Array.isArray(members)
      ? members.some((m) => String(m) === String(userId))
      : false;

    if (!isMember) {
      return res
        .status(403)
        .json({ message: "Không có quyền xem tin nhắn ghim" });
    }

    const pinned = await Message.find({
      conversation: conversationId,
      pinned: true,
      deletedFor: { $ne: userId },
    })
      .sort({ pinnedAt: -1, createdAt: -1 })
      .populate("sender", "username avatar identifier")
      .populate({
        path: "replyTo",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar" },
      })
      .populate({
        path: "forwardedFrom",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar identifier" },
      })
      .populate("pinnedBy", "username avatar identifier")
      .populate("reactions.user", "username avatar");

    res.json({ pinned });
  } catch (err) {
    console.error("[getPinnedMessages] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Pin a message
 * POST /message/:id/pin
 */
export const pinMessage = async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user && (req.user._id || req.user.id);

    console.log("[pinMessage] messageId:", messageId, "user:", userId);

    if (!messageId)
      return res.status(400).json({ message: "Missing message id" });

    const message = await Message.findById(messageId);
    if (!message)
      return res.status(404).json({ message: "Không tìm thấy tin nhắn" });

    const conversation = await Conversation.findById(message.conversation);
    if (!conversation)
      return res.status(404).json({ message: "Không tìm thấy hội thoại" });

    const members = conversation.participants || conversation.members || [];
    const isMember = Array.isArray(members)
      ? members.some((m) => String(m) === String(userId))
      : false;
    const isSender = String(message.sender) === String(userId);

    if (!isMember && !isSender) {
      return res
        .status(403)
        .json({ message: "Không được phép ghim tin nhắn này" });
    }

    // Nếu muốn chỉ cho phép 1 tin nhắn ghim / cuộc hội thoại, mở comment này:
    // await Message.updateMany(
    //   { conversation: message.conversation, pinned: true },
    //   { $set: { pinned: false, pinnedAt: null, pinnedBy: null } }
    // );

    message.pinned = true;
    message.pinnedAt = new Date();
    message.pinnedBy = userId;
    await message.save();

    const populated = await Message.findById(message._id)
      .populate("sender", "username avatar identifier")
      .populate("pinnedBy", "username avatar identifier")
      .populate({
        path: "replyTo",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar" },
      })
      .populate({
        path: "forwardedFrom",
        select: "text attachments sender createdAt",
        populate: { path: "sender", select: "username avatar identifier" },
      })
      .populate("reactions.user", "username avatar");

    const io = req.app.get("io");
    if (io) {
      io.to(`conv-${String(message.conversation)}`).emit("message_pinned", {
        messageId: message._id,
        pinnedBy: userId,
        pinnedAt: message.pinnedAt,
        message: populated,
      });
    }

    return res.json({ success: true, message: populated });
  } catch (err) {
    console.error("[pinMessage] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Unpin a message
 * POST /message/:id/unpin
 */
export const unpinMessage = async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user && (req.user._id || req.user.id);

    console.log("[unpinMessage] messageId:", messageId, "user:", userId);

    if (!messageId)
      return res.status(400).json({ message: "Missing message id" });

    const message = await Message.findById(messageId);
    if (!message)
      return res.status(404).json({ message: "Không tìm thấy tin nhắn" });

    const conversation = await Conversation.findById(message.conversation);
    if (!conversation)
      return res.status(404).json({ message: "Không tìm thấy hội thoại" });

    const members = conversation.participants || conversation.members || [];
    const isMember = Array.isArray(members)
      ? members.some((m) => String(m) === String(userId))
      : false;
    const isSender = String(message.sender) === String(userId);

    if (!isMember && !isSender) {
      return res
        .status(403)
        .json({ message: "Không được phép bỏ ghim tin nhắn này" });
    }

    message.pinned = false;
    message.pinnedAt = null;
    message.pinnedBy = null;
    await message.save();

    const io = req.app.get("io");
    if (io) {
      io.to(`conv-${String(message.conversation)}`).emit("message_unpinned", {
        messageId: message._id,
      });
    }

    const populated = await Message.findById(message._id)
      .populate("sender", "username avatar identifier")
      .populate("reactions.user", "username avatar");

    return res.json({ success: true, message: populated });
  } catch (err) {
    console.error("[unpinMessage] error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
