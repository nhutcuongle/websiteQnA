import { useNavigate } from "react-router-dom";

export default function VideoGrid({ videos, mode }) {
  const navigate = useNavigate();

  return (
    <div className="flex flex-wrap gap-2">
      {videos.map((v) => (
        <div
          key={v._id}
          onClick={() =>
            navigate("/videos", {
              state: {
                videoId: v._id,
                mode,
              },
            })
          }
          className="
            relative
            w-[150px]
            aspect-[9/16]
            rounded-xl
            overflow-hidden
            bg-black
            shadow-md
            hover:scale-105
            transition
            cursor-pointer
          "
        >
          <video
            src={v.videoUrl}
            muted
            autoPlay
            loop
            playsInline
            className="w-full h-full object-cover"
          />

          <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-2 py-1 text-xs text-white flex justify-between">
            <span>❤️ {v.likes?.length || 0}</span>
            <span>👁 {v.views || 0}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
