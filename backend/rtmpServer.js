import NodeMediaServer from "node-media-server";
import Stream from "./models/Stream.js";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";
import express from "express";

// Export để controller có thể kill FFmpeg
export const ffmpegProcesses = {};

export default function initRTMPServer(io, app) {
  const mediaRoot = path.join(process.cwd(), "media");
  const liveRoot = path.join(mediaRoot, "live");

  if (!fs.existsSync(liveRoot)) fs.mkdirSync(liveRoot, { recursive: true });

  const config = {
    rtmp: {
      port: 1935,
      chunk_size: 60000,
      gop_cache: true,
      ping: 30,
      ping_timeout: 60,
    },
    logType: 3,
  };

  const nms = new NodeMediaServer(config);
  nms.run();

  console.log("✅ RTMP server running on port 1935");
  console.log("📂 HLS Folder:", liveRoot);

  // Serve HLS (không cache)
  app.use(
    "/live",
    (req, res, next) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      next();
    },
    express.static(liveRoot)
  );
  nms.on("postPublish", async (session) => {
    const streamKey = session.streamPath.split("/")[2];
    const streamFolder = path.join(liveRoot, streamKey);

    if (!fs.existsSync(streamFolder))
      fs.mkdirSync(streamFolder, { recursive: true });

    const hlsFile = path.join(streamFolder, "index.m3u8");

    // Bắt đầu FFmpeg để chuyển RTMP sang HLS
    const ffmpeg = spawn(
      "C:\\ffmpeg\\bin\\ffmpeg.exe",
      [
        "-i",
        `rtmp://localhost:1935/live/${streamKey}`,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-f",
        "hls",
        "-hls_time",
        "1",
        "-hls_list_size",
        "3",
        "-hls_flags",
        "delete_segments+append_list+omit_endlist+independent_segments+program_date_time",
        "-fflags",
        "+nobuffer",
        "-max_delay",
        "0",
        hlsFile,
      ],
      { stdio: "pipe" }
    );

    ffmpegProcesses[streamKey] = ffmpeg;

    // Poll file HLS tồn tại để gửi preview_ready
    const checkPreviewReady = setInterval(async () => {
      if (fs.existsSync(hlsFile)) {
        clearInterval(checkPreviewReady);

        try {
          const stream = await Stream.findOne({ streamKey });
          if (stream) {
            // Gửi preview URL cho frontend
            io.to(`stream_${stream._id}`).emit("preview_ready", {
              previewUrl: `http://localhost:5000/live/${streamKey}/index.m3u8`,
            });

            // Update trạng thái preview
            if (stream.status === "waiting") {
              stream.status = "connecting"; // trạng thái preview
              await stream.save();
              io.to(`stream_${stream._id}`).emit(
                "stream_status_update",
                stream
              );
            }
          }
        } catch (err) {
          console.error("❌ DB ERROR:", err);
        }
      }
    }, 500);

    // Khi FFmpeg có output → cập nhật trạng thái live
    ffmpeg.stdout.on("data", async () => {
      try {
        const stream = await Stream.findOne({ streamKey });
        if (stream && stream.status === "connecting") {
          stream.status = "live";
          stream.startedAt = new Date();
          stream.rtmpUrl = `rtmp://localhost:1935/live/${streamKey}`;
          await stream.save();
          io.to(`stream_${stream._id}`).emit("stream_started", stream);
        }
      } catch (err) {
        console.error("❌ DB ERROR:", err);
      }
    });

    ffmpeg.stderr.on("data", (data) => {
      console.log(`[FFMPEG][${streamKey}]: ${data.toString()}`);
    });

    ffmpeg.on("close", (code) => {
      console.log(`❌ FFmpeg exited for ${streamKey}, code ${code}`);
    });
  });

  // Khi OBS/vMix kết thúc publish
  nms.on("donePublish", async (session) => {
    const streamPath = session.streamPath;
    if (!streamPath) return;

    const streamKey = streamPath.split("/")[2];
    console.log(`🛑 OBS Disconnected: ${streamKey}`);

    // Kill FFmpeg nếu đang chạy
    if (ffmpegProcesses[streamKey]) {
      ffmpegProcesses[streamKey].kill("SIGINT");
      delete ffmpegProcesses[streamKey];
      console.log(`🔪 FFmpeg killed for ${streamKey}`);
    }

    // Update trạng thái stream → ended
    try {
      const stream = await Stream.findOne({ streamKey });
      if (stream) {
        stream.status = "ended";
        stream.endedAt = new Date();
        await stream.save();
        io.to(`stream_${stream._id}`).emit("stream_ended", stream);
      }
    } catch (err) {
      console.error("❌ DB ERROR:", err);
    }
  });

  return nms;
}
