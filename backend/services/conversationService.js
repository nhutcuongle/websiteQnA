// backend/services/conversationService.js
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Follow from "../models/Follow.js";
import mongoose from "mongoose";

// ======================
// CHECK MUTUAL FOLLOW
// ======================
export async function isMutualFollow(userA, userB) {
  const a = new mongoose.Types.ObjectId(userA);
  const b = new mongoose.Types.ObjectId(userB);

  const ab = await Follow.findOne({ follower: a, following: b });
  const ba = await Follow.findOne({ follower: b, following: a });

  return !!(ab && ba);
}

// ======================
// CREATE GROUP CONVERSATION (EXPORT NAME: createGroup)
// ======================
/**
 * createGroup({ creatorId, name, participantIds = [], avatar = null, io = null })
 * - participantIds: array of ids (can include creator; function will dedupe)
 * - returns populated conversation
 */
export async function createGroup({ creatorId, name, participantIds = [], avatar = null, io = null }) {
  // normalize + dedupe ids
  const creator = new mongoose.Types.ObjectId(creatorId);
  const set = new Set((participantIds || []).map((p) => String(p)));
  set.add(String(creator));
  const participants = Array.from(set).map((id) => new mongoose.Types.ObjectId(id));

  // Build unreadCounts
  const unreadCounts = participants.map((p) => ({ user: p, count: 0 }));

  const convo = await Conversation.create({
    participants,
    isGroup: true,
    name: name || null,
    avatar: avatar || null,
    admins: [creator],
    unreadCounts,
    deletedFor: [],
    pinnedFor: [],
    status: "active",
    requestedTo: null,
    metadata: {},
  });

  // populate before returning
  const populated = await Conversation.findById(convo._id)
    .populate("participants", "username avatar identifier")
    .populate("admins", "username avatar identifier")
    .populate("lastMessage.sender", "username avatar identifier")
    .lean()
    .exec();

  // Emit to each participant's personal room that a new conversation was created
  try {
    if (io && Array.isArray(populated?.participants)) {
      populated.participants.forEach((p) => {
        const uid = String(p._id || p);
        try {
          io.to(uid).emit("conversation_created", { conversation: populated, conversationId: String(populated._id) });
        } catch (e) {
          // per-user emit shouldn't break creation
        }
      });
    }
  } catch (e) {
    console.warn("[createGroup] socket emit failed", e);
  }

  return populated;
}

// ======================
// CREATE OR SEND MESSAGE
// ======================
export async function createOrSendMessage({ senderId, recipientId, text, io }) {
  const participants = [
    new mongoose.Types.ObjectId(senderId),
    new mongoose.Types.ObjectId(recipientId),
  ];

  let conversation = await Conversation.findOne({
    participants: { $all: participants },
    status: { $ne: "rejected" },
  });

  // If only opening chat (no text) do not create conversation
  if (!text?.trim()) {
    return { conversation: conversation || null, message: null };
  }

  // create if needed
  if (!conversation) {
    const mutual = await isMutualFollow(senderId, recipientId);

    conversation = await Conversation.create({
      participants,
      status: mutual ? "active" : "pending",
      requestedTo: mutual ? null : recipientId,
      unreadCounts: [
        { user: senderId, count: 0 },
        { user: recipientId, count: 0 },
      ],
      deletedFor: [],
      pinnedFor: [],
    });
  }

  // restore if sender had soft-deleted
  conversation.deletedFor = conversation.deletedFor.filter(
    (u) => String(u) !== String(senderId)
  );

  const message = await Message.create({
    conversation: conversation._id,
    sender: senderId,
    text,
  });

  conversation.lastMessage = {
    text,
    sender: senderId,
    createdAt: message.createdAt,
  };

  conversation.unreadCounts = conversation.unreadCounts.map((u) =>
    String(u.user) === String(recipientId)
      ? { user: u.user, count: (u.count || 0) + 1 }
      : u
  );

  await conversation.save();

  try {
    // emit to recipient personal room
    io?.to(String(recipientId)).emit("new_message", {
      conversationId: conversation._id,
      message,
    });

    // also emit to conv room (conv-<id>) so any joined sockets get it
    const convRoom = `conv-${conversation._id}`;
    io?.to(convRoom).emit("new_message", { conversationId: conversation._id, message });
  } catch (e) {
    console.warn("[createOrSendMessage emit failed]", e);
  }

  const populated = await Conversation.findById(conversation._id)
    .populate("participants", "username avatar identifier")
    .populate("lastMessage.sender", "username avatar identifier");

  return { conversation: populated, message };
}

// ======================
// GET USER CONVERSATIONS
// ======================
export async function getUserConversations({ userId, box = "main" }) {
  const uid = new mongoose.Types.ObjectId(userId);

  let filter = {
    participants: { $in: [uid] },
    deletedFor: { $ne: uid },
  };

  if (box === "main") {
    filter.$or = [
      { status: "active" },
      { status: "pending", requestedTo: { $ne: uid } },
    ];
  } else if (box === "requests") {
    filter = { status: "pending", requestedTo: uid };
  }

  const conversations = await Conversation.find(filter)
    .populate("participants", "username avatar identifier")
    .populate("admins", "username avatar identifier")
    .populate("lastMessage.sender", "username avatar identifier")
    .sort({ updatedAt: -1 });

  return conversations;
}

// ======================
// ACCEPT / REJECT REQUEST
// ======================
export async function acceptConversationRequest({ conversationId, userId, io }) {
  const convo = await Conversation.findById(conversationId);
  if (!convo || String(convo.requestedTo) !== String(userId)) return null;

  convo.status = "active";
  convo.requestedTo = null;
  convo.deletedFor = convo.deletedFor.filter((u) => String(u) !== String(userId));
  await convo.save();

  convo.participants.forEach((p) => {
    if (String(p) !== String(userId)) {
      io?.to(String(p)).emit("request_accepted", { conversationId });
    }
  });

  return convo;
}

export async function rejectConversationRequest({ conversationId, userId, io }) {
  const convo = await Conversation.findById(conversationId);
  if (!convo || String(convo.requestedTo) !== String(userId)) return null;

  convo.status = "rejected";
  await convo.save();

  convo.participants.forEach((p) => {
    if (String(p) !== String(userId)) {
      io?.to(String(p)).emit("request_rejected", { conversationId });
    }
  });

  return convo;
}

// ======================
// DELETE CONVERSATION
// ======================
export async function deleteConversation({ conversationId, userId }) {
  const convo = await Conversation.findById(conversationId);
  if (!convo) throw new Error("Không tìm thấy conversation");

  if (!convo.deletedFor.map(String).includes(String(userId))) {
    convo.deletedFor.push(userId);
    await convo.save();
  }

  const allDeleted = convo.participants.every((p) =>
    convo.deletedFor.map(String).includes(String(p))
  );

  if (allDeleted) {
    await Conversation.findByIdAndDelete(conversationId);
  }

  return { success: true };
}

// ======================
// PIN / UNPIN (PER USER)
// ======================
export async function pinConversation({ conversationId, userId }) {
  const convo = await Conversation.findById(conversationId);
  if (!convo) throw new Error("Không tìm thấy cuộc trò chuyện");

  if (!Array.isArray(convo.pinnedFor)) convo.pinnedFor = [];

  const pinEntry = convo.pinnedFor.find((p) => String(p.user) === String(userId));

  if (pinEntry) {
    pinEntry.pinnedAt = new Date();
  } else {
    convo.pinnedFor.push({ user: userId, pinnedAt: new Date() });
  }

  await convo.save();
  return convo;
}

export async function unpinConversation({ conversationId, userId }) {
  const convo = await Conversation.findById(conversationId);
  if (!convo) throw new Error("Không tìm thấy cuộc trò chuyện");

  convo.pinnedFor = (convo.pinnedFor || []).filter(
    (p) => String(p.user) !== String(userId)
  );

  await convo.save();
  return convo;
}
