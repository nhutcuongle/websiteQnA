import StreamComment from "../../models/StreamComment.js";
import { formatTime } from "../../utils/formatTime.js";

export const createStreamComment = async (req, res) => {
  try {
    const { streamId, text } = req.body;
    const userId = req.user.id;

    const comment = await StreamComment.create({
      stream: streamId,
      user: userId,
      text,
    });

    const populated = await comment.populate("user", "username avatar");

    // KHÔNG emit socket ở đây nữa
    return res.status(201).json(populated);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

export const getStreamComments = async (req, res) => {
  try {
    const { streamId, limit = 30 } = req.query;

    const comments = await StreamComment.find({ stream: streamId })
      .populate("user", "username avatar")
      .sort({ createdAt: 1 })
      .limit(Number(limit));

    const formatted = comments.map((c) => ({
      ...c.toObject(),
      timeAgo: formatTime(c.createdAt),
    }));

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

export const toggleLikeStreamComment = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const comment = await StreamComment.findById(id);
    if (!comment) return res.status(404).json({ message: "Comment không tồn tại" });

    const hasLiked = comment.likes.includes(userId);
    if (hasLiked) comment.likes.pull(userId);
    else comment.likes.push(userId);

    await comment.save();

    // KHÔNG emit socket ở đây nữa
    res.json({
      message: hasLiked ? "Đã bỏ tym." : "Đã tym.",
      isLiked: !hasLiked,
      likesCount: comment.likes.length,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

export const deleteStreamComment = async (req, res) => {
  try {
    const { id } = req.params;

    const comment = await StreamComment.findById(id);
    if (!comment) return res.status(404).json({ message: "Comment không tồn tại" });

    await StreamComment.findByIdAndDelete(id);

    // KHÔNG emit socket ở đây nữa
    res.json({ message: "Xóa comment thành công", commentId: comment._id });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};
