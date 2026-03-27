import Reply from "../models/Reply.js";
import Comment from "../models/Comment.js";
import { formatTime } from "../utils/formatTime.js";

export const createReply = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { text, replyTo } = req.body;
    const userId = req.user.id;
    const io = req.app.get("io");

    // Tạo reply mới
    const reply = await Reply.create({
      comment: commentId,
      user: userId,
      text,
      replyTo: replyTo || null,
    });

    // Tăng replyCount trong comment
    const comment = await Comment.findByIdAndUpdate(commentId, { $inc: { replyCount: 1 } }, { new: true });

    // Populate
    await reply.populate("user", "username avatar");
    if (reply.replyTo) {
      await reply.populate("replyTo", "username");
    }

    // Emit reply mới
    io.emit("new_reply", reply);

    // 🔹 Tính tổng comment + reply và emit cho tất cả client
    const comments = await Comment.find({ video: comment.video });
    const totalReplies = comments.reduce((acc, c) => acc + (c.replyCount || 0), 0);
    io.to(`video_${comment.video.toString()}`).emit("updateCommentsCount", {
      totalComments: comments.length + totalReplies,
    });

    res.status(201).json(reply);
  } catch (err) {
    console.error("createReply error:", err);
    res.status(500).json({ message: err.message });
  }
};

export const getRepliesByComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const replies = await Reply.find({ comment: commentId })
      .populate("user", "username avatar")
      .populate("replyTo", "username")
      .sort({ createdAt: 1 });

    // Thêm timeAgo
    const formatted = replies.map(r => ({
      ...r.toObject(),
      timeAgo: formatTime(r.createdAt)
    }));

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const toggleLikeReply = async (req, res) => {
  try {
    const { id } = req.params; // replyId
    const userId = req.user.id;
    const io = req.app.get("io");

    const reply = await Reply.findById(id);
    if (!reply)
      return res.status(404).json({ message: "Không tìm thấy reply." });

    const hasLiked = reply.likes.includes(userId);
    if (hasLiked) reply.likes.pull(userId);
    else reply.likes.push(userId);

    await reply.save();

    // Emit cho tất cả client đang xem reply này
    io.emit("reply_liked", {
      replyId: reply._id,
      userId,
      isLiked: !hasLiked,
      likesCount: reply.likes.length,
    });

    res.json({
      message: hasLiked ? "Đã bỏ tym reply." : "Đã tym reply.",
      isLiked: !hasLiked,
      likesCount: reply.likes.length,
    });
  } catch (err) {
    console.error("Lỗi toggle like reply:", err);
    res.status(500).json({ message: "Lỗi server khi tym reply." });
  }
};
export const deleteReply = async (req, res) => {
  try {
    const { id } = req.params; // replyId
    const userId = req.user.id;
    const io = req.app.get("io");

    const reply = await Reply.findById(id);
    if (!reply) return res.status(404).json({ message: "Reply không tồn tại." });

    // Không cho xóa nếu không phải owner
    if (reply.user.toString() !== userId)
      return res.status(403).json({ message: "Bạn không có quyền xóa reply này." });

    // Lấy comment để giảm replyCount và cập nhật totalComments
    const comment = await Comment.findById(reply.comment);

    // Xóa reply
    await reply.deleteOne();

    // Giảm replyCount trong comment
    await Comment.findByIdAndUpdate(reply.comment, {
      $inc: { replyCount: -1 },
    });

    // Emit realtime xóa reply
    io.emit("delete_reply", { replyId: id, commentId: reply.comment });

    // 🔹 Tính lại tổng comment + reply của video
    const comments = await Comment.find({ video: comment.video });
    const totalReplies = comments.reduce((acc, c) => acc + (c.replyCount || 0), 0);

    io.to(`video_${comment.video.toString()}`).emit("updateCommentsCount", {
      totalComments: comments.length + totalReplies,
    });

    res.json({ message: "Đã xóa reply thành công." });
  } catch (err) {
    console.error("deleteReply error:", err);
    res.status(500).json({ message: "Lỗi server khi xóa reply." });
  }
};
