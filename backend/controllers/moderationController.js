import Question from "../models/Question.js";
import Answer from "../models/Answer.js";
import ModerationLog from "../models/ModerationLog.js";

const models = {
  question: Question,
  answer: Answer,
};

export const getPendingItems = async (req, res) => {
  try {
    const questions = await Question.find({ approved: false })
      .populate("author")
      .populate("hashtags", "name");

    const answers = await Answer.find({ approved: false }).populate("author");


    questions.forEach((q) => {
      console.log({
        title: q.title,
        hashtags: q.hashtags,
        hashtagsRaw: JSON.stringify(q.hashtags),
      });
    });

    res.status(200).json({ questions, answers });
  } catch (err) {
    console.error("❌ getPendingItems error:", err);
    res.status(500).json({
      message: "Lỗi khi lấy danh sách chưa duyệt.",
      error: err.message,
    });
  }
};

export const approveItem = async (req, res) => {
  const { targetType, targetId } = req.body;
  const Model = models[targetType];

  if (!Model) return res.status(400).json({ message: "Loại không hợp lệ." });

  try {
    const item = await Model.findByIdAndUpdate(
      targetId,
      { approved: true },
      { new: true }
    );
    if (!item)
      return res.status(404).json({ message: "Không tìm thấy nội dung." });

    await ModerationLog.create({
      moderator: req.user.id,
      targetType,
      targetId,
      action: "approve",
    });

    res.status(200).json({ message: "Duyệt thành công.", item });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi duyệt nội dung.", error: err.message });
  }
};

export const deleteItem = async (req, res) => {
  const { targetType, targetId, reason } = req.body;
  const Model = models[targetType];

  if (!Model) return res.status(400).json({ message: "Loại không hợp lệ." });

  try {
    const item = await Model.findByIdAndDelete(targetId);
    if (!item)
      return res.status(404).json({ message: "Không tìm thấy nội dung." });

    await ModerationLog.create({
      moderator: req.user.id,
      targetType,
      targetId,
      action: "delete",
      reason,
    });

    res.status(200).json({ message: "Đã xoá nội dung vi phạm." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi xoá nội dung.", error: err.message });
  }
};
