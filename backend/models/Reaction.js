import mongoose from "mongoose";

const ReactionSchema = new mongoose.Schema({
  stream: { type: mongoose.Schema.Types.ObjectId, ref: "Stream", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: ["heart","like","clap"], default: "heart" },
}, { timestamps: true });

export default mongoose.model("Reaction", ReactionSchema);
