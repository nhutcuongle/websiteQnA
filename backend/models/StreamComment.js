import mongoose from "mongoose";
const { Schema } = mongoose;

const StreamCommentSchema = new Schema(
  {
    stream: { type: Schema.Types.ObjectId, ref: "Stream", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true },
    likes: [{ type: Schema.Types.ObjectId, ref: "User" }],
    replyCount: { type: Number, default: 0 }, // optional, ít dùng trong livestream
  },
  { timestamps: true }
);

export default mongoose.model("StreamComment", StreamCommentSchema);
