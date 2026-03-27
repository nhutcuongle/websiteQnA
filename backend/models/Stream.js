import mongoose from "mongoose";

const StreamSchema = new mongoose.Schema(
  {
    host: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    status: {
      type: String,
      enum: ["idle", "waiting", "connecting", "live", "ended"],
      default: "idle",
    },
    sourceMode: {
      type: String,
      enum: ["webcam", "rtmp", "webrtc"],
      default: "webcam",
    },

    streamKey: { type: String, required: true, unique: true },
    rtmpUrl: { type: String, default: "" },
    viewers: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    startedAt: Date,
    endedAt: Date,
    thumbnailUrl: String,
    recordingUrl: String,
  },
  { timestamps: true }
);

export default mongoose.model("Stream", StreamSchema);
