import mongoose from "mongoose";

const ConversationSchema = new mongoose.Schema(
  {
    // participants có thể >2 cho group
    participants: [
      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ],

    // group metadata
    isGroup: { type: Boolean, default: false },
    name: { type: String, default: null }, // tên group (nếu isGroup)
    avatar: { type: String, default: null }, // ảnh nhóm (optional)
    admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // quản trị viên group

    // last message info (ngắn gọn)
    lastMessage: {
      text: String,
      sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      createdAt: Date,
    },

    status: {
      type: String,
      enum: ["active", "pending", "rejected"],
      default: "active",
    },

    // nếu pending, xác định ai là recipient (người nhận yêu cầu)
    requestedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    unreadCounts: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        count: { type: Number, default: 0 },
      },
    ],

    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    /**
     * pinnedFor: lưu thông tin ghim cuộc trò chuyện theo user
     * structure: [{ user: ObjectId, pinnedAt: Date }]
     */
    pinnedFor: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        pinnedAt: { type: Date, default: Date.now },
      },
    ],

    /**
     * nicknames:
     * Lưu các biệt danh do một participant (setter) đặt cho participant khác (target).
     * Mục tiêu: biệt danh **chỉ hiển thị cho người đặt (setter)**.
     *
     * Mỗi entry:
     * {
     *   setter: ObjectId, // người đặt nickname
     *   target: ObjectId, // người được đặt nickname
     *   nickname: String  // giá trị biệt danh (null hoặc '' để xoá)
     * }
     */
    nicknames: [
      {
        setter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        target: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        nickname: { type: String, default: null },
      },
    ],

    // cho các metadata tùy chọn (mở rộng sau này)
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// index để truy vấn nhanh pinnedFor theo user
ConversationSchema.index({ "pinnedFor.user": 1 });

// index để truy vấn nickname của một setter cho một target (tăng tốc lookup)
ConversationSchema.index({ "nicknames.setter": 1, "nicknames.target": 1 });

// export model
export default mongoose.model("Conversation", ConversationSchema);
