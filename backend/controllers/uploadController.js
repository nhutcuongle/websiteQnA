// backend/controllers/uploadController.js
export const uploadImage = (req, res) => {
  try {
    // With upload.single('file') multer sets req.file (not req.files)
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Không nhận được file upload" });
    }

    // CloudinaryStorage typically sets file.path or file.location or file.secure_url
    const file = req.file;
    const url = file.path || file.location || file.secure_url || file.url || null;

    if (!url) {
      console.warn("[uploadController] uploaded file but no url found on file object:", file);
      return res.status(500).json({ success: false, message: "Upload thành công nhưng không lấy được URL" });
    }

    return res.status(200).json({ success: true, url });
  } catch (err) {
    console.error("[uploadController] error:", err);
    return res.status(500).json({ success: false, message: "Lỗi khi upload ảnh.", error: err.message });
  }
};
