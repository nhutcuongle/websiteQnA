import mongoose from "mongoose";

const savedQuestionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    question: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
  },
  { timestamps: true }
);

// Đảm bảo mỗi user chỉ lưu 1 lần mỗi câu hỏi
savedQuestionSchema.index({ user: 1, question: 1 }, { unique: true });

export default mongoose.model("SavedQuestion", savedQuestionSchema);
