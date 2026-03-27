import Stream from "../../models/Stream.js";
import { nanoid } from "nanoid";
import { ffmpegProcesses } from "../../rtmpServer.js";

export const createStream = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const streamKey = nanoid(12);
    const stream = new Stream({
      host: req.user._id,
      title: req.body.title || "",
      description: req.body.description || "",
      sourceMode: req.body.sourceMode || "webcam",
      streamKey,
      status: "idle",
    });

    await stream.save();
    res.status(201).json(stream);
  } catch (err) {
    res.status(500).json({ error: "Không thể tạo stream" });
  }
};

export const startStream = async (req, res) => {
  try {
    const { streamId } = req.params;

    const stream = await Stream.findById(streamId);
    if (!stream) {
      return res.status(404).json({ error: "Stream không tồn tại" });
    }

    if (stream.sourceMode === "webrtc") {
      stream.status = "live";
      stream.startedAt = new Date();
    }

    if (stream.sourceMode === "rtmp") {
      stream.status = "waiting";
    }

    await stream.save();

    const io = req.app.get("io");
    io.emit("stream_status_update", stream);

    if (stream.sourceMode === "webcam") {
      io.emit("stream_started", stream);
      io.emit("webcam_stream_started", stream);
    }

    res.json(stream);
  } catch (err) {
    res.status(500).json({ error: "Không thể bắt đầu livestream" });
  }
};

export const endStream = async (req, res) => {
  try {
    const { streamId } = req.params;

    let stream = await Stream.findById(streamId).populate(
      "host",
      "username avatar"
    );

    if (!stream) {
      return res.status(404).json({ error: "Stream không tồn tại" });
    }

    const ffmpeg = ffmpegProcesses[stream.streamKey];
    if (ffmpeg) {
      ffmpeg.kill("SIGINT");
      delete ffmpegProcesses[stream.streamKey];
    }

    stream.status = "ended";
    stream.endedAt = new Date();
    await stream.save();

    stream = await Stream.findById(streamId).populate(
      "host",
      "username avatar"
    );

    const io = req.app.get("io");
    io.emit("stream_ended", stream);

    res.json(stream);
  } catch (err) {
    res.status(500).json({ error: "Không thể kết thúc livestream" });
  }
};

export const listLiveStreams = async (req, res) => {
  try {
    const streams = await Stream.find({ status: "live" }).populate(
      "host",
      "username avatar"
    );

    res.json(streams);
  } catch (err) {
    res.status(500).json({ error: "Không thể lấy danh sách livestream" });
  }
};

export const getStreamById = async (req, res) => {
  try {
    const { streamId } = req.params;

    const stream = await Stream.findById(streamId).populate(
      "host",
      "username avatar"
    );

    if (!stream) {
      return res.status(404).json({ error: "Stream không tồn tại" });
    }

    res.json(stream);
  } catch (err) {
    res.status(500).json({ error: "Không thể lấy livestream" });
  }
};

export const getMyActiveStream = async (req, res) => {
  try {
    const stream = await Stream.findOne({
      host: req.user._id,
      status: "live",
    }).populate("host", "username avatar");

    res.json(stream || null);
  } catch (err) {
    res.status(500).json({ error: "Không thể lấy livestream hiện tại" });
  }
};

export const joinStream = async (req, res) => {
  try {
    const { streamId } = req.params;

    const stream = await Stream.findById(streamId);
    if (!stream) return res.status(404).json({ error: "Stream không tồn tại" });

    const io = req.app.get("io");
    io.to(`stream_${streamId}`).emit("viewer_update", {
      streamId,
      viewers: stream.viewers,
    });

    res.json({ streamId, viewers: stream.viewers });
  } catch (err) {
    res.status(500).json({ error: "Không thể join livestream" });
  }
};

export const leaveStream = async (req, res) => {
  try {
    const { streamId } = req.params;

    const stream = await Stream.findById(streamId);
    if (!stream) return res.status(404).json({ error: "Stream không tồn tại" });

    const io = req.app.get("io");
    io.to(`stream_${streamId}`).emit("viewer_update", {
      streamId,
      viewers: stream.viewers,
    });

    res.json({ streamId, viewers: stream.viewers });
  } catch (err) {
    res.status(500).json({ error: "Không thể leave livestream" });
  }
};

export const getStreamLikes = async (req, res) => {
  try {
    const { streamId } = req.params;

    const stream = await Stream.findById(streamId);
    if (!stream) {
      return res.status(404).json({ error: "Stream không tồn tại" });
    }

    res.json({ likes: stream.likes || 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Không thể lấy tổng likes" });
  }
};
