import Comment from "../models/Comment.js";
import Video from "../models/Video.js";
import { formatTime } from "../utils/formatTime.js";
import Reply from "../models/Reply.js";


export const createComment = async (req, res) => {
  try {
    const { videoId } = req.params;
    const { text } = req.body;
    const userId = req.user.id;
    const io = req.app.get("io");

    const comment = await Comment.create({
      video: videoId,
      user: userId,
      text,
    });
    const populated = await comment.populate("user", "username avatar");

    // Emit bình luận mới
    io.to(`video_${videoId}`).emit("new_comment", populated);

    // 🔹 Tính tổng comment + reply và emit cho tất cả client
    const comments = await Comment.find({ video: videoId });
    const totalReplies = comments.reduce((acc, c) => acc + (c.replyCount || 0), 0);
    io.to(`video_${videoId}`).emit("updateCommentsCount", {
      totalComments: comments.length + totalReplies,
    });

    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
export const getCommentsByVideo = async (req, res) => {
  try {
    const { videoId } = req.params;

    const comments = await Comment.find({ video: videoId })
      .populate("user", "username avatar")
      .sort({ createdAt: -1 });

    // Thêm trường timeAgo
    const formatted = comments.map((c) => ({
      ...c.toObject(),
      timeAgo: formatTime(c.createdAt),
    }));

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// 🟢 Tym / Bỏ tym bình luận (có realtime)
export const toggleLikeComment = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const io = req.app.get("io");

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ message: "Không tìm thấy bình luận." });
    }

    const hasLiked = comment.likes.includes(userId);

    if (hasLiked) {
      comment.likes.pull(userId);
    } else {
      comment.likes.push(userId);
    }

    await comment.save();

    // ✅ Emit realtime đến người đang ở video tương ứng
    io.to(`video_${comment.video.toString()}`).emit("comment_liked", {
      commentId: comment._id,
      userId, // ✅ thêm dòng này
      isLiked: !hasLiked, // ✅ để biết là tym hay bỏ tym
      likesCount: comment.likes.length,
    });

    res.json({
      message: hasLiked ? "Đã bỏ tym." : "Đã tym.",
      isLiked: !hasLiked,
      likesCount: comment.likes.length,
    });
  } catch (err) {
    console.error("Lỗi toggle like:", err);
    res.status(500).json({ message: "Lỗi server khi tym bình luận." });
  }
};
export const deleteComment = async (req, res) => {
  try {
    const { id } = req.params; // commentId
    const userId = req.user.id;
    const io = req.app.get("io");

    const comment = await Comment.findById(id);
    if (!comment)
      return res.status(404).json({ message: "Không tìm thấy comment." });

    // Chỉ cho phép user tạo comment mới xóa
    if (comment.user.toString() !== userId)
      return res.status(403).json({ message: "Không có quyền xóa bình luận này." });

    // Xóa tất cả reply liên quan
    await Reply.deleteMany({ comment: comment._id });

    // Xóa comment
    await Comment.findByIdAndDelete(comment._id);

    // Emit realtime
    io.to(`video_${comment.video.toString()}`).emit("comment_deleted", { commentId: comment._id });

    res.json({ message: "Xóa comment thành công", commentId: comment._id });
  } catch (err) {
    console.error("deleteComment error:", err);
    res.status(500).json({ message: "Lỗi server khi xóa comment." });
  }
};
