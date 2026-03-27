import Hashtag from "../models/Hashtag.js";

export const getAllHashtags = async (req, res) => {
  try {
    const hashtags = await Hashtag.find().sort({ usedCount: -1 });
    res.json(hashtags);
  } catch {
    res.status(500).json({ message: "Lỗi khi lấy hashtag" });
  }
};

export const searchHashtags = async (req, res) => {
  try {
    const q = req.query.q || "";
    const hashtags = await Hashtag.find({
      name: { $regex: q, $options: "i" }
    }).limit(10);
    res.json(hashtags);
  } catch {
    res.status(500).json({ message: "Lỗi khi tìm kiếm hashtag" });
  }
};

export const createHashtag = async (req, res) => {
  try {
    const { name } = req.body;
    const exists = await Hashtag.findOne({ name: name.toLowerCase() });
    if (exists) return res.status(400).json({ message: "Hashtag đã tồn tại" });

    const newHashtag = new Hashtag({ name });
    await newHashtag.save();
    res.status(201).json(newHashtag);
  } catch {
    res.status(500).json({ message: "Lỗi khi tạo hashtag" });
  }
};

export const updateHashtag = async (req, res) => {
  try {
    const updated = await Hashtag.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    res.json(updated);
  } catch {
    res.status(500).json({ message: "Lỗi khi cập nhật hashtag" });
  }
};

export const deleteHashtag = async (req, res) => {
  try {
    await Hashtag.findByIdAndDelete(req.params.id);
    res.json({ message: "Đã xoá hashtag" });
  } catch {
    res.status(500).json({ message: "Lỗi khi xoá hashtag" });
  }
};
