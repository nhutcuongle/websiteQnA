import { useEffect, useState, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ChevronUp, ChevronDown } from "lucide-react";
import videoService from "../../services/videoService";
import ShortVideoCard from "./ShortVideoCard";
import CommentSidebar from "./CommentSidebar";
import { useAuth } from "../../context/AuthContext";

export default function ShortVideoFeed({ setHideFloatingButtons }) {
  const location = useLocation();
  const { user, token } = useAuth();

  // 👉 videoId & ownerIdentifier được truyền từ VideoGrid
  const videoIdFromGrid = location.state?.videoId;
  const ownerIdentifier = location.state?.ownerIdentifier;
  const mode = location.state?.mode || "feed";

  const [videos, setVideos] = useState([]);
  const [muted, setMuted] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const [showComments, setShowComments] = useState(false);

  const containerRef = useRef(null);

  /* =========================
     Floating Buttons
  ========================== */
  useEffect(() => {
    setHideFloatingButtons?.(showComments);
  }, [showComments, setHideFloatingButtons]);

  /* =========================
     Lock page scroll
  ========================== */
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => (document.body.style.overflow = "auto");
  }, []);

  /* =========================
     Fetch feed
     - Nếu là owner → lấy feed có video ẩn
     - Không phải owner → feed thường
  ========================== */
  useEffect(() => {
    const fetchFeed = async () => {
      try {
        let res;

        // 🔐 TAB VIDEO ĐÃ ẨN
        if (mode === "hidden" && token) {
          res = await videoService.getHiddenVideos(token);
        }
        // 👤 CHỦ PROFILE (xem được cả hidden + public)
        else if (
          ownerIdentifier &&
          user?.identifier === ownerIdentifier &&
          token
        ) {
          res = await videoService.getUserVideoFeed(ownerIdentifier, token);
        }
        // 🌍 FEED CÔNG KHAI
        else {
          res = await videoService.getFeed();
        }

        setVideos(res.videos || []);
      } catch (err) {
        console.error("Lỗi khi tải video feed:", err);
      }
    };

    fetchFeed();
  }, [mode, ownerIdentifier, user, token]);

  /* =========================
     Scroll tới video được click
  ========================== */
  useEffect(() => {
    if (!videos.length || !videoIdFromGrid) return;

    const index = videos.findIndex((v) => v._id === videoIdFromGrid);
    if (index === -1) return;

    setTimeout(() => scrollToVideo(index), 100);
  }, [videos, videoIdFromGrid]);

  /* =========================
     Scroll logic
  ========================== */
  const scrollToVideo = (index) => {
    if (!containerRef.current) return;
    if (index < 0 || index >= videos.length) return;

    const sections = containerRef.current.querySelectorAll(".video-section");

    sections[index]?.scrollIntoView({ behavior: "smooth" });
    setCurrentIndex(index);
  };

  const handleNext = () => scrollToVideo(currentIndex + 1);
  const handlePrev = () => scrollToVideo(currentIndex - 1);

  /* =========================
     Mouse wheel
  ========================== */
  useEffect(() => {
    const handleWheel = (e) => {
      if (isScrolling) return;
      setIsScrolling(true);

      if (e.deltaY > 50) handleNext();
      else if (e.deltaY < -50) handlePrev();

      setTimeout(() => setIsScrolling(false), 700);
    };

    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => window.removeEventListener("wheel", handleWheel);
  }, [currentIndex, isScrolling]);

  /* =========================
     Render
  ========================== */
  return (
    <div className="relative h-screen w-full bg-black overflow-hidden">
      <div
        ref={containerRef}
        className="h-full w-full snap-y snap-mandatory overflow-hidden"
      >
        {videos.map((v) => (
          <div
            key={v._id}
            className={`video-section snap-start h-screen flex justify-center items-center transition-transform duration-500 ${
              showComments ? "-translate-x-[200px]" : ""
            }`}
          >
            <ShortVideoCard
              video={v}
              muted={muted}
              setMuted={setMuted}
              mode={mode}
              onShowComments={setShowComments}
              onDeleted={(id) =>
                setVideos((prev) => prev.filter((x) => x._id !== id))
              }
            />
          </div>
        ))}
      </div>

      {/* ⬆️⬇️ NAV */}
      <div
        className={`fixed top-1/2 -translate-y-1/2 flex flex-col gap-4 z-50 ${
          showComments ? "right-[420px]" : "right-6"
        }`}
      >
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="bg-black/60 p-3 rounded-full text-white disabled:opacity-30"
        >
          <ChevronUp size={28} />
        </button>

        <button
          onClick={handleNext}
          disabled={currentIndex === videos.length - 1}
          className="bg-black/60 p-3 rounded-full text-white disabled:opacity-30"
        >
          <ChevronDown size={28} />
        </button>
      </div>

      {/* 💬 COMMENTS */}
      <div
        className={`fixed top-0 right-0 h-full z-40 transition-transform duration-500 ${
          showComments ? "translate-x-0" : "translate-x-[400px]"
        }`}
      >
        <CommentSidebar
          visible={showComments}
          onClose={() => setShowComments(false)}
          videoId={videos[currentIndex]?._id}
        />
      </div>
    </div>
  );
}
