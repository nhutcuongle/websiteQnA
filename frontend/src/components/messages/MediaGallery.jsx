import React, { useEffect, useState } from "react";

export default function MediaGallery({ open, items = [], startIndex = 0, onClose, onDownload }) {
  const [index, setIndex] = useState(startIndex);

  useEffect(() => {
    if (open) setIndex(startIndex || 0);
  }, [open, startIndex]);

  useEffect(() => {
    const onKey = (e) => {
      if (!open) return;
      if (e.key === "Escape") onClose?.();
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setIndex((i) => Math.min(items.length - 1, i + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items.length, onClose]);

  if (!open) return null;

  // If open but no items -> show friendly empty state
  if (!items || items.length === 0) {
    return (
      <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 p-4">
        <div className="relative max-w-lg w-full bg-white rounded-lg shadow-lg p-6 text-center">
          <button
            onClick={onClose}
            className="absolute top-2 right-2 text-xl p-2 hover:bg-gray-200 rounded-full"
            aria-label="Đóng"
          >
            ✖
          </button>

          <div className="text-gray-800 text-lg font-medium mb-2">Không có ảnh hoặc video</div>
          <div className="text-sm text-gray-500 mb-4">
            Trong cuộc trò chuyện này hiện chưa có ảnh hoặc video nào để hiển thị.
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    );
  }

  const item = items[index];

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 p-4">
      <div className="relative max-w-5xl w-full max-h-full bg-white rounded-lg shadow-lg flex flex-col overflow-hidden">
        {/* header */}
        <div className="flex items-center justify-between p-2 border-b">
          <div className="text-sm text-gray-700">
            {index + 1} / {items.length} {item?.senderName ? `· ${item.senderName}` : ""}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onDownload?.(item)}
              className="px-2 py-1 rounded hover:bg-gray-100"
              title="Tải xuống"
            >
              Phóng to
            </button>
            <button
              onClick={() => onClose?.()}
              className="px-2 py-1 rounded hover:bg-gray-100"
              title="Đóng"
            >
              Đóng
            </button>
          </div>
        </div>

        {/* content */}
        <div className="flex-1 flex items-center justify-center bg-black relative">
          <button
            className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/20 hover:bg-white/30"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            aria-label="Prev"
          >
            ‹
          </button>

          <div className="max-h-[80vh] max-w-full p-4 flex items-center justify-center">
            {item.type === "video" ? (
              <video
                controls
                src={item.url}
                className="max-h-[80vh] max-w-full rounded-lg"
              />
            ) : (
              <img
                src={item.url}
                alt={item.caption || ""}
                className="max-h-[80vh] max-w-full rounded-lg object-contain"
              />
            )}
          </div>

          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/20 hover:bg-white/30"
            onClick={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
            aria-label="Next"
          >
            ›
          </button>
        </div>

        {/* footer: caption/time */}
        <div className="p-3 border-t text-sm text-gray-600">
          <div>{item?.caption || ""}</div>
          <div className="text-xs text-gray-400 mt-1">
            {item?.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
          </div>
        </div>
      </div>
    </div>
  );
}
