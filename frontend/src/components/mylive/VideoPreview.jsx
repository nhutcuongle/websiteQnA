import { useEffect, useRef } from "react";
import Hls from "hls.js";

export default function VideoPreview({
  sourceType,
  cameraReady,
  localStream,
  localVideoRef,
  obsVideoRef,
  previewUrl,
  status,
  isPreviewReady,
}) {
  // Webcam preview
  useEffect(() => {
    if (!cameraReady || !localVideoRef.current) return;
    const video = localVideoRef.current;
    video.srcObject = localStream.current;
    const playPromise = video.play();
    if (playPromise !== undefined) playPromise.catch(() => {});
  }, [cameraReady, localStream]);

  // OBS HLS preview
  useEffect(() => {
    if (!previewUrl || !obsVideoRef.current) return;
    const video = obsVideoRef.current;
    let hls;

    if (Hls.isSupported()) {
      hls = new Hls({ liveSyncDuration: 2, maxBufferLength: 3 });
      hls.loadSource(previewUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const playPromise = video.play();
        if (playPromise !== undefined) playPromise.catch(() => {});
      });
    } else {
      video.src = previewUrl;
      video.play().catch(() => {});
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [previewUrl]);

  return (
    <div className="w-full h-60 bg-black rounded flex items-center justify-center mb-4 overflow-hidden relative">
      {!isPreviewReady && status === "connecting" && (
        <span className="absolute text-white z-10">Đang kết nối...</span>
      )}
      {status === "waiting" && !isPreviewReady && (
        <span className="absolute text-white z-10">
          Đang chờ phần mềm OBS/vMix kết nối…
        </span>
      )}
      {status === "failed" && (
        <span className="absolute text-white z-10">Kết nối thất bại</span>
      )}

      <video
        ref={localVideoRef}
        autoPlay
        muted
        playsInline
        className="w-full h-full object-cover absolute top-0 left-0"
        style={{
          display: sourceType === "webcam" && cameraReady ? "block" : "none",
        }}
      />

      <video
        ref={obsVideoRef}
        autoPlay
        muted
        playsInline
        controls={false}
        className="w-full h-full object-cover absolute top-0 left-0"
        style={{
          display: sourceType === "obs" && previewUrl ? "block" : "none",
        }}
      />
    </div>
  );
}
