// 📁 controllers/authController.js
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const generateToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

export const register = async (req, res) => {
  try {
    const { username, email, password, identifier } = req.body;

    const emailExists = await User.findOne({ email });
    if (emailExists)
      return res.status(400).json({ message: "Email đã tồn tại." });

    const usernameExists = await User.findOne({ username });
    if (usernameExists)
      return res.status(400).json({ message: "Tên người dùng đã tồn tại." });

    const identifierExists = await User.findOne({ identifier });
    if (identifierExists)
      return res.status(400).json({ message: "Mã định danh đã tồn tại." });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      username,
      email,
      password: hashedPassword,
      identifier,
    });

    await newUser.save();
    const token = generateToken(newUser);

    res.status(201).json({ user: newUser, token });
  } catch (err) {
    console.error("❌ Lỗi đăng ký:", err);
    res.status(500).json({ message: "Đăng ký thất bại.", error: err.message });
  }
};


export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user)
      return res.status(404).json({ message: "Không tìm thấy người dùng." });

    if (user.isDisabled)
      return res.status(403).json({ message: "Tài khoản đã bị vô hiệu hóa." });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Mật khẩu sai." });

    const token = generateToken(user);
    res.status(200).json({ user, token });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Đăng nhập thất bại.", error: err.message });
  }
};

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "Thiếu token." });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("_id username role");
    if (!user)
      return res.status(401).json({ message: "Người dùng không tồn tại." });

    req.user = user;
    next();
  } catch (err) {
    return res.status(403).json({ message: "Token không hợp lệ." });
  }
};

export const isAdmin = (req, res, next) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ message: "Chỉ admin được phép." });
  next();
};
