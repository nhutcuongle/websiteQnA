import FilteredWord from "../models/FilteredWord.js";

export const getFilteredWords = async (req, res) => {
  try {
    const { type } = req.query; 
    const filter = type ? { type } : {};
    const words = await FilteredWord.find(filter).sort({ word: 1 });
    res.status(200).json(words);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi lấy danh sách từ cấm.", error: err.message });
  }
};

export const addFilteredWord = async (req, res) => {
  try {
    const { word, type = "text" } = req.body;
    if (!word) return res.status(400).json({ message: "Thiếu từ cần thêm." });

    const newWord = await FilteredWord.create({ word, type });
    res.status(201).json({ message: "Đã thêm từ cấm.", word: newWord });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi thêm từ cấm.", error: err.message });
  }
};

export const deleteFilteredWord = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await FilteredWord.findByIdAndDelete(id);
    if (!deleted)
      return res.status(404).json({ message: "Không tìm thấy từ cấm để xoá." });

    res.status(200).json({ message: "Đã xoá từ cấm." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi xoá từ cấm.", error: err.message });
  }
};
