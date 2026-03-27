import * as conversationService from "../../services/conversationService.js";
import Conversation from "../../models/Conversation.js";
import Message from "../../models/Message.js";
import User from "../../models/User.js";
import mongoose from "mongoose";
export const startConversation = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { recipientId, text } = req.body;
    const io = req.app.get("io");

    if (!recipientId)
      return res.status(400).json({ message: "recipientId bắt buộc" });

    const result = await conversationService.createOrSendMessage({
      senderId,
      recipientId,
      text,
      io,
    });

    res.status(200).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
export const getConversations = async (req, res) => {
  try {
    const box = req.query.box || "main";
    const conversations = await conversationService.getUserConversations({
      userId: req.user._id,
      box,
    });

    res.json({ conversations, friends: [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
export const createGroup = async (req, res) => {
  try {
    const creatorId = req.user._id;
    const io = req.app.get("io");
    const { name, participantIds = [], avatar } = req.body;
    if (!Array.isArray(participantIds)) {
      return res.status(400).json({
        message: "participantIds phải là mảng",
      });
    }
    const idsSet = new Set(participantIds.map((id) => String(id)));
    idsSet.add(String(creatorId));
    if (idsSet.size < 3) {
      return res.status(400).json({
        message: "Nhóm chat phải có ít nhất 3 thành viên",
      });
    }
    if (!name || String(name).trim() === "") {
      return res.status(400).json({
        message: "Tên nhóm không được để trống",
      });
    }
    const participantArray = Array.from(idsSet).map(
      (id) => new mongoose.Types.ObjectId(id)
    );

    let convo;

    // 👉 ƯU TIÊN service nếu có
    if (typeof conversationService.createGroup === "function") {
      convo = await conversationService.createGroup({
        creatorId,
        name: String(name).trim().slice(0, 120),
        participantIds: participantArray,
        avatar,
        io,
      });

      if (convo && convo._id) {
        convo = await loadPopulatedConversation(convo._id);
      }
    } else {
      // 👉 fallback: tạo trực tiếp
      const created = await Conversation.create({
        participants: participantArray,
        isGroup: true,
        name: String(name).trim().slice(0, 120),
        avatar: avatar || null,
        admins: [new mongoose.Types.ObjectId(creatorId)],
        status: "active",
        unreadCounts: participantArray.map((p) => ({
          user: p,
          count: 0,
        })),
        deletedFor: [],
        pinnedFor: [],
      });

      convo = await loadPopulatedConversation(created._id);

      // emit realtime cho các thành viên
      try {
        convo.participants.forEach((p) => {
          io?.to(String(p._id)).emit("conversation_created", {
            conversation: convo,
          });
        });
      } catch (e) {
        console.warn("[createGroup] socket emit failed", e);
      }
    }

    return res.json({ success: true, conversation: convo });
  } catch (err) {
    console.error("[createGroup] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};
export const leaveConversation = async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user._id;
    const io = req.app.get("io");

    if (!convId)
      return res.status(400).json({ message: "conversationId required" });

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });

    // Only allow leaving for groups
    if (!convo.isGroup)
      return res.status(400).json({ message: "Chỉ có thể rời nhóm" });

    // Remove user from participants (if present)
    convo.participants = (convo.participants || []).filter(
      (p) => String(p) !== String(userId)
    );

    // Remove from admins if present
    if (Array.isArray(convo.admins)) {
      convo.admins = convo.admins.filter((a) => String(a) !== String(userId));
    }

    // Add to deletedFor so the leaving user won't see it anymore (soft-delete for them)
    if (!Array.isArray(convo.deletedFor)) convo.deletedFor = [];
    if (!convo.deletedFor.map(String).includes(String(userId))) {
      convo.deletedFor.push(userId);
    }

    // If no participants left -> delete conversation
    if (!convo.participants || convo.participants.length === 0) {
      await Conversation.findByIdAndDelete(convId);

      // emit deletion globally (best-effort)
      try {
        io?.emit("conversation_deleted", { conversationId: convId });
      } catch (e) {}

      return res.json({ success: true, deleted: true });
    }

    await convo.save();

    // populate convo for emitting
    const populated = await loadPopulatedConversation(convo._id);

    // Notify the leaving user (their personal room) and remaining participants
    try {
      // to leaving user: inform they left and that conversation is removed for them
      io?.to(String(userId)).emit("conversation_left", {
        conversationId: convId,
      });
      io?.to(String(userId)).emit("conversation_deleted", {
        conversationId: convId,
      });

      // to remaining participants: send updated conversation
      (populated.participants || []).forEach((p) => {
        const uid = String(p._id || p);
        try {
          io?.to(uid).emit("conversation_updated", { conversation: populated });
        } catch (e) {}
      });
    } catch (e) {
      console.warn("[leaveConversation] socket emit failed", e);
    }

    return res.json({ success: true, conversation: populated });
  } catch (err) {
    console.error("[leaveConversation] error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

/**
 * Add member to group
 * POST /conversations/:id/members   body: { userId }
 */
export const addMember = async (req, res) => {
  try {
    const convId = req.params.id;
    const userIdToAdd = req.body.userId;
    const actorId = req.user._id; // who initiated the request
    const io = req.app.get("io");

    if (!convId || !userIdToAdd)
      return res
        .status(400)
        .json({ message: "conversationId và userId bắt buộc" });

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });
    if (!convo.isGroup)
      return res
        .status(400)
        .json({ message: "Chỉ có thể thêm thành viên vào nhóm" });

    // Only admins can add members (defensive)
    if (
      !Array.isArray(convo.admins) ||
      !convo.admins.map(String).includes(String(actorId))
    ) {
      return res
        .status(403)
        .json({ message: "Chỉ quản trị viên mới có thể thêm thành viên" });
    }

    // ensure uniqueness
    const already = (convo.participants || [])
      .map(String)
      .includes(String(userIdToAdd));
    if (!already) {
      convo.participants.push(new mongoose.Types.ObjectId(userIdToAdd));
      // add unreadCounts entry
      if (!Array.isArray(convo.unreadCounts)) convo.unreadCounts = [];
      if (
        !convo.unreadCounts
          .map((u) => String(u.user))
          .includes(String(userIdToAdd))
      ) {
        convo.unreadCounts.push({
          user: new mongoose.Types.ObjectId(userIdToAdd),
          count: 0,
        });
      }
    }

    await convo.save();

    const populated = await loadPopulatedConversation(convo._id);

    // Emit update to existing participants and notify added user (so his client can show conversation)
    try {
      (populated.participants || []).forEach((p) => {
        const uid = String(p._id || p);
        io?.to(uid).emit("conversation_updated", { conversation: populated });
      });

      // notify the newly added user as 'conversation_created' so they add it to their list
      io?.to(String(userIdToAdd)).emit("conversation_created", {
        conversation: populated,
      });
    } catch (e) {
      console.warn("[addMember] socket emit failed", e);
    }

    return res.json({ success: true, conversation: populated });
  } catch (err) {
    console.error("[addMember] error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

/**
 * Remove member from group
 * DELETE /conversations/:id/members/:userId
 */
export const removeMember = async (req, res) => {
  try {
    const convId = req.params.id;
    const userIdToRemove = req.params.userId;
    const actorId = req.user._id;
    const io = req.app.get("io");

    if (!convId || !userIdToRemove)
      return res
        .status(400)
        .json({ message: "conversationId và userId bắt buộc" });

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });
    if (!convo.isGroup)
      return res
        .status(400)
        .json({ message: "Chỉ có thể xóa thành viên khỏi nhóm" });

    // Allow either admin removing others OR user removing themselves
    const isActorAdmin =
      Array.isArray(convo.admins) &&
      convo.admins.map(String).includes(String(actorId));
    const actorIsRemovingSelf = String(actorId) === String(userIdToRemove);

    if (!isActorAdmin && !actorIsRemovingSelf) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền xóa thành viên này" });
    }

    // Remove from participants
    convo.participants = (convo.participants || []).filter(
      (p) => String(p) !== String(userIdToRemove)
    );

    // Remove from admins if present
    if (Array.isArray(convo.admins)) {
      convo.admins = convo.admins.filter(
        (a) => String(a) !== String(userIdToRemove)
      );
    }

    // Mark deleted for that user (so they won't see)
    if (!Array.isArray(convo.deletedFor)) convo.deletedFor = [];
    if (!convo.deletedFor.map(String).includes(String(userIdToRemove))) {
      convo.deletedFor.push(userIdToRemove);
    }

    // If no participants left -> delete conversation
    if (!convo.participants || convo.participants.length === 0) {
      await Conversation.findByIdAndDelete(convId);
      try {
        io?.emit("conversation_deleted", { conversationId: convId });
      } catch (e) {}
      return res.json({ success: true, deleted: true });
    }

    await convo.save();
    const populated = await loadPopulatedConversation(convo._id);

    // Emit updates: to remaining participants and to removed user's room (deleted)
    try {
      (populated.participants || []).forEach((p) => {
        const uid = String(p._id || p);
        io?.to(uid).emit("conversation_updated", { conversation: populated });
      });

      // inform removed user that conversation is removed for them
      io?.to(String(userIdToRemove)).emit("conversation_deleted", {
        conversationId: convId,
      });
    } catch (e) {
      console.warn("[removeMember] socket emit failed", e);
    }

    return res.json({ success: true, conversation: populated });
  } catch (err) {
    console.error("[removeMember] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};

/**
 * Promote / Demote admin
 * POST /conversations/:id/admins  body: { userId, promote: true|false }
 */
export const updateAdmin = async (req, res) => {
  try {
    const convId = req.params.id;
    const { userId, promote } = req.body;
    const actorId = req.user._id;
    const io = req.app.get("io");

    if (!convId || !userId || typeof promote === "undefined") {
      return res
        .status(400)
        .json({ message: "conversationId, userId và promote bắt buộc" });
    }

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });
    if (!convo.isGroup)
      return res.status(400).json({ message: "Chỉ hỗ trợ cho nhóm" });

    // Only existing admins can promote/demote
    if (
      !Array.isArray(convo.admins) ||
      !convo.admins.map(String).includes(String(actorId))
    ) {
      return res
        .status(403)
        .json({ message: "Chỉ quản trị viên mới có quyền này" });
    }

    // Ensure user is a participant
    if (!convo.participants.map(String).includes(String(userId))) {
      return res
        .status(400)
        .json({ message: "Người dùng không phải thành viên nhóm" });
    }

    if (promote) {
      // add to admins if not present
      if (!convo.admins.map(String).includes(String(userId))) {
        convo.admins.push(new mongoose.Types.ObjectId(userId));
      }
    } else {
      // prevent removing last admin
      const adminsAsStr = (convo.admins || []).map(String);
      if (adminsAsStr.includes(String(userId))) {
        // if this removal would leave zero admins, disallow
        if (adminsAsStr.length <= 1) {
          return res.status(400).json({
            message: "Không thể gỡ quyền admin khi chỉ còn một admin",
          });
        }
        convo.admins = convo.admins.filter((a) => String(a) !== String(userId));
      }
    }

    await convo.save();
    const populated = await loadPopulatedConversation(convo._id);

    // Emit updated conversation to participants
    try {
      (populated.participants || []).forEach((p) => {
        const uid = String(p._id || p);
        io?.to(uid).emit("conversation_updated", { conversation: populated });
      });
    } catch (e) {
      console.warn("[updateAdmin] socket emit failed", e);
    }

    return res.json({ success: true, conversation: populated });
  } catch (err) {
    console.error("[updateAdmin] error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

/**
 * Get candidates for adding to the conversation
 * GET /conversations/:id/candidates
 *
 * Implementation: return users that current user has one-on-one conversations with (or messaged)
 * but who are not already in this group. This matches the "những người tôi đã từng nhắn tin" requirement.
 */
export const getCandidates = async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user._id;

    // Find conversation (optional check)
    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });

    // Step: find 1:1 conversations that include userId (isGroup: false)
    const oneOnOnes = await Conversation.find({
      participants: { $in: [userId] },
      isGroup: { $ne: true },
    }).select("participants -_id");

    // Collect other user ids from those conversations
    const candidateSet = new Set();
    oneOnOnes.forEach((c) => {
      (c.participants || []).forEach((p) => {
        const sid = String(p);
        if (sid !== String(userId)) candidateSet.add(sid);
      });
    });

    // Also consider users who have sent messages in conversations that include userId (optional)
    // (skipped — above should be sufficient)

    // Exclude users already in group
    const existing = new Set((convo.participants || []).map((p) => String(p)));
    const filtered = Array.from(candidateSet).filter((id) => !existing.has(id));

    // Populate user info
    const users = await User.find({ _id: { $in: filtered } })
      .select("username avatar identifier")
      .lean()
      .exec();

    return res.json({ candidates: users || [] });
  } catch (err) {
    console.error("[getCandidates] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};

/**
 * Update group avatar
 * POST /conversations/:id/avatar
 * - supports body.avatar (string URL) OR multipart file via req.file.path (if multer used)
 */
export const updateGroupAvatar = async (req, res) => {
  try {
    const convId = req.params.id;
    const actorId = req.user._id;
    const io = req.app.get("io");

    console.log("[updateGroupAvatar] req.file =", req.file);

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });
    if (!convo.isGroup)
      return res.status(400).json({ message: "Chỉ hỗ trợ nhóm" });

    // kiểm tra quyền admin
    if (!convo.admins.map(String).includes(String(actorId))) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền đổi ảnh nhóm" });
    }

    let avatarUrl;

    if (req.file) {
      // Tạo URL public từ thư mục uploads
      const host = req.get("host");
      const protocol = req.protocol;

      let filePath = req.file.path.replace(/\\/g, "/");
      const idx = filePath.indexOf("/uploads");
      const publicPath =
        idx >= 0 ? filePath.slice(idx) : `/uploads/groups/${req.file.filename}`;

      avatarUrl = `${protocol}://${host}${publicPath}`;
    } else {
      return res.status(400).json({ message: "Không có file avatar" });
    }

    convo.avatar = avatarUrl;
    await convo.save();

    const updated = await Conversation.findById(convId)
      .populate("participants", "username avatar identifier")
      .populate("admins", "username avatar identifier")
      .lean();

    // emit cho tất cả thành viên nhóm
    updated.participants.forEach((p) => {
      io?.to(String(p._id)).emit("conversation_updated", {
        conversation: updated,
      });
    });

    return res.json({
      success: true,
      avatar: avatarUrl,
      conversation: updated,
    });
  } catch (err) {
    console.error("[updateGroupAvatar] error:", err);
    return res.status(500).json({ message: err.message });
  }
};

/**
 * Accept conversation request
 */
export const acceptRequest = async (req, res) => {
  try {
    const convo = await conversationService.acceptConversationRequest({
      conversationId: req.params.id,
      userId: req.user._id,
      io: req.app.get("io"),
    });

    if (!convo)
      return res.status(403).json({ message: "Không có quyền thực hiện" });

    res.json({ message: "Đã chấp nhận", conversation: convo });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Reject conversation request
 */
export const rejectRequest = async (req, res) => {
  try {
    const convo = await conversationService.rejectConversationRequest({
      conversationId: req.params.id,
      userId: req.user._id,
      io: req.app.get("io"),
    });

    if (!convo)
      return res.status(403).json({ message: "Không có quyền thực hiện" });

    res.json({ message: "Đã từ chối" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Delete conversation local (soft delete for the current user)
 */
export const deleteConversationLocal = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const result = await conversationService.deleteConversation({
      conversationId: id,
      userId,
    });

    return res.json(result);
  } catch (err) {
    console.error("deleteConversationLocal error:", err.message);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};

export const updateGroupName = async (req, res) => {
  try {
    const convId = req.params.id;
    const { name } = req.body;
    const actorId = req.user._id;
    const io = req.app.get("io");

    if (!convId || typeof name === "undefined") {
      return res
        .status(400)
        .json({ message: "conversationId và name bắt buộc" });
    }

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });
    if (!convo.isGroup)
      return res.status(400).json({ message: "Chỉ hỗ trợ cho nhóm" });

    // Chỉ admin mới có quyền đổi tên
    if (
      !Array.isArray(convo.admins) ||
      !convo.admins.map(String).includes(String(actorId))
    ) {
      return res
        .status(403)
        .json({ message: "Chỉ quản trị viên mới có quyền đổi tên nhóm" });
    }

    convo.name = String(name).trim().slice(0, 120); // giới hạn độ dài (ví dụ 120)
    await convo.save();

    const populated = await loadPopulatedConversation(convo._id);

    // Emit updated convo to participants so clients update realtime
    try {
      (populated.participants || []).forEach((p) => {
        const uid = String(p._id || p);
        io?.to(uid).emit("conversation_updated", { conversation: populated });
      });
    } catch (e) {
      console.warn("[updateGroupName] socket emit failed", e);
    }

    return res.json({ success: true, conversation: populated });
  } catch (err) {
    console.error("[updateGroupName] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};

/**
 * Set or update nickname that the actor assigns to a target participant in a conversation
 * PUT /conversations/:id/nickname
 * body: { targetUserId: String, nickname: String }
 * Behaviour:
 *  - Only allowed if both setter and target are participants of the conversation
 *  - Nickname is truncated to 30 chars
 *  - The nickname entry is stored as { setter, target, nickname } in convo.nicknames
 *  - Emits 'conversation_updated' to the setter so the setter's client can refresh UI
 */
export const setNickname = async (req, res) => {
  try {
    const convId = req.params.id;
    const setterId = req.user._id;
    const { targetUserId, nickname } = req.body;
    const io = req.app.get("io");

    if (!convId || !targetUserId) {
      return res
        .status(400)
        .json({ message: "conversationId và targetUserId bắt buộc" });
    }

    const convo = await Conversation.findById(convId);
    if (!convo)
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });

    // Ensure setter and target are participants
    const partIds = (convo.participants || []).map((p) => String(p));
    if (!partIds.includes(String(setterId))) {
      return res
        .status(403)
        .json({ message: "Bạn không thuộc cuộc trò chuyện" });
    }
    if (!partIds.includes(String(targetUserId))) {
      return res
        .status(400)
        .json({ message: "Target user is not a participant" });
    }

    // sanitize nickname: allow null/empty to remove nickname; otherwise trim and enforce max length
    let newNick = null;
    if (typeof nickname !== "undefined" && nickname !== null) {
      newNick = String(nickname).trim().slice(0, 30); // limit to 30 chars
      if (newNick === "") newNick = null;
    }

    if (!Array.isArray(convo.nicknames)) convo.nicknames = [];

    // find existing entry by setter+target
    const idx = convo.nicknames.findIndex(
      (n) =>
        String(n.setter) === String(setterId) &&
        String(n.target) === String(targetUserId)
    );

    if (idx >= 0) {
      // update or remove
      convo.nicknames[idx].nickname = newNick;
      // optionally remove entries with null nickname to keep array small
      if (newNick === null) {
        convo.nicknames.splice(idx, 1);
      }
    } else {
      if (newNick !== null) {
        convo.nicknames.push({
          setter: setterId,
          target: targetUserId,
          nickname: newNick,
        });
      }
      // if newNick is null and no existing entry, nothing to do
    }

    await convo.save();

    const populated = await loadPopulatedConversation(convo._id);

    // Notify the setter's client to update (other participants keep their own nicknames)
    try {
      io?.to(String(setterId)).emit("conversation_updated", {
        conversation: populated,
      });
    } catch (e) {
      console.warn("[setNickname] socket emit failed", e);
    }

    return res.json({ success: true, conversation: populated });
  } catch (err) {
    console.error("[setNickname] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};

/* -------------------------------------------------------
   Pin / Unpin handlers (per-user)
   - produce socket events for realtime updates
--------------------------------------------------------*/

/**
 * Helper: load & populate conversation
 */
async function loadPopulatedConversation(convoId) {
  return Conversation.findById(convoId)
    .populate("participants", "username avatar identifier")
    .populate("admins", "username avatar identifier")
    .populate("lastMessage.sender", "username avatar identifier")
    .lean()
    .exec();
}

/**
 * Pin a conversation for the current user
 */
export const pinConversation = async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user._id;
    const io = req.app.get("io");

    if (!convId)
      return res.status(400).json({ message: "conversationId required" });

    let convo;

    // Prefer service implementation if available
    if (typeof conversationService.pinConversation === "function") {
      convo = await conversationService.pinConversation({
        conversationId: convId,
        userId,
      });
      // service may return convo document or { pinnedFor } — normalize
      if (convo && convo._id) {
        // if service returned full convo doc, make sure it's saved/populated
        convo = await loadPopulatedConversation(convId);
      } else if (convo && convo.pinnedFor) {
        // we only got pinnedFor; load populated convo for response
        const populated = await loadPopulatedConversation(convId);
        convo = populated || { _id: convId, pinnedFor: convo.pinnedFor };
      } else {
        // unexpected shape, fallback to loading DB
        convo = await loadPopulatedConversation(convId);
      }
    } else {
      // Fallback direct DB manipulation
      const found = await Conversation.findById(convId);
      if (!found)
        return res
          .status(404)
          .json({ message: "Không tìm thấy cuộc trò chuyện" });

      if (!Array.isArray(found.pinnedFor)) found.pinnedFor = [];
      const already = found.pinnedFor.some(
        (p) => String(p.user) === String(userId)
      );
      if (!already) {
        found.pinnedFor.unshift({ user: userId, pinnedAt: new Date() });
        await found.save();
      }
      convo = await loadPopulatedConversation(convId);
    }

    // Emit to the user's personal room so their clients update realtime
    try {
      if (io) {
        io.to(String(userId)).emit("conversation_pinned", {
          conversationId: String(convId),
          pinnedFor: convo.pinnedFor || [],
          conversation: convo,
        });
      }
    } catch (e) {
      console.warn("[pinConversation] socket emit failed", e);
    }

    return res.json({
      success: true,
      pinnedFor: convo.pinnedFor || [],
      conversation: convo,
    });
  } catch (err) {
    console.error("[pinConversation] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};

/**
 * Unpin a conversation for the current user
 */
export const unpinConversation = async (req, res) => {
  try {
    const convId = req.params.id;
    const userId = req.user._id;
    const io = req.app.get("io");

    if (!convId)
      return res.status(400).json({ message: "conversationId required" });

    let convo;

    if (typeof conversationService.unpinConversation === "function") {
      convo = await conversationService.unpinConversation({
        conversationId: convId,
        userId,
      });
      if (convo && convo._id) {
        convo = await loadPopulatedConversation(convId);
      } else if (convo && convo.pinnedFor) {
        const populated = await loadPopulatedConversation(convId);
        convo = populated || { _id: convId, pinnedFor: convo.pinnedFor };
      } else {
        convo = await loadPopulatedConversation(convId);
      }
    } else {
      const found = await Conversation.findById(convId);
      if (!found)
        return res
          .status(404)
          .json({ message: "Không tìm thấy cuộc trò chuyện" });

      found.pinnedFor = (found.pinnedFor || []).filter(
        (p) => String(p.user) !== String(userId)
      );
      await found.save();
      convo = await loadPopulatedConversation(convId);
    }

    try {
      if (io) {
        io.to(String(userId)).emit("conversation_unpinned", {
          conversationId: String(convId),
          pinnedFor: convo.pinnedFor || [],
          conversation: convo,
        });
      }
    } catch (e) {
      console.warn("[unpinConversation] socket emit failed", e);
    }

    return res.json({
      success: true,
      pinnedFor: convo.pinnedFor || [],
      conversation: convo,
    });
  } catch (err) {
    console.error("[unpinConversation] error:", err);
    return res.status(500).json({ message: err.message || "Server error" });
  }
};
