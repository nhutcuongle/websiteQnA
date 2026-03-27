import User from "../models/User.js";


const isTargetAdmin = async (userId) => {
  const user = await User.findById(userId);
  return user?.role === "admin";
};

// Lấy danh sách tất cả người dùng (trừ bản thân admin)
// GET /admin/users?page=1&limit=10&identifier=abc
export const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, identifier = "" } = req.query;

    const filter = {
      _id: { $ne: req.user._id },
    };

    if (identifier) {
      filter.identifier = { $regex: identifier, $options: "i" }; // tìm gần đúng
    }

    const users = await User.find(filter)
      .select("-password")
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort({ createdAt: -1 });

    const total = await User.countDocuments(filter);

    res.json({ users, total });
  } catch (err) {
    res
      .status(500)
      .json({
        message: "Lỗi khi lấy danh sách người dùng",
        error: err.message,
      });
  }
};

// Toggle trạng thái khóa/mở user
export const toggleDisableUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (await isTargetAdmin(id)) {
      return res
        .status(403)
        .json({ message: "Không thể khóa hoặc mở khóa admin khác." });
    }

    const user = await User.findById(id);
    if (!user)
      return res.status(404).json({ message: "Không tìm thấy người dùng." });

    user.isDisabled = !user.isDisabled;
    await user.save();

    res.json({
      message: `Đã ${
        user.isDisabled ? "vô hiệu hóa" : "kích hoạt lại"
      } tài khoản.`,
      user,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi cập nhật trạng thái.", error: err.message });
  }
};

// Xóa user
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (await isTargetAdmin(id)) {
      return res.status(403).json({ message: "Không thể xóa admin khác." });
    }

    const user = await User.findByIdAndDelete(id);
    if (!user)
      return res.status(404).json({ message: "Không tìm thấy người dùng." });

    res.json({ message: "Đã xóa người dùng thành công." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi xóa người dùng.", error: err.message });
  }
};

// Cấp quyền admin & khôi phục đầy đủ quyền
export const setAdminRole = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user)
      return res.status(404).json({ message: "Không tìm thấy người dùng." });

    if (user.role === "admin") {
      return res
        .status(400)
        .json({ message: "Người dùng đã là admin, không thể hạ cấp." });
    }

    // Cập nhật vai trò và phục hồi quyền
    user.role = "admin";
    user.canAsk = true;
    user.canAnswer = true;
    user.isDisabled = false;

    await user.save();

    res.json({
      message: "Đã cấp quyền admin và khôi phục đầy đủ quyền.",
      user,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi cập nhật quyền admin.", error: err.message });
  }
};

// Toggle quyền hỏi
export const toggleCanAsk = async (req, res) => {
  try {
    const { id } = req.params;

    if (await isTargetAdmin(id)) {
      return res
        .status(403)
        .json({ message: "Không thể chỉnh quyền hỏi của admin khác." });
    }

    const user = await User.findById(id);
    if (!user)
      return res.status(404).json({ message: "Không tìm thấy người dùng." });

    user.canAsk = !user.canAsk;
    await user.save();

    res.json({
      message: `Đã ${user.canAsk ? "mở" : "cấm"} quyền đặt bài viết.`,
      user,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi cập nhật quyền hỏi.", error: err.message });
  }
};

// Toggle quyền trả lời
export const toggleCanAnswer = async (req, res) => {
  try {
    const { id } = req.params;

    if (await isTargetAdmin(id)) {
      return res
        .status(403)
        .json({ message: "Không thể chỉnh quyền trả lời của admin khác." });
    }

    const user = await User.findById(id);
    if (!user)
      return res.status(404).json({ message: "Không tìm thấy người dùng." });

    user.canAnswer = !user.canAnswer;
    await user.save();

    res.json({
      message: `Đã ${user.canAnswer ? "mở" : "cấm"} quyền trả lời.`,
      user,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi cập nhật quyền trả lời.", error: err.message });
  }
};
