
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import LiveList from "../components/livedetail/LiveList";
import streamService from "../services/streamService";
import { useNavigate } from "react-router-dom";
import StartLiveConfirmModal from "../components/livedetail/StartLiveConfirmModal";

export default function LivePage({ setHideFloatingButtons }) {
  const [streams, setStreams] = useState([]);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [activeStream, setActiveStream] = useState(null); // livestream của user nếu đang diễn ra
  const socketRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (setHideFloatingButtons) setHideFloatingButtons(true);
    return () => setHideFloatingButtons(false);
  }, [setHideFloatingButtons]);

  // Khởi tạo socket và listener
  useEffect(() => {
    const socket = io("http://localhost:5000");
    socketRef.current = socket;

    const onStreamStarted = (stream) => {
      setStreams((prev) => {
        const exists = prev.find((s) => s._id === stream._id);
        if (exists) return prev.map((s) => (s._id === stream._id ? stream : s));
        return [...prev, stream];
      });
    };

    const onStreamEnded = (stream) => {
      setStreams((prev) => prev.filter((s) => s._id !== stream._id));
    };

    socket.on("stream_started", onStreamStarted);
    socket.on("webcam_stream_started", onStreamStarted);
    socket.on("stream_ended", onStreamEnded);

    return () => {
      socket.off("stream_started", onStreamStarted);
      socket.off("webcam_stream_started", onStreamStarted);
      socket.off("stream_ended", onStreamEnded);
      socket.disconnect();
    };
  }, []);

  // Load danh sách livestream
  useEffect(() => {
    async function load() {
      try {
        const data = await streamService.listLiveStreams();
        setStreams(data);

        // Kiểm tra xem user đang có livestream không (giả sử API getMyActiveStream)
        const myStream = await streamService.getMyActiveStream?.();
        setActiveStream(myStream || null);
      } catch (err) {
        console.error(err);
      }
    }
    load();
  }, []);

  const handleCreateStream = async () => {
    try {
      // Nếu user đang livestream, không tạo được
      if (activeStream) {
        alert("Bạn đang livestream, không thể tạo livestream mới.");
        return;
      }

      const stream = await streamService.createStream({ title: "" });
      if (stream) {
        navigate(`/mylive/${stream._id}`);
      }
    } catch (err) {
      console.error("Tạo stream thất bại:", err);
    }
  };

  return (
    <div className="p-4">
      <div className="flex justify-between mb-3">
        <h1 className="text-xl font-bold">Livestream đang diễn ra</h1>
        <button
          className="px-3 py-1 bg-gray-300 text-white rounded-full flex items-center gap-2 border-2 border-white hover:border-red-500 transition-colors duration-200"
          onClick={() => setOpenConfirm(true)}
        >
          <img
            src="https://static.xx.fbcdn.net/rsrc.php/v4/yr/r/c0dWho49-X3.png"
            alt="Camera Icon"
            className="w-5 h-5"
          />
        </button>
      </div>

      <LiveList
        streams={streams}
        onSelect={(s) => navigate(`/mylive/${s._id}`)}
      />

      <StartLiveConfirmModal
        open={openConfirm}
        onClose={() => setOpenConfirm(false)}
        onConfirm={handleCreateStream}
      />
    </div>
  );
}
