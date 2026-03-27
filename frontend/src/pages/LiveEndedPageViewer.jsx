import React, { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

export default function LiveEndedPageViewer() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const stream = state?.stream;

  useEffect(() => {
    if (!stream) {
      navigate("/live");
    }
  }, [stream, navigate]);

  if (!stream) return null;

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-black text-white gap-4 px-4">
      <h1 className="text-2xl font-bold">Phiên LIVE đã kết thúc</h1>

      <p className="opacity-70 text-center">
        Phiên LIVE của {stream.host?.username} đã kết thúc rồi.
        Bạn có thể xem các video LIVE khác.
      </p>

      <img
        src={stream.host?.avatar || "/avatar.png"}
        alt="host avatar"
        className="w-24 h-24 rounded-full"
      />

      <p className="font-semibold">{stream.host?.username}</p>

      {/* Nút Xong */}
      <button
        onClick={() => navigate("/live")}
        className="mt-4 px-6 py-3 bg-green-600 hover:bg-green-700 rounded-xl font-semibold text-lg transition-colors duration-200"
      >
        Xong
      </button>
    </div>
  );
}
