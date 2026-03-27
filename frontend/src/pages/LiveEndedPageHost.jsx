import React from "react";
import { useNavigate } from "react-router-dom";

export default function LiveEndedPageHost() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-b from-gray-900 via-black to-gray-900 text-white px-4">
      <div className="bg-gray-800 bg-opacity-80 p-8 rounded-2xl shadow-lg flex flex-col items-center gap-6 max-w-sm text-center">
        <h1 className="text-3xl font-extrabold">Phiên LIVE đã kết thúc</h1>
        <p className="text-gray-300">
          Bạn đã kết thúc phiên livestream thành công.
        </p>

        {/* Nút Xong */}
        <button
          onClick={() => navigate("/live")}
          className="mt-2 w-full px-6 py-3 bg-green-600 hover:bg-green-700 rounded-xl font-semibold text-lg transition-colors duration-200"
        >
          Xong
        </button>
      </div>
    </div>
  );
}
