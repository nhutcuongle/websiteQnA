
import { useRef, useState, useEffect } from "react";
import { useWebRTC } from "../context/WebRTCContext";
import { useSocket } from "../context/SocketContext";
import streamService from "../services/streamService";
import { useNavigate } from "react-router-dom";

import SourceSelector from "../components/mylive/SourceSelector";
import VideoPreview from "../components/mylive/VideoPreview";
import RtmpInfo from "../components/mylive/RtmpInfo";
import StreamControls from "../components/mylive/StreamControls";
import CameraControlPanel from "../components/mylive/CameraControlPanel";
import LiveInfoPanel from "../components/mylive/LiveInfoPanel";

import useCamera from "../components/mylive/hooks/useCamera";
import useStreamStatus from "../components/mylive/hooks/useStreamStatus";
import useSocketEvents from "../components/mylive/hooks/useSocketEvents";

export default function MyLivePage({ setHideFloatingButtons, setHideSidebar }) {
  const [sourceType, setSourceType] = useState("webcam");
  const [streamInfo, setStreamInfo] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [isLive, setIsLive] = useState(false);

  const navigate = useNavigate();
  const localVideoRef = useRef();
  const obsVideoRef = useRef();

  const { localStream, startWebRTCStream } = useWebRTC();
  const { socket } = useSocket();

  // Hooks tách riêng
  const { cameraReady } = useCamera(sourceType, localStream);
  const { status, setStatus } = useStreamStatus(sourceType, cameraReady);

  useSocketEvents({
    socket,
    streamInfo,
    sourceType,
    setStatus,
    setPreviewUrl,
    setIsPreviewReady,
    setIsLive,
  });

  useEffect(() => {
    if (setHideFloatingButtons) setHideFloatingButtons(true);
    if (setHideSidebar) setHideSidebar(true);
    return () => {
      if (setHideFloatingButtons) setHideFloatingButtons(false);
      if (setHideSidebar) setHideSidebar(false);
    };
  }, [setHideFloatingButtons, setHideSidebar]);

  const handleObsSelect = async () => {
    setSourceType("obs");
    setStatus("waiting");
    if (!streamInfo) {
      const s = await streamService.createStream({
        title: "Livestream OBS",
        sourceMode: "rtmp",
      });
      setStreamInfo(s);
    }
  };

  const startStream = async () => {
    let s = streamInfo;
    if (!s) {
      s = await streamService.createStream({
        title: sourceType === "webcam" ? "Webcam" : "OBS",
        sourceMode: sourceType === "webcam" ? "webrtc" : "rtmp",
      });
      setStreamInfo(s);
    }

    const started = await streamService.startStream(s._id);
    setStreamInfo(started);
    setIsLive(true);
    setStatus("live");

    if (sourceType === "webcam") await startWebRTCStream();

    return started;
  };

  return (
    <div className="relative p-4 min-h-screen bg-gray-100">
      <div className="w-full max-w-lg bg-white p-4 rounded-xl shadow-md space-y-4 mx-auto">
        <SourceSelector
          sourceType={sourceType}
          setSourceType={setSourceType}
          handleObsSelect={handleObsSelect}
        />

        {sourceType === "webcam" && (
          <CameraControlPanel
            localStream={localStream}
            onStreamUpdated={() =>
              localVideoRef.current &&
              (localVideoRef.current.srcObject = localStream.current)
            }
          />
        )}

        <VideoPreview
          sourceType={sourceType}
          cameraReady={cameraReady}
          localStream={localStream}
          localVideoRef={localVideoRef}
          obsVideoRef={obsVideoRef}
          previewUrl={previewUrl}
          isPreviewReady={isPreviewReady}
          status={status}
        />

        {sourceType === "obs" && streamInfo && (
          <RtmpInfo streamInfo={streamInfo} />
        )}

        <StreamControls
          isLive={isLive}
          startStream={startStream}
          onLive={(s) => navigate(`/live/${s._id}`)}
        />
      </div>

      <div className="w-[450px] p-4 bg-white rounded-xl shadow-md absolute right-4 top-4">
        <LiveInfoPanel streamInfo={streamInfo} setStreamInfo={setStreamInfo} />
      </div>
    </div>
  );
}
