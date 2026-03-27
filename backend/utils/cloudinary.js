// backend/utils/cloudinary.js
import dotenv from "dotenv";
dotenv.config();

import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUD_KEY || process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUD_SECRET || process.env.CLOUDINARY_API_SECRET,
});

/**
 * Một storage chung thông minh:
 * - Nếu file là video (mimetype bắt đầu bằng "video") -> lưu vào folder "qna-videos" với resource_type: "video"
 * - Nếu file là audio -> lưu vào folder "qna-audio" với resource_type: "raw"
 * - Nếu file là ảnh -> lưu vào folder "qna-images" với resource_type: "image"
 */
const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    const mimetype = file?.mimetype || "";
    const isVideo = mimetype.startsWith("video");
    const isAudio = mimetype.startsWith("audio");
    const folder = isVideo ? "qna-videos" : isAudio ? "qna-audio" : "qna-images";

    // resource_type: cho video là "video", audio dùng "raw" (Cloudinary lưu file binary),
    // ảnh dùng "image".
    const resource_type = isVideo ? "video" : isAudio ? "raw" : "image";

    const params = {
      folder,
      resource_type,
      public_id: `${Date.now()}-${(file.originalname || "").replace(/\s+/g, "-")}`,
    };

    if (!isVideo && !isAudio) {
      // Ảnh: tối ưu chất lượng, cho phép fetch_format (webp khi phù hợp)
      params.transformation = [{ quality: "auto", fetch_format: "auto" }];
    } else if (isVideo) {
      // Video: tối ưu chất lượng
      params.transformation = [{ quality: "auto" }];
    } else if (isAudio) {
      // Audio: không cần transformation
    }

    return params;
  },
});

/**
 * Nếu muốn storage riêng cho video, vẫn giữ videoStorage (tuỳ chọn).
 */
const videoStorage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => ({
    folder: "qna-videos",
    resource_type: "video",
    public_id: `${Date.now()}-${(file.originalname || "").replace(/\s+/g, "-")}`,
    transformation: [{ quality: "auto" }],
  }),
});

export { cloudinary, storage, videoStorage };
