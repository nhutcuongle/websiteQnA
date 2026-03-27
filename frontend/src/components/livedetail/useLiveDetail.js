// components/livedetail/useLiveDetail.js
import { useEffect, useState } from "react";
import streamService from "../../services/streamService";
import { useSocket } from "../../context/SocketContext";
import { useWebRTC } from "../../context/WebRTCContext";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function useLiveDetail(streamId) {
  const [stream, setStream] = useState(null);
  const [viewers, setViewers] = useState(0);

  const { socket } = useSocket();
  const { user } = useAuth();
  const { joinRoom, leaveRoom, stopLocalStream, startWebRTCStream, remoteStreams, localStreamReady } =
    useWebRTC();

  const navigate = useNavigate();

  const isHost = stream?.host?._id === user?._id;

  // preload localStream for host
  useEffect(() => {
    if (isHost && !localStreamReady) startWebRTCStream();
  }, [isHost, localStreamReady, startWebRTCStream]);

  // load stream details
  useEffect(() => {
    let mounted = true;

    async function load() {
      const data = await streamService.getStreamById(streamId);
      if (!mounted) return;

      setStream(data);
      setViewers(data.viewers || 0);

      if (data.status === "ended") {
        navigate(`/live-ended/${streamId}`, { state: { stream: data } });
      } else {
        joinRoom(streamId, isHost);
      }
    }

    load();

    socket?.emit("join_stream", streamId);

    return () => {
      mounted = false;
      socket?.emit("leave_stream", streamId);
      leaveRoom(streamId);
    };
  }, [streamId, socket, joinRoom, leaveRoom, isHost, navigate]);

  // listener: stream ended
  useEffect(() => {
    if (!socket) return;

    const handle = (endedStream) => {
      if (endedStream._id === streamId) {
        navigate(`/live-ended/${streamId}`, { state: { stream: endedStream } });
      }
    };

    socket.on("stream_ended", handle);
    return () => socket.off("stream_ended", handle);
  }, [socket, streamId, navigate]);

  // listener: viewer count
  useEffect(() => {
    if (!socket) return;

    const update = ({ streamId: sid, viewers }) => {
      if (sid === streamId) setViewers(viewers);
    };

    socket.on("viewer_update", update);
    return () => socket.off("viewer_update", update);
  }, [socket, streamId]);

  const endStream = async () => {
    const ended = await streamService.endStream(stream._id);
    await stopLocalStream();
    setStream(ended);

    navigate(`/live-ended/${streamId}`, { state: { stream: ended, isHost: true } });

    socket?.emit("stream_ended", ended);
  };

  return {
    stream,
    viewers,
    isHost,
    remoteStreams,
    endStream,
    localStreamReady,
  };
}
