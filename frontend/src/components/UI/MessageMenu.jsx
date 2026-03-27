// frontend/src/components/messages/UI/MessageMenu.jsx
import React, { useState } from "react";
import { MapPin, Slash } from "lucide-react";

export default function MessageMenu({
  isMine,
  isRecalled,
  onUnsend,
  onEdit,
  onRemoveForMe,
  onReport,
  onReply,
  onForward,
  onReact,
  // new props
  onPinToggle,
  isPinned = false,
  placement = "down",
  alignRight = false,
}) {
  const [showPicker, setShowPicker] = useState(false);

  // simple emoji set - mở rộng tuỳ bạn
  const emojis = [
    "👍",
    "❤️",
    "😂",
    "😮",
    "😢",
    "😡",
    "👏",
    "🎉",
    "🙏",
    "🔥",
    "😄",
    "🤩",
  ];

  // wrapper để stopPropagation + log + gọi handler
  const wrap = (name, fn) => (e) => {
    if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    try {
      console.log(`[MessageMenu] ${name} clicked`);
    } catch (err) {}
    if (typeof fn === "function") fn();
  };

  // khi chọn emoji từ picker
  const handleEmojiClick = (e, emoji) => {
    if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    setShowPicker(false);
    console.log("[MessageMenu] emoji chosen:", emoji);
    if (typeof onReact === "function") onReact(emoji);
  };

  return (
    <div
      className={`absolute z-40 w-44 rounded-lg shadow-lg bg-white text-gray-900 ${
        placement === "up" ? "bottom-full mb-2" : "top-0 mt-2"
      }`}
      style={{
        right: alignRight ? "0.25rem" : "auto",
        left: alignRight ? "auto" : "0.25rem",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <ul className="divide-y">
        {!isRecalled && isMine && (
          <>
            <li
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
              onClick={wrap("onUnsend", onUnsend)}
            >
              Thu hồi
            </li>
            <li
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
              onClick={wrap("onEdit", onEdit)}
            >
              Chỉnh sửa
            </li>
          </>
        )}

        {!isRecalled && (
          <>
            <li
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer flex justify-between items-center"
              onClick={(e) => {
                e.stopPropagation();
                setShowPicker((s) => !s);
                console.log(
                  "[MessageMenu] toggle emoji picker ->",
                  !showPicker
                );
              }}
            >
              <span>Thả cảm xúc</span>
              <span className="text-sm opacity-70">😊</span>
            </li>

            {showPicker && (
              <li className="px-3 py-2 bg-white">
                <div className="flex flex-wrap gap-2">
                  {emojis.map((em) => (
                    <button
                      key={em}
                      onClick={(e) => handleEmojiClick(e, em)}
                      className="px-2 py-1 rounded-md hover:bg-gray-100 text-lg"
                      aria-label={`emoji-${em}`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </li>
            )}

            <li
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
              onClick={wrap("onReply", onReply)}
            >
              Trả lời
            </li>
            <li
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
              onClick={wrap("onForward", onForward)}
            >
              Chuyển tiếp
            </li>

            <li
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer flex justify-between items-center"
              onClick={wrap("onPinToggle", onPinToggle)}
            >
              <span>{isPinned ? "Bỏ ghim" : "Ghim"}</span>
              <span className="text-sm opacity-70">
                {isPinned && <MapPin size={14} className="text-yellow-400" />}
              </span>
            </li>
          </>
        )}

        <li
          className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
          onClick={wrap("onRemoveForMe", onRemoveForMe)}
        >
          Xóa phía bạn
        </li>
        <li
          className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-red-600"
          onClick={wrap("onReport", onReport)}
        >
          Báo cáo
        </li>
      </ul>
    </div>
  );
}
