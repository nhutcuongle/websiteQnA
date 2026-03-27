import Video from "../models/Video.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import {
  createVideo,
  getTrendingVideos,
  getRandomVideos,
  deleteVideoFromCloudinary,
} from "../services/videoService.js";

// 🆙 Upload video
export const uploadVideo = async (req, res) => {
  try {
    if (!req.file?.path)
      return res.status(400).json({ message: "Chưa có file video." });

    const { description } = req.body;
    const newVideo = await createVideo(
      req.user._id,
      description,
      req.file.path
    );
    res.status(201).json({ success: true, video: newVideo });
  } catch (err) {
    res.status(500).json({ message: "Lỗi upload video.", error: err.message });
  }
};

// 🧩 Lấy danh sách video (trending + random)
export const getVideoFeed = async (req, res) => {
  try {
    const videos = await Video.aggregate([
      // 1️⃣ Chỉ lấy video hợp lệ
      {
        $match: {
          videoUrl: { $exists: true, $ne: "" },
          hiddenBy: { $ne: req.user._id }, // loại video user đã ẩn
        },
      },

      // 2️⃣ Tính điểm chất lượng video
      {
        $addFields: {
          score: {
            $add: [
              { $ifNull: ["$views", 0] },
              { $size: { $ifNull: ["$likes", []] } },
            ],
          },
        },
      },

      // 3️⃣ Ưu tiên video tốt
      { $sort: { score: -1 } },

      // 4️⃣ Random trong nhóm video tốt
      { $sample: { size: 20 } },

      // 5️⃣ Join user
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },

      // 6️⃣ Dữ liệu trả về gọn gàng
      {
        $project: {
          videoUrl: 1,
          description: 1,
          likes: 1,
          commentsCount: 1,
          views: 1,
          user: {
            _id: "$user._id",
            username: "$user.username",
            avatar: "$user.avatar",
            identifier: "$user.identifier",
          },
        },
      },
    ]);

    // fallback avatar
    videos.forEach((v) => {
      if (!v.user.avatar) {
        v.user.avatar = "https://www.gravatar.com/avatar?d=mp";
      }
    });

    res.json({ videos });
  } catch (err) {
    console.error("❌ getVideoFeed error:", err);
    res.status(500).json({ message: "Lỗi tải video.", error: err.message });
  }
};

export const likeVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id).populate("user");
    if (!video)
      return res.status(404).json({ message: "Không tìm thấy video." });

    const userId = req.user._id.toString();
    const hasLiked = video.likes.some((id) => id.toString() === userId);
    const io = req.app.get("io");
    const liker = await User.findById(userId);

    if (hasLiked) {
      // 👎 Unlike
      video.likes.pull(userId);
      await video.save();
      await video.user.updateOne({ $inc: { likesCount: -1 } });
    } else {
      // ❤️ Like
      video.likes.push(userId);
      await video.save();
      await video.user.updateOne({ $inc: { likesCount: 1 } });

      if (video.user._id.toString() !== userId) {
        const newNotification = await Notification.create({
          user: video.user._id,
          message: `${liker.identifier} đã thích video của bạn.`,
          link: `/video/${video._id}`,
        });

        // 📡 Emit realtime tới chủ video (đồng bộ với client)
        io.to(video.user._id.toString()).emit("video_liked", {
          message: newNotification.message,
          link: newNotification.link,
          createdAt: newNotification.createdAt,
          read: false,
        });
      }
    }

    // 🎯 Emit realtime cập nhật tổng likesCount (cho tất cả người xem video)
    const totalLikes = video.likes.length;
    io.to(`video_${video._id.toString()}`).emit("updateLikesCount", {
      likesCount: totalLikes,
    });

    res.json({
      liked: !hasLiked,
      likesCount: totalLikes,
    });
  } catch (err) {
    console.error("❌ Lỗi trong likeVideo:", err);
    res
      .status(500)
      .json({ message: "Lỗi khi like video.", error: err.message });
  }
};

// 🗑️ Xóa video
export const deleteVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video)
      return res.status(404).json({ message: "Không tìm thấy video." });
    if (video.user.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Không có quyền xóa video này." });

    await deleteVideoFromCloudinary(video.videoUrl);
    await video.deleteOne();

    res.json({ success: true, message: "Đã xóa video thành công." });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi xóa video.", error: err.message });
  }
};

export const getVideosByUserIdentifier = async (req, res) => {
  try {
    const { identifier } = req.params;
    const viewerId = req.user?._id; // có thể null nếu public

    const owner = await User.findOne({ identifier }).select(
      "_id username avatar identifier"
    );
    if (!owner) {
      return res.status(404).json({ message: "Không tìm thấy người dùng." });
    }

    const isOwner = viewerId && owner._id.toString() === viewerId.toString();

    const query = {
      user: owner._id,
    };

    // 🔐 Nếu KHÔNG phải chủ → loại video hidden
    if (!isOwner) {
      query.hiddenBy = { $ne: owner._id };
    }

    // 🔐 Nếu là chủ → tab "Video đã đăng" cũng KHÔNG lấy hidden
    if (isOwner) {
      query.hiddenBy = { $ne: owner._id };
    }

    const videos = await Video.find(query)
      .sort({ createdAt: -1 })
      .select("videoUrl description likes views createdAt")
      .populate("user", "username avatar identifier");

    res.json({ videos });
  } catch (err) {
    console.error("❌ getVideosByUserIdentifier:", err);
    res.status(500).json({ message: "Lỗi tải video người dùng." });
  }
};

// controllers/videoController.js
export const toggleHideVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video)
      return res.status(404).json({ message: "Không tìm thấy video." });

    const userId = req.user._id.toString();
    const isHidden = video.hiddenBy.some((id) => id.toString() === userId);

    if (isHidden) {
      // 👁️‍🗨️ Bỏ ẩn
      video.hiddenBy.pull(userId);
    } else {
      // 🚫 Ẩn
      video.hiddenBy.push(userId);
    }

    await video.save();

    res.json({
      hidden: !isHidden,
      message: isHidden ? "Đã bỏ ẩn video." : "Đã ẩn video.",
    });
  } catch (err) {
    res.status(500).json({ message: "Lỗi ẩn video.", error: err.message });
  }
};
export const getHiddenVideos = async (req, res) => {
  try {
    const userId = req.user._id;

    const videos = await Video.find({
      hiddenBy: userId,
    })
      .sort({ createdAt: -1 })
      .select("videoUrl description likes views createdAt")
      .populate("user", "username avatar identifier");

    res.json({ videos });
  } catch (err) {
    console.error("❌ getHiddenVideos:", err);
    res.status(500).json({ message: "Lỗi tải video đã ẩn." });
  }
};
