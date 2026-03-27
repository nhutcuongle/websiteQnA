// backend/controllers/adminQuestionController.js
import Question from "../models/Question.js";

// Lấy tất cả bài viết cho admin
export const getAllQuestions = async (req, res) => {
  try {
    const questions = await Question.find()
      .populate("author", "username") // ✅ Sửa tại đây
      .populate("hashtags", "name") // 👉 Thêm dòng này

      .sort({ createdAt: -1 });

    res.json(questions);
  } catch (error) {
    console.error("❌ Lỗi khi lấy danh sách bài viết (admin):", error);
    res.status(500).json({ error: "Lỗi khi lấy danh sách bài viết" });
  }
};

// Cập nhật bài viết (nội dung hoặc ẩn/hiện)
export const updateQuestion = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body; // { content, isHidden, images, ... }
    const updated = await Question.findByIdAndUpdate(id, updates, {
      new: true,
    });
    if (!updated)
      return res.status(404).json({ error: "Không tìm thấy bài viết" });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: "Lỗi khi cập nhật bài viết" });
  }
};

// Xóa bài viết
export const deleteQuestion = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Question.findByIdAndDelete(id);
    if (!deleted)
      return res.status(404).json({ error: "Không tìm thấy bài viết" });
    res.json({ message: "Đã xóa bài viết thành công" });
  } catch (error) {
    res.status(500).json({ error: "Lỗi khi xóa bài viết" });
  }
};
