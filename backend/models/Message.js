import mongoose from "mongoose";

// --- Reaction (thả icon)
const ReactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    emoji: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false } // không cần _id cho từng reaction nhỏ
);

// --- Attachment
const AttachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String }, // image/png, video/mp4...
  },
  { _id: false }
);

// --- Message schema
const MessageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: { type: String, default: "" },

    // ⭐ Array of objects
    attachments: {
      type: [AttachmentSchema],
      default: [],
    },

    // ⭐ Reply feature
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    // ⭐ Forward feature
    forwardedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    // ⭐ Reaction feature
    reactions: {
      type: [ReactionSchema],
      default: [],
    },

    status: {
      type: String,
      enum: ["sent", "delivered", "read"],
      default: "sent",
    },

    createdAt: { type: Date, default: Date.now },

    // ⭐ Recall
    isRecalled: { type: Boolean, default: false },

    // ⭐ Delete local
    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // ⭐ Edit
    edited: { type: Boolean, default: false },

    // === PINNED fields (mới) ===
    pinned: { type: Boolean, default: false },
    pinnedAt: { type: Date, default: null },
    pinnedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    // disable auto _id for subdocuments already handled above, keep timestamps false
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
  }
);

// Tối ưu tốc độ load tin nhắn
MessageSchema.index({ conversation: 1, createdAt: 1 });

// Index hỗ trợ truy vấn tin nhắn đã ghim theo conversation (tối ưu truy vấn "list pinned")
MessageSchema.index({ conversation: 1, pinned: -1, pinnedAt: -1 });

// Safety: ensure arrays are arrays (defensive) before save
MessageSchema.pre("save", function (next) {
  if (!Array.isArray(this.attachments)) this.attachments = [];
  if (!Array.isArray(this.reactions)) this.reactions = [];
  if (!Array.isArray(this.deletedFor)) this.deletedFor = [];
  next();
});

// Optional: helper virtual for a simple client-friendly id (string)
MessageSchema.virtual("id").get(function () {
  return this._id?.toString?.();
});

// Transform output: convert ObjectId to string for common fields (handy for logs / client)
function convertObjectIds(doc, ret) {
  if (ret._id) ret._id = ret._id.toString();
  if (ret.conversation) ret.conversation = ret.conversation.toString();
  if (ret.sender) ret.sender = typeof ret.sender === "object" && ret.sender._id ? ret.sender : ret.sender;
  // convert reaction user ids if present
  if (Array.isArray(ret.reactions)) {
    ret.reactions = ret.reactions.map((r) => {
      try {
        return { ...r, user: r.user ? (r.user._id ? r.user : String(r.user)) : r.user };
      } catch {
        return r;
      }
    });
  }
  // pinnedBy -> convert to string if present
  if (ret.pinnedBy) {
    try {
      ret.pinnedBy = ret.pinnedBy._id ? ret.pinnedBy : String(ret.pinnedBy);
    } catch {
      // noop
    }
  }
  return ret;
}

MessageSchema.options.toJSON.transform = convertObjectIds;
MessageSchema.options.toObject.transform = convertObjectIds;

export default mongoose.model("Message", MessageSchema);
