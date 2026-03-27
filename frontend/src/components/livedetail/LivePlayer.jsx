import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { useSocket } from "../../context/SocketContext";
import { useWebRTC } from "../../context/WebRTCContext";

export default function LivePlayer({ stream, remoteStreams }) {
  const videoRef = useRef(null);
  const { socket } = useSocket();
  const { localStream, localStreamReady } = useWebRTC();
  const [animations, setAnimations] = useState([]);

  useEffect(() => {
    if (!stream) return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    

    // Remote stream priority
    if (remoteStreams && remoteStreams.length > 0) {
     
      videoEl.srcObject = remoteStreams[0].stream;
      return;
    }

    // Local WebRTC fallback
    // WebRTC fallback: nếu có localStream (preview) thì set ngay, không chờ localStreamReady
    if (stream.sourceMode === "webrtc" && localStream?.current) {
      videoEl.srcObject = localStream.current;
      return;
    }

    // RTMP/HLS fallback
    if (stream.sourceMode === "rtmp") {
      const hlsUrl = `http://localhost:5000/live/${stream.streamKey}/index.m3u8`;
      if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(hlsUrl);
        hls.attachMedia(videoEl);
        console.log("[LivePlayer] HLS attached", hlsUrl);
        return () => hls.destroy();
      } else {
        videoEl.src = hlsUrl;
        console.log("[LivePlayer] HLS fallback src", hlsUrl);
      }
    } else {
      console.log("[LivePlayer] no stream ready yet");
      videoEl.srcObject = null;
    }
  }, [stream, remoteStreams, localStreamReady, localStream]);

  // Reactions
  useEffect(() => {
    if (!socket || !stream) return;

    const handleNewReaction = ({ streamId, reaction }) => {
      if (streamId === stream._id) {
        setAnimations((prev) => [
          ...prev,
          { id: Date.now(), type: reaction.type },
        ]);
        setTimeout(() => setAnimations((prev) => prev.slice(1)), 2000);
      }
    };

    socket.on("new_reaction", handleNewReaction);
    return () => socket.off("new_reaction", handleNewReaction);
  }, [socket, stream]);

  return (
    <div className="relative w-full h-[500px] bg-black rounded-lg overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        controls
        className="w-full h-full object-cover"
      />
      <style>{`
        @keyframes float {
          from { transform: translateY(0); opacity: 1; }
          to { transform: translateY(-60px); opacity: 0; }
        }
        .animate-float {
          animation: float 2s ease forwards;
        }
      `}</style>
    </div>
  );
}
