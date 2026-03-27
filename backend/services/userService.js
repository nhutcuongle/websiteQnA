import User from "../models/User.js";
import Follow from "../models/Follow.js";
import bcrypt from "bcrypt";

// ✅ Cập nhật thông tin user
export const updateUserProfile = async (userId, data) => {
  const { username, address, phoneNumber, avatar, identifier, bio } = data;

  const user = await User.findById(userId);
  if (!user) throw new Error("Người dùng không tồn tại");

  if (identifier && identifier !== user.identifier) {
    const existedIdentifier = await User.findOne({ identifier });
    if (existedIdentifier) throw new Error("Mã định danh đã tồn tại");
    user.identifier = identifier;
  }

  if (username && username !== user.username) {
    const existedUsername = await User.findOne({ username });
    if (existedUsername) throw new Error("Tên người dùng đã tồn tại");
    user.username = username;
  }

  if (address) user.address = address;
  if (phoneNumber) user.phoneNumber = phoneNumber;
  if (avatar) user.avatar = avatar;
  if (bio !== undefined) user.bio = bio;

  await user.save();

  return await User.findById(userId).select("-password");
};

// ✅ Đổi mật khẩu
export const changeUserPassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId);
  if (!user) throw new Error("Người dùng không tồn tại");

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) throw new Error("Mật khẩu hiện tại không đúng");

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  user.password = hashedPassword;
  await user.save();

  return true;
};

// ✅ Lấy user hiện tại (kèm số follower)
export const getUserWithFollowStats = async (userId) => {
  const user = await User.findById(userId).select("-password likesCount").lean();
  if (!user) throw new Error("Không tìm thấy người dùng");

  const [followersCount, followingCount] = await Promise.all([
    Follow.countDocuments({ following: user._id }),
    Follow.countDocuments({ follower: user._id }),
  ]);

  return { ...user, followersCount, followingCount };
};

// ✅ Lấy user public theo ID
export const getPublicUserById = async (userId) => {
  const user = await User.findById(userId).select("username avatar bio createdAt identifier");
  if (!user) throw new Error("Không tìm thấy người dùng");
  return user;
};

// ✅ Lấy user public theo identifier
export const getPublicUserByIdentifier = async (identifier) => {
  const user = await User.findOne({ identifier })
    .select("username avatar bio createdAt identifier likesCount")
    .lean();
  if (!user) throw new Error("Không tìm thấy người dùng");

  const [followersCount, followingCount] = await Promise.all([
    Follow.countDocuments({ following: user._id }),
    Follow.countDocuments({ follower: user._id }),
  ]);

  return { ...user, followersCount, followingCount };
};
