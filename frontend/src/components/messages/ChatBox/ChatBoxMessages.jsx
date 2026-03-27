// frontend/src/components/ChatBoxMessages.jsx
import { useEffect, useRef } from "react";
import ChatBoxMessageItem from "./ChatBoxMessageItem";

export default function ChatBoxMessages({
  messages = [],
  other,
  currentUserId,
  selectedMsgId,
  setSelectedMsgId,
  openedMenuMsgId,
  setOpenedMenuMsgId,
  onMessageAction,
  setPreviewImage,
}) {
  const messagesEndRef = useRef();
  const containerRef = useRef();

  // Scroll xuống cuối khi messages thay đổi
  useEffect(() => {
    try {
      if (containerRef.current) {
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 0);
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    } catch (e) {
      console.warn("scroll error", e);
    }
  }, [messages]);

  // Dedupe messages by stable id (prefer _id, then clientId)
  const dedupeMessages = (arr) => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const m = arr[i];
      const id = m?._id ?? m?.clientId ?? null;
      if (id) {
        if (seen.has(String(id))) continue;
        seen.add(String(id));
        out.push(m);
      } else {
        // fallback: use JSON string as proxy for identity (best-effort)
        const str = JSON.stringify(m);
        if (seen.has(str)) continue;
        seen.add(str);
        out.push(m);
      }
    }
    return out;
  };

  const list = dedupeMessages(messages);

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto p-4 space-y-2">
      {list.map((msg, idx) => {
        const nextMsg = list[idx + 1];
        const currentSenderId = typeof msg.sender === "string" ? msg.sender : msg.sender?._id;
        const nextSenderId = typeof nextMsg?.sender === "string" ? nextMsg.sender : nextMsg?.sender?._id;
        const showAvatar = !nextMsg || currentSenderId !== nextSenderId;

        const keyId = msg._id ?? msg.clientId ?? `fallback-${idx}`;

        return (
          <ChatBoxMessageItem
            key={keyId}
            message={msg}
            other={other}
            showAvatar={showAvatar && !msg.isRecalled}
            currentUserId={currentUserId}
            onAction={onMessageAction}
            selectedMsgId={selectedMsgId}
            setSelectedMsgId={setSelectedMsgId}
            openedMenuMsgId={openedMenuMsgId}
            setOpenedMenuMsgId={setOpenedMenuMsgId}
            setPreviewImage={setPreviewImage}
          />
        );
      })}
      <div ref={messagesEndRef} />
    </div>
  );
}
