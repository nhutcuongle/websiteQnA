// backend/routes/upload.js
import express from "express";
import multer from "multer";
import { storage } from "../utils/cloudinary.js"; 
import { uploadImage } from "../controllers/uploadController.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();
const upload = multer({ storage });

// TEMP DEBUG: tạm thời bỏ authenticate để kiểm tra multer/cloudinary
router.post("/", upload.single("file"), (req, res) => {
  console.log(">>> req.file =", req.file);
  if (!req.file) return res.status(400).json({ message: "NO FILE" });
  return res.json({ success: true, file: req.file });
});



export default router;
