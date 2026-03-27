import Hashtag from "../models/Hashtag.js";
import Question from "../models/Question.js";

export const getAllHashtags = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = search ? { name: { $regex: search, $options: "i" } } : {};

    const hashtags = await Hashtag.find(filter).sort({ createdAt: -1 });

    const result = await Promise.all(
      hashtags.map(async (tag) => {
        const questionCount = await Question.countDocuments({
          hashtags: tag._id,
        });
        return {
          _id: tag._id,
          name: tag.name,
          createdAt: tag.createdAt,
          questionCount,
        };
      })
    );

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy danh sách hashtag" });
  }
};

export const updateHashtag = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    const hashtag = await Hashtag.findById(id);
    if (!hashtag)
      return res.status(404).json({ message: "Hashtag không tồn tại" });

    hashtag.name = name;
    await hashtag.save();

    res.json({ message: "Cập nhật hashtag thành công" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi cập nhật hashtag" });
  }
};

export const deleteHashtag = async (req, res) => {
  try {
    const { id } = req.params;

    const hashtag = await Hashtag.findById(id);
    if (!hashtag)
      return res.status(404).json({ message: "Hashtag không tồn tại" });

    await Hashtag.findByIdAndDelete(id);

    // Gỡ bỏ khỏi các bài viết sử dụng
    await Question.updateMany({ hashtags: id }, { $pull: { hashtags: id } });

    res.json({ message: "Xoá hashtag thành công" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi xoá hashtag" });
  }
};

export const searchHashtags = async (req, res) => {
  try {
    const { keyword } = req.query;

    if (!keyword || keyword.trim() === "") {
      return res
        .status(400)
        .json({ message: "Từ khoá tìm kiếm không hợp lệ." });
    }

    const hashtags = await Hashtag.find({
      name: { $regex: keyword, $options: "i" },
    }).sort({ createdAt: -1 });

    const result = await Promise.all(
      hashtags.map(async (tag) => {
        const questionCount = await Question.countDocuments({
          hashtags: tag._id,
        });
        return {
          _id: tag._id,
          name: tag.name,
          createdAt: tag.createdAt,
          questionCount,
        };
      })
    );

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi tìm kiếm hashtag." });
  }
};
export const getQuestionsByHashtag = async (req, res) => {
  try {
    const { id } = req.params;
    const questions = await Question.find({ hashtags: id })

      .select("_id title author createdAt")
      .populate("author", "fullName avatar")

      .sort({ createdAt: -1 });

    res.json(questions);
  } catch (err) {
    console.error("❌ Lỗi lấy bài viết theo hashtag:", err);
    res.status(500).json({ message: "Lỗi khi lấy bài viết theo hashtag" });
  }
};

export const bulkDeleteHashtags = async (req, res) => {
  try {
    const { ids } = req.body; // Expect: { ids: [id1, id2, ...] }

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "Danh sách ID không hợp lệ" });
    }

    // Xoá các hashtag khỏi bảng Hashtag
    const result = await Hashtag.deleteMany({ _id: { $in: ids } });

    // Gỡ hashtag ra khỏi các bài viết
    await Question.updateMany(
      { hashtags: { $in: ids } },
      { $pull: { hashtags: { $in: ids } } }
    );

    res.json({ message: `Đã xoá ${result.deletedCount} hashtag` });
  } catch (error) {
    console.error("❌ Lỗi khi xoá hàng loạt hashtag:", error);
    res.status(500).json({ error: "Lỗi server khi xoá hàng loạt hashtag" });
  }
};
