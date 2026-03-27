import SavedQuestion from "../models/SavedQuestion.js";

export const saveQuestion = async (req, res) => {
  const { questionId } = req.body;
  try {
    const exists = await SavedQuestion.findOne({
      user: req.user.id,
      question: questionId,
    });
    if (exists)
      return res.status(400).json({ message: "Bạn đã lưu bài viết này rồi." });

    const saved = new SavedQuestion({
      user: req.user.id,
      question: questionId,
    });

    await saved.save();
    res.status(200).json({ message: "Đã lưu bài viết." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi lưu bài viết.", error: err.message });
  }
};

export const unsaveQuestion = async (req, res) => {
  const { questionId } = req.body;
  try {
    await SavedQuestion.findOneAndDelete({
      user: req.user.id,
      question: questionId,
    });
    res.status(200).json({ message: "Đã bỏ lưu bài viết." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi bỏ lưu bài viết.", error: err.message });
  }
};

export const getSavedQuestions = async (req, res) => {
  try {
    const saved = await SavedQuestion.find({ user: req.user.id }).populate({
      path: "question",
      populate: [
        { path: "author", select: "username avatar" },
        { path: "hashtags", select: "name" },
      ],
    });
    const questions = saved
      .map((item) => item.question)
      .filter(Boolean)
      .map((q) => ({
        ...q.toObject(),
        savedByUser: true,
      }));

    res.status(200).json(questions);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi lấy bài viết đã lưu.", error: err.message });
  }
};
export const getSavedQuestionsByUserId = async (req, res) => {
  try {
    const userId = req.params.userId;
    const saved = await SavedQuestion.find({ user: userId }).populate({
      path: "question",
      populate: [
        { path: "author", select: "username avatar" },
        { path: "hashtags", select: "name" },
      ],
    });

    const questions = saved
      .map((item) => item.question)
      .filter(Boolean)
      .map((q) => ({
        ...q.toObject(),
        savedByUser: req.user.id.toString() === userId,
        // ✅ chỉ đánh dấu nếu là chính mình
      }));

    res.status(200).json(questions);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi lấy bài viết đã lưu.", error: err.message });
  }
};
