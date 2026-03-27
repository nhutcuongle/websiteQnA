import Follow from "../models/Follow.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
// Theo dõi người dùng
export const followUser = async (req, res) => {
  try {
    const followerId = req.user._id;
    const followingId = req.params.userId;

    if (followerId.toString() === followingId) {
      return res.status(400).json({ message: "Không thể tự theo dõi mình" });
    }

    const existed = await Follow.findOne({
      follower: followerId,
      following: followingId,
    });
    if (existed) {
      return res.status(400).json({ message: "Bạn đã theo dõi người này rồi" });
    }

    const follow = await Follow.create({
      follower: followerId,
      following: followingId,
    });

    const follower = await User.findById(followerId).select(
      "_id username identifier"
    );

    const isFollowedBy = await Follow.findOne({
      follower: followingId,
      following: followerId,
    });

    const type = isFollowedBy ? "friend" : "follow";
    const io = req.app.get("io");
    if (io) {
      io.to(followingId).emit("follow_notification", {
        sender: {
          _id: follower._id,
          username: follower.username,
          identifier: follower.identifier,
        },
        type,
      });
    }

    const msg = isFollowedBy
      ? `${follower.username} đã theo dõi bạn, từ nay các bạn là bạn bè`
      : `${follower.username} đã theo dõi bạn`;

    const noti = await Notification.create({
      user: followingId,
      message: msg,
      link: `/profile/${follower._id}`,
    });

    res.status(201).json({ message: "Đã theo dõi người dùng" });
  } catch (err) {
    console.error("❌ Lỗi trong followUser:", err);
    res.status(500).json({ message: err.message });
  }
};
// Hủy theo dõi người dùng
export const unfollowUser = async (req, res) => {
  try {
    const followerId = req.user._id;
    const followingId = req.params.userId;

    const deleted = await Follow.findOneAndDelete({
      follower: followerId,
      following: followingId,
    });
    if (!deleted) {
      return res.status(404).json({ message: "Bạn chưa theo dõi người này" });
    }

    const follower = await User.findById(followerId).select(
      "_id username identifier"
    );

    const io = req.app.get("io");
    if (io) {
      io.to(followingId).emit("follow_notification", {
        sender: {
          _id: follower._id,
          username: follower.username,
          identifier: follower.identifier,
        },
        type: "unfollow",
      });
    }

    const msg = `${follower.username} đã hủy theo dõi bạn`;

    const noti = await Notification.create({
      user: followingId,
      message: msg,
      link: `/profile/${follower._id}`,
    });

    console.log("🔔 Notification created (unfollow):", noti);

    res.json({ message: "Đã hủy theo dõi" });
  } catch (err) {
    console.error("❌ Lỗi trong unfollowUser:", err);
    res.status(500).json({ message: err.message });
  }
};
// Kiểm tra trạng thái follow
export const getFollowStatus = async (req, res) => {
  try {
    const userId = req.user._id; // ✅ Sửa ở đây
    const otherId = req.params.userId;

    const isFollowing = await Follow.findOne({
      follower: userId,
      following: otherId,
    });
    const isFollowedBy = await Follow.findOne({
      follower: otherId,
      following: userId,
    });

    let status = "none";
    if (isFollowing && isFollowedBy) status = "friend";
    else if (isFollowing) status = "following";
    else if (isFollowedBy) status = "followed_by";

    res.json({ status });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Lấy danh sách bạn bè (theo dõi lẫn nhau)
export const getFriendsList = async (req, res) => {
  try {
    const userId = req.params.userId;

    const following = await Follow.find({ follower: userId }).select(
      "following"
    );
    const followers = await Follow.find({ following: userId }).select(
      "follower"
    );

    const followingIds = following.map((f) => f.following.toString());
    const followerIds = followers.map((f) => f.follower.toString());

    const mutualIds = followingIds.filter((id) => followerIds.includes(id));

    const friends = await User.find({ _id: { $in: mutualIds } }).select(
      "_id username identifier"
    );

    res.json(friends);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Lấy danh sách người đang theo dõi user này
// 📦 Lấy danh sách người đang theo dõi user này
export const getFollowers = async (req, res) => {
  try {
    const userId = req.params.userId;
    console.log("📥 [getFollowers] Request for userId:", userId);

    const followers = await Follow.find({ following: userId })
      .populate("follower", "_id username identifier avatar") // ✅ Thêm avatar
      .lean();

    // 🧹 Lọc bỏ các follower null (do user bị xóa hoặc populate lỗi)
    const result = followers
      .map((f) => f.follower)
      .filter((u) => u && u._id);

    console.log(`📊 [getFollowers] Found ${result.length} followers`);
    if (result.length === 0) console.log("⚠️ No valid followers found.");

    res.json(result);
  } catch (err) {
    console.error("❌ [getFollowers] Error:", err);
    res.status(500).json({ message: "Lỗi server khi lấy danh sách follower" });
  }
};

// 📦 Lấy danh sách user mà user này đang theo dõi
export const getFollowing = async (req, res) => {
  try {
    const userId = req.params.userId;
    console.log("📥 [getFollowing] Request for userId:", userId);

    const following = await Follow.find({ follower: userId })
      .populate("following", "_id username identifier avatar") // ✅ Thêm avatar
      .lean();

    // 🧹 Lọc bỏ các following null (do user bị xóa hoặc populate lỗi)
    const result = following
      .map((f) => f.following)
      .filter((u) => u && u._id);

    console.log(`📊 [getFollowing] Found ${result.length} following`);
    if (result.length === 0) console.log("⚠️ No valid following found.");

    res.json(result);
  } catch (err) {
    console.error("❌ [getFollowing] Error:", err);
    res.status(500).json({ message: "Lỗi server khi lấy danh sách following" });
  }
};



export const getPublicProfile = async (req, res) => {
  try {
    const userId = req.params.userId;

    const user = await User.findOne({
      $or: [{ _id: userId }, { identifier: userId }],
    })
      .select("_id username identifier avatar")
      .lean();

    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    const [followersCount, followingCount] = await Promise.all([
      Follow.countDocuments({ following: userId }),
      Follow.countDocuments({ follower: userId }),
    ]);
    const profileData = {
      ...user,
      followersCount,
      followingCount,
    };

    // 👇 Bạn đã có log nhưng quên gửi về client
    res.json(profileData); // ✅ GỬI profileData bao gồm count
  } catch (err) {
    console.error("❌ getPublicProfile error:", err);
    res.status(500).json({ message: err.message });
  }
}

export const getOwnPublicProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    const user = await User.findById(userId)
      .select("_id username email avatar identifier phoneNumber address")
      .lean();

    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    const [followersCount, followingCount] = await Promise.all([
      Follow.countDocuments({ following: userId }),
      Follow.countDocuments({ follower: userId }),
    ]);

    const profileData = {
      ...user,
      followersCount,
      followingCount,
    };

    res.json(profileData);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getPublicProfileByIdentifier = async (req, res) => {
  try {
    const identifier = req.params.identifier;

    const user = await User.findOne({ identifier })
      .select("_id username identifier avatar")
      .lean();

    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    const [followersCount, followingCount] = await Promise.all([
      Follow.countDocuments({ following: user._id }),
      Follow.countDocuments({ follower: user._id }),
    ]);

    const profileData = {
      ...user,
      followersCount,
      followingCount,
    };

    res.json(profileData);
  } catch (err) {
    console.error("❌ getPublicProfileByIdentifier error:", err);
    res
      .status(500)
      .json({ message: "Lỗi server khi lấy hồ sơ theo identifier" });
  }
};
