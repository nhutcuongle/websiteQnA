import Video from "../models/Video.js";
import { cloudinary } from "../utils/cloudinary.js";

export const createVideo = async (userId, description, filePath) => {
  return await Video.create({
    user: userId,
    description,
    videoUrl: filePath,
  });
};

// 🧠 Trending videos
export const getTrendingVideos = () =>
  Video.find({ videoUrl: { $exists: true, $ne: "" } })
    .sort({ views: -1 })
    .limit(40)
    .select("videoUrl description likes commentsCount views")
    .populate("user", "username avatar identifier"); // ✅ thêm identifier

// 🎲 Random videos
export const getRandomVideos = () =>
  Video.aggregate([
    { $match: { videoUrl: { $exists: true, $ne: "" } } },
    { $sample: { size: 10 } },
    {
      $lookup: {
        from: "users",
        localField: "user",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },
    {
      $project: {
        videoUrl: 1,
        description: 1,
        likes: 1,
        commentsCount: 1,
        user: {
          username: "$user.username",
          avatar: "$user.avatar",
          identifier: "$user.identifier", // ✅ thêm dòng này
          _id: "$user._id",
        },
      },
    },
  ]);

// 🗑️ Xóa video Cloudinary
export const deleteVideoFromCloudinary = async (url) => {
  if (!url?.includes("cloudinary.com")) return;
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
  if (!match) return;
  try {
    await cloudinary.uploader.destroy(match[1], { resource_type: "video" });
  } catch (err) {
    console.warn("Không thể xóa Cloudinary:", err.message);
  }
};
