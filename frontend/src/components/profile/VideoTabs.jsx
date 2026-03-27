import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import videoService from "../../services/videoService";
import VideoGrid from "./VideoGrid";

export default function VideoTabs({ identifier, isMe }) {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState("my");
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchVideos = async () => {
    try {
      let res;

      if (activeTab === "hidden") {
        res = await videoService.getHiddenVideos(token);
      } else {
        res = await videoService.getVideosByUser(identifier, token);
      }

      setVideos(res.videos || []);
    } catch (err) {
      console.error("Lỗi tải video:", err);
      setVideos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchVideos();
  }, [identifier, activeTab]);

  return (
    <div>
      {/* TAB HEADER */}
      <div className="flex gap-4 border-b mb-4">
        <button
          onClick={() => setActiveTab("my")}
          className={
            activeTab === "my"
              ? "border-b-2 border-red-500 pb-2"
              : "text-gray-400"
          }
        >
          Video đã đăng
        </button>

        {isMe && (
          <button
            onClick={() => setActiveTab("hidden")}
            className={
              activeTab === "hidden"
                ? "border-b-2 border-red-500 pb-2"
                : "text-gray-400"
            }
          >
            Video đã ẩn
          </button>
        )}
      </div>

      {/* CONTENT */}
      {loading ? (
        <p className="text-gray-400">Đang tải video...</p>
      ) : videos.length === 0 ? (
        <p className="text-gray-500">
          {activeTab === "hidden" ? "Bạn chưa ẩn video nào" : "Chưa có video"}
        </p>
      ) : (
        <VideoGrid
          videos={videos}
          mode={activeTab === "hidden" ? "hidden" : "feed"}
        />
      )}
    </div>
  );
}
