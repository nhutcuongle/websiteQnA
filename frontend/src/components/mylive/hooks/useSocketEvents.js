// components/mylive/hooks/useSocketEvents.js
import { useEffect } from "react";

export default function useSocketEvents({
  socket,
  streamInfo,
  sourceType,
  setStatus,
  setPreviewUrl,
  setIsPreviewReady,
  setIsLive,
}) {
  useEffect(() => {
    if (!socket || !streamInfo) return;

    socket.emit("join_stream", streamInfo._id);

    const onPreviewReady = (data) => {
      setPreviewUrl(data.previewUrl);
      setIsPreviewReady(true);
    };

    const onStreamStarted = (data) => {
      if (data._id === streamInfo._id) {
        setPreviewUrl(`http://localhost:5000/live/${data.streamKey}/index.m3u8`);
        setStatus("live");
        setIsLive(true);
      }
    };

    const onStreamEnded = (data) => {
      if (data._id === streamInfo._id) {
        setIsLive(false);
        setStatus(sourceType === "webcam" ? "connected" : "waiting");
        setPreviewUrl("");
        setIsPreviewReady(false);
      }
    };

    socket.on("preview_ready", onPreviewReady);
    socket.on("stream_started", onStreamStarted);
    socket.on("webcam_stream_started", onStreamStarted);
    socket.on("stream_ended", onStreamEnded);

    return () => {
      socket.off("preview_ready", onPreviewReady);
      socket.off("stream_started", onStreamStarted);
      socket.off("webcam_stream_started", onStreamStarted);
      socket.off("stream_ended", onStreamEnded);
    };
  }, [socket, streamInfo, sourceType]);
}
