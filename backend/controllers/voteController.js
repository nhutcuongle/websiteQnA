import Question from "../models/Question.js";
import Answer from "../models/Answer.js";
import Vote from "../models/Vote.js";
import Notification from "../models/Notification.js"; // nếu bạn có model này

export const vote = async (req, res) => {
  const { targetId, targetType, voteType } = req.body;
  const userId = req.user._id;

  if (!["question", "answer"].includes(targetType) || !["up", "down"].includes(voteType)) {
    return res.status(400).json({ message: "Tham số không hợp lệ." });
  }

  try {
    const existingVote = await Vote.findOne({ targetId, targetType, user: userId });

    let action = "create"; // mặc định là tạo mới

    if (existingVote) {
      if (existingVote.voteType === voteType) {
        // Nếu đã vote cùng loại -> gỡ vote
        await Vote.deleteOne({ _id: existingVote._id });
        action = "removed";
      } else {
        // Nếu vote loại khác -> cập nhật
        existingVote.voteType = voteType;
        await existingVote.save();
        action = "switched";
      }
    } else {
      await Vote.create({ targetId, targetType, user: userId, voteType });
    }

    // Đếm lại số lượng vote
    const upvotes = await Vote.countDocuments({ targetId, targetType, voteType: "up" });
    const downvotes = await Vote.countDocuments({ targetId, targetType, voteType: "down" });

    // Gửi thông báo nếu cần
    let targetOwner = null;
    let message = "";
    let link = "/";

    if (targetType === "question") {
      const question = await Question.findById(targetId).populate("author", "_id username");
      if (question) {
        targetOwner = question.author?._id?.toString();
        message = `${req.user.username || "Một người dùng"} đã ${voteType === "up" ? "thích" : "ghét"} bài viết của bạn: "${question.title}"`;
        link = `/questions/${question._id}`;
      }
    } else if (targetType === "answer") {
      const answer = await Answer.findById(targetId).populate("author", "_id username");
      if (answer) {
        targetOwner = answer.author?._id?.toString();
        message = `${req.user.username || "Một người dùng"} đã ${voteType === "up" ? "upvote" : "downvote"} câu trả lời của bạn.`;
        link = `/questions/${answer.question}`;
      }
    }

    if (targetOwner && targetOwner !== userId && action !== "removed") {
      const io = req.app.get("io");

      io.to(targetOwner).emit("vote_notification", { message, link });

      await Notification.create({
        user: targetOwner,
        message,
        link,
        read: false,
      });
    }

    res.status(200).json({
      message: "Xử lý vote thành công",
      upvotes,
      downvotes,
      action,
    });
  } catch (error) {
    console.error("Lỗi khi vote:", error);
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
};
