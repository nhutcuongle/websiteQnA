import { useState, useRef, useEffect } from "react";
import RecallConfirmPopup from "../UI/RecallConfirmPopup";
import MessageMenu from "../UI/MessageMenu";
import messageService from "../../services/messageService";
import socket from "../../socket";
import { MapPin } from "lucide-react";
export default function MessageItem({
  message,
  other,
  showAvatar,
  currentUserId,
  onAction,
  selectedMsgId,
  setSelectedMsgId,
  openedMenuMsgId,
  setOpenedMenuMsgId,
  setPreviewImage, // optional, passed from ChatBox
}) {
  // Normalize IDs
  const senderRaw =
    typeof message.sender === "string"
      ? message.sender
      : message.sender?._id || message.sender;
  const senderId = senderRaw != null ? String(senderRaw) : "";
  const currentId = currentUserId != null ? String(currentUserId) : "";

  const isMine = senderId !== "" && senderId === currentId;

  // Local UI state
  const [hover, setHover] = useState(false);
  const [menuPlacement, setMenuPlacement] = useState("down");
  const [confirmRecall, setConfirmRecall] = useState(false);
  const [recallForAll, setRecallForAll] = useState(false);
  const [deleteForMe, setDeleteForMe] = useState(false);

  const msgId = message.clientId || message._id; // temp or real id
  const msgIdStr = msgId != null ? String(msgId) : "";
  const selectedIdStr = selectedMsgId != null ? String(selectedMsgId) : "";
  const showFullTime = selectedIdStr === msgIdStr;
  const isMenuOpen = openedMenuMsgId === msgId;
  const msgRef = useRef();

  // Text display
  const isTextString =
    typeof message.text === "string" && message.text.trim().length > 0;
  const displayText = message.isRecalled
    ? isMine
      ? "Bạn đã thu hồi một tin nhắn"
      : "Tin nhắn đã được thu hồi"
    : isTextString
    ? message.text
    : "";

  // Toggle menu
  const toggleMenu = (e) => {
    e?.stopPropagation();
    // compute placement
    try {
      const rect = msgRef.current.getBoundingClientRect();
      const screenHeight = window.innerHeight;
      setMenuPlacement(rect.bottom > screenHeight - 150 ? "up" : "down");
    } catch (err) {
      setMenuPlacement("down");
    }
    setOpenedMenuMsgId(isMenuOpen ? null : msgId);
  };

  const handleRecallSubmit = ({
    deleteForMe = false,
    recallForAll = false,
  } = {}) => {
    onAction?.({ message, deleteForMe, recallForAll });
    setConfirmRecall(false);
    setDeleteForMe(false);
    setRecallForAll(false);
    setOpenedMenuMsgId(null);
  };

  // Pin / Unpin handler
  const handlePinToggle = async () => {
    try {
      setOpenedMenuMsgId(null);
      const isPinned = !!message.pinned;
      if (!isPinned) {
        const res = await messageService.pinMessage(
          message._id || message.clientId
        );
        const updated = res?.message || { ...message, pinned: true };
        onAction?.({ pin: true, message: updated });
      } else {
        const res = await messageService.unpinMessage(
          message._id || message.clientId
        );
        const updated = res?.message || { ...message, pinned: false };
        onAction?.({ unpin: true, message: updated });
      }
    } catch (err) {
      console.error("handlePinToggle error:", err);
    }
  };

  // Reply preview
  const renderReplyPreview = (replyTo) => {
    if (!replyTo) return null;
    const text = typeof replyTo.text === "string" ? replyTo.text : "";
    const replySender =
      replyTo.sender?.username ||
      (typeof replyTo.sender === "string" ? replyTo.sender : "Người dùng");
    const hasAttachment = replyTo.attachments && replyTo.attachments.length > 0;
    const smallAttachmentLabel = hasAttachment ? "● Đính kèm" : "";

    return (
      <div className="mb-1 border-l-2 border-gray-300 pl-2 text-xs text-gray-600 bg-gray-50 rounded p-1 max-w-[85%]">
        <div className="font-medium text-[11px] text-gray-700">
          {replySender}
        </div>
        <div className="truncate">{text || smallAttachmentLabel}</div>
      </div>
    );
  };

  // Forward preview
  const renderForwardPreview = (forwarded) => {
    if (!forwarded) return null;

    const isObj =
      typeof forwarded === "object" && (forwarded.text || forwarded.sender);
    const text =
      isObj && typeof forwarded.text === "string" ? forwarded.text : "";
    const fSender =
      isObj && forwarded.sender
        ? forwarded.sender?.username ||
          (typeof forwarded.sender === "string" ? forwarded.sender : null)
        : null;
    const hasAttachment =
      isObj && forwarded.attachments && forwarded.attachments.length > 0;
    const smallAttachmentLabel = hasAttachment ? "● Đính kèm" : "";

    if (isObj) {
      return (
        <div className="mb-1 border-l-2 border-indigo-300 pl-2 text-xs text-gray-700 bg-indigo-50 rounded p-1 max-w-[85%]">
          <div className="font-medium text-[11px] text-indigo-700">
            Chuyển tiếp{fSender ? ` từ ${fSender}` : ""}
          </div>
          <div className="truncate">{text || smallAttachmentLabel}</div>
        </div>
      );
    }

    return (
      <div className="mb-1 border-l-2 border-indigo-300 pl-2 text-xs text-gray-700 bg-indigo-50 rounded p-1 max-w-[85%]">
        <div className="font-medium text-[11px] text-indigo-700">
          Tin nhắn đã được chuyển tiếp
        </div>
      </div>
    );
  };

  // Media renderer
  const renderMedia = () => {
    const atts = message.attachments;
    if (!atts || !Array.isArray(atts) || atts.length === 0) return null;

    return atts.map((a, index) => {
      const url =
        (a && (a.url || a.path || a.secure_url || a.location)) ||
        (typeof a === "string" ? a : null);
      const type = a && a.type ? a.type : "";

      const isImage = typeof type === "string" && type.startsWith("image");
      const isVideo = typeof type === "string" && type.startsWith("video");
      const isAudio = typeof type === "string" && type.startsWith("audio");

      const lowerUrl = (url || "").toLowerCase();

      if (!type) {
        if (/\.(jpg|jpeg|png|webp|gif)$/.test(lowerUrl)) {
          return (
            <div key={index} className="mt-2">
              <img
                src={url}
                alt={`attachment-${index}`}
                className="max-w-full rounded-xl cursor-pointer"
                style={{ maxHeight: "260px" }}
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewImage?.(url);
                }}
              />
            </div>
          );
        }
        if (/\.(mp4|webm|ogg|mov)$/.test(lowerUrl)) {
          return (
            <div key={index} className="mt-2">
              <video
                src={url}
                controls
                className="max-w-full rounded-xl"
                style={{ maxHeight: "400px" }}
              />
            </div>
          );
        }
      }

      if (isImage) {
        return (
          <div key={index} className="mt-2">
            <img
              src={url}
              alt={`attachment-${index}`}
              className="max-w-full rounded-xl cursor-pointer"
              style={{ maxHeight: "260px" }}
              onClick={(e) => {
                e.stopPropagation();
                setPreviewImage?.(url);
              }}
            />
          </div>
        );
      }

      if (isVideo) {
        return (
          <div key={index} className="mt-2">
            <video
              src={url}
              controls
              className="max-w-full rounded-xl"
              style={{ maxHeight: "400px" }}
            />
          </div>
        );
      }
      if (isAudio) {
        return (
          <div
            key={index}
            className={`mt-2 px-3 py-2 rounded-2xl max-w-sm
        ${isMine ? "bg-blue-600" : "bg-gray-300"}
      `}
          >
            <audio src={url} controls className="w-72 h-10 rounded-full" />
          </div>
        );
      }

      return (
        <div key={index} className="mt-2">
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 underline break-all"
          >
            Tệp đính kèm
          </a>
        </div>
      );
    });
  };

  // Reactions renderer (grouped)
  const renderReactions = () => {
    const reactions = Array.isArray(message.reactions) ? message.reactions : [];
    if (reactions.length === 0) return null;

    const grouped = reactions.reduce((acc, r) => {
      const emoji = r.emoji;
      let userId = null;
      if (r.user) {
        if (typeof r.user === "string") userId = String(r.user);
        else if (r.user._id) userId = String(r.user._id);
        else userId = String(r.user);
      }
      if (!acc[emoji]) acc[emoji] = { count: 0, users: new Set() };
      acc[emoji].count += 1;
      if (userId) acc[emoji].users.add(String(userId));
      return acc;
    }, {});

    return (
      <div className="flex gap-2 mt-2 items-center">
        {Object.keys(grouped).map((emoji) => {
          const data = grouped[emoji];
          const reactedByMe = data.users.has(String(currentId));
          return (
            <button
              key={emoji}
              onClick={(e) => {
                e.stopPropagation();
                onAction?.({ react: true, message, emoji });
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs border ${
                reactedByMe
                  ? "bg-yellow-100 border-yellow-300"
                  : "bg-gray-100 border-gray-200"
              }`}
              title={`${data.count} phản ứng`}
              aria-label={`reaction-${emoji}`}
            >
              <span>{emoji}</span>
              <span className="text-gray-700">{data.count}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      id={`message-${message._id || message.clientId}`}
      data-msgid={message._id || message.clientId}
      className="flex items-end gap-2 max-w-full relative"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => setSelectedMsgId(selectedMsgId === msgId ? null : msgId)}
    >
      <div className="w-10 flex-shrink-0 flex justify-center">
        {!isMine && showAvatar && (
          <img
            src={
              other?.avatar ||
              "https://vnn-imgs-f.vgcloud.vn/2020/03/23/11/trend-avatar-1.jpg"
            }
            className="w-8 h-8 rounded-full object-cover"
            alt="avatar"
          />
        )}
      </div>

      <div
        ref={msgRef}
        className={`relative px-4 py-3 text-sm leading-snug cursor-pointer rounded-2xl max-w-[70%] break-words
          ${
            isMine
              ? "bg-blue-500 text-white rounded-br-none ml-auto"
              : "bg-gray-200 text-gray-900 rounded-bl-none"
          }
          ${message.isRecalled ? "italic text-gray-500 bg-gray-200" : ""}`}
      >
        {message.isRecalled ? (
          <div>
            {displayText ||
              (isMine
                ? "Bạn đã thu hồi một tin nhắn"
                : "Tin nhắn đã được thu hồi")}
          </div>
        ) : (
          <>
            {message.forwardedFrom &&
              renderForwardPreview(message.forwardedFrom)}
            {message.replyTo && renderReplyPreview(message.replyTo)}
            {isTextString && (
              <div className="whitespace-pre-wrap">{message.text}</div>
            )}
            {renderMedia()}
            {renderReactions()}
          </>
        )}

        {message.pinned && !message.isRecalled && (
          <div className="absolute -top-2 right-1 flex items-center gap-1 bg-yellow-50 px-1.5 py-0.5 rounded-full shadow-sm">
            <MapPin size={12} className="text-yellow-400" />
            <span className="text-[10px] text-yellow-500 font-medium">
              Ghim
            </span>
          </div>
        )}

        {message.isEdited && !message.isRecalled && (
          <div className="text-[10px] text-gray-200 mt-1 text-right opacity-70">
            Đã chỉnh sửa
          </div>
        )}

        {hover && !message.isRecalled && (
          <div
            className={`absolute top-1/2 -translate-y-1/2 cursor-pointer text-2xl font-bold z-30 ${
              isMine ? "-left-12" : "-right-12"
            } text-gray-700`}
            onClick={(e) => {
              e.stopPropagation();
              toggleMenu(e);
            }}
            aria-hidden
          >
            ⋮
          </div>
        )}

        {isMenuOpen && (
          <div onClick={(e) => e.stopPropagation()}>
            <MessageMenu
              isMine={isMine}
              isRecalled={message.isRecalled}
              onUnsend={() => setConfirmRecall(true)}
              onEdit={() => {
                setOpenedMenuMsgId(null);
                onAction?.({ edit: true, message });
              }}
              onReply={() => {
                setOpenedMenuMsgId(null);
                onAction?.({ reply: true, message });
              }}
              onForward={() => {
                setOpenedMenuMsgId(null);
                onAction?.({ forward: true, message });
              }}
              // MessageMenu should call onReact(emoji) when an emoji is chosen from its picker
              onReact={(emoji) => {
                setOpenedMenuMsgId(null);
                onAction?.({ react: true, message, emoji });
              }}
              onRemoveForMe={() => {
                handleRecallSubmit({ deleteForMe: true });
              }}
              onReport={() => console.log("Report")}
              placement={menuPlacement}
              alignRight={isMine}
              onPinToggle={handlePinToggle}
              isPinned={!!message.pinned}
            />
          </div>
        )}

        {confirmRecall && (
          <RecallConfirmPopup
            open={confirmRecall}
            recallForAll={recallForAll}
            setRecallForAll={setRecallForAll}
            deleteForMe={deleteForMe}
            setDeleteForMe={setDeleteForMe}
            onCancel={() => setConfirmRecall(false)}
            onSubmit={handleRecallSubmit}
          />
        )}

        {showFullTime && (
          <div className="text-xs text-gray-500 mt-1">
            {message.timestampLabel}
          </div>
        )}
      </div>
    </div>
  );
}
