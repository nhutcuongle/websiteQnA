import { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { SocketContext } from "../../../context/SocketContext";
import { useAuth } from "../../../context/AuthContext";

import ChatBoxHeader from "./ChatBoxHeader";
import ChatBoxMessages from "./ChatBoxMessages";
import ChatBoxStatus from "./ChatBoxStatus";
import ChatBoxInput from "./ChatBoxInput";
import ForwardModal from "../ForwardModal";
import GroupManageModal from "../GroupManageModal";
import { MapPin } from "lucide-react";
import messageService from "../../../services/messageService";
import conversationService from "../../../services/conversationService";
import { computeTimestamps } from "../../../utils/timeUtils";

export default function ChatBox({
  conversation,
  currentUserId,
  onMessageSent,
}) {
  const { user } = useAuth();
  const { socket } = useContext(SocketContext);
  const navigate = useNavigate();

  // ---- states ----
  const [messages, setMessages] = useState([]);
  const [pinnedMessages, setPinnedMessages] = useState([]); // pinned list
  const [text, setText] = useState("");
  const [previewImage, setPreviewImage] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [replyingMessage, setReplyingMessage] = useState(null);
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [status, setStatus] = useState(conversation?.status || "active");
  const [sending, setSending] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const [openedMenuMsgId, setOpenedMenuMsgId] = useState(null);

  // Group manage modal open
  const [manageOpen, setManageOpen] = useState(false);

  // `other` participant (for 1:1 conversation)
  const other = conversation?.participants?.find(
    (p) => (typeof p === "string" ? p : p?._id) !== user._id
  );

  const isRecipient =
    conversation?.requestedTo === user._id ||
    conversation?.requestedTo?._id === user._id;

  // Helper: load pinned messages for conversation
  const loadPinnedMessages = async (convId) => {
    if (!convId) {
      setPinnedMessages([]);
      return;
    }
    try {
      const res =
        typeof messageService.getPinnedMessages === "function"
          ? await messageService.getPinnedMessages(convId)
          : null;
      const pinned = Array.isArray(res)
        ? res
        : res?.pinned || res?.messages || [];
      setPinnedMessages(pinned || []);
    } catch (err) {
      console.error("[ChatBox] loadPinnedMessages error:", err);
      setPinnedMessages([]);
    }
  };

  // Load messages when conversation changes
  useEffect(() => {
    const loadMessages = async () => {
      if (
        !conversation?._id ||
        (typeof conversation._id === "string" &&
          conversation._id.startsWith("temp-"))
      ) {
        setMessages([]);
        setPinnedMessages([]);
        setStatus("active");
        return;
      }
      try {
        const res = await messageService.getMessages(conversation._id);
        setMessages(computeTimestamps(res.messages || []));
        setStatus(res.status || "active");
        await loadPinnedMessages(conversation._id);
      } catch (err) {
        console.error("[ChatBox] loadMessages error:", err);
      }
    };
    loadMessages();
    setSelectedMsgId(null);
    setOpenedMenuMsgId(null);
    setReplyingMessage(null);
  }, [conversation && conversation._id]);

  // join/leave conversation room
  useEffect(() => {
    if (!socket || !conversation?._id) return;

    try {
      socket.emit("join_conversation", { conversationId: conversation._id });
      console.log("[socket] emitted join_conversation", conversation._id);
    } catch (e) {
      console.warn("[socket] join_conversation emit failed", e);
    }

    return () => {
      try {
        if (socket && conversation?._id) {
          socket.emit("leave_conversation", {
            conversationId: conversation._id,
          });
          console.log("[socket] emitted leave_conversation", conversation._id);
        }
      } catch (e) {
        console.warn("[socket] leave_conversation emit failed", e);
      }
    };
  }, [socket, conversation && conversation._id]);
  // ✅ MARK AS READ KHI ĐANG MỞ CHAT & CÓ TIN MỚI
  useEffect(() => {
    if (!conversation?._id) return;
    if (messages.length === 0) return;

    messageService.markAsRead(conversation._id);
  }, [conversation?._id, messages.length]);

  // socket event handlers
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (data) => {
      if (!data) return;
      if (String(data.conversationId) !== String(conversation?._id)) return;
      const incoming = data.message;
      if (!incoming) return;

      setMessages((prev) => {
        const already = (prev || []).some((m) => {
          if (incoming._id && m._id && String(m._id) === String(incoming._id))
            return true;
          if (
            incoming.clientId &&
            m.clientId &&
            String(m.clientId) === String(incoming.clientId)
          )
            return true;
          if (
            incoming._id &&
            m.clientId &&
            String(m.clientId) === String(incoming.clientId)
          )
            return true;
          return false;
        });

        if (already) {
          const clientId = incoming.clientId ?? null;
          if (clientId)
            return prev.map((m) => (m.clientId === clientId ? incoming : m));
          return prev;
        }

        return computeTimestamps([...(prev || []), incoming]);
      });
    };

    const handleEdited = ({ messageId, text: newText }) => {
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(messageId)
            ? { ...m, text: newText, isEdited: true }
            : m
        )
      );
    };

    const handleRecalled = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(messageId)
            ? { ...m, isRecalled: true, text: "" }
            : m
        )
      );
    };

    const handleReacted = ({ messageId, reactions }) => {
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(messageId) ? { ...m, reactions } : m
        )
      );
    };

    const handlePinned = (data) => {
      try {
        if (!data) return;
        const mid = data.messageId || (data.message && data.message._id);
        if (!mid) return;
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(mid)
              ? data.message
                ? data.message
                : {
                    ...m,
                    pinned: true,
                    pinnedAt: data.pinnedAt,
                    pinnedBy: data.pinnedBy,
                  }
              : m
          )
        );
        if (
          String(conversation?._id) ===
          String(
            data.message?.conversation ||
              data.conversationId ||
              conversation?._id
          )
        ) {
          loadPinnedMessages(conversation._id);
        }
      } catch (e) {
        console.error("[socket] handlePinned error", e);
      }
    };

    const handleUnpinned = (data) => {
      try {
        if (!data) return;
        const mid = data.messageId;
        if (!mid) return;
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(mid)
              ? { ...m, pinned: false, pinnedAt: null, pinnedBy: null }
              : m
          )
        );
        if (
          String(conversation?._id) ===
          String(
            data.conversationId ||
              data.message?.conversation ||
              conversation?._id
          )
        ) {
          loadPinnedMessages(conversation._id);
        }
      } catch (e) {
        console.error("[socket] handleUnpinned error", e);
      }
    };

    socket.on("new_message", handleNewMessage);
    socket.on("message_edited", handleEdited);
    socket.on("message_recalled", handleRecalled);
    socket.on("message_reacted", handleReacted);
    socket.on("message_pinned", handlePinned);
    socket.on("message_unpinned", handleUnpinned);

    return () => {
      socket.off("new_message", handleNewMessage);
      socket.off("message_edited", handleEdited);
      socket.off("message_recalled", handleRecalled);
      socket.off("message_reacted", handleReacted);
      socket.off("message_pinned", handlePinned);
      socket.off("message_unpinned", handleUnpinned);
    };
  }, [socket, conversation && conversation._id]);

  // Jump to a message in DOM (scroll into view) and highlight briefly
  const jumpToMessage = (messageId) => {
    if (!messageId) return;
    const el = document.getElementById(`message-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-4", "ring-yellow-300");
      setTimeout(() => el.classList.remove("ring-4", "ring-yellow-300"), 1200);
      return;
    }
    const el2 = document.querySelector(`[data-msgid="${messageId}"]`);
    if (el2) {
      el2.scrollIntoView({ behavior: "smooth", block: "center" });
      el2.classList.add("ring-4", "ring-yellow-300");
      setTimeout(() => el2.classList.remove("ring-4", "ring-yellow-300"), 1200);
      return;
    }
    console.warn("[ChatBox] jumpToMessage: element not found for", messageId);
  };

  // ---------- Group actions: leave / manage ----------
  const handleLeave = async (conv) => {
    if (!conv || !conv._id) return;
    if (!confirm("Bạn có chắc muốn rời nhóm này?")) return;
    try {
      if (
        conversationService &&
        typeof conversationService.leaveGroup === "function"
      ) {
        await conversationService.leaveGroup(conv._id);
      } else {
        const res = await fetch(`/api/conversations/${conv._id}/leave`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
            "Content-Type": "application/json",
          },
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Leave failed: ${res.status} ${text}`);
        }
      }

      try {
        window.dispatchEvent(
          new CustomEvent("app:conversation_deleted", {
            detail: { conversationId: conv._id },
          })
        );
      } catch (e) {}

      navigate("/messages");
    } catch (err) {
      console.error("[ChatBox] leaveGroup failed:", err);
      alert("Rời nhóm thất bại. Vui lòng thử lại.");
    }
  };

  const handleManage = (conv) => {
    setManageOpen(true);
  };

  // Send text (including reply)
  const handleSend = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!text?.trim() || sending) return;

    if (editingMessage) {
      try {
        await messageService.editMessage(editingMessage._id, text);
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(editingMessage._id)
              ? { ...m, text, isEdited: true }
              : m
          )
        );
        setEditingMessage(null);
        setText("");
      } catch (err) {
        console.error("[ChatBox] edit send error:", err);
      }
      return;
    }

    const recipient = (conversation?.participants || []).find(
      (p) => (typeof p === "string" ? p : p?._id) !== user._id
    );
    const recipientId =
      typeof recipient === "string" ? recipient : recipient?._id;

    const clientId = Date.now();

    const tempMessage = {
      clientId,
      _id: `temp-${clientId}`,
      sender: user._id,
      text,
      createdAt: new Date(),
      pending: true,
      attachments: [],
      replyTo: replyingMessage
        ? replyingMessage._id || replyingMessage.clientId
        : null,
    };

    setMessages((prev) => [...prev, tempMessage]);
    setText("");
    setSending(true);

    try {
      let res;
      if (!conversation?._id) {
        if (conversationService?.startConversation) {
          res = await conversationService.startConversation(
            recipientId,
            tempMessage.text
          );
          if (res?.conversation) {
            setMessages((prev) =>
              prev.map((m) =>
                m.clientId === clientId ? { ...res.message, clientId } : m
              )
            );
            onMessageSent?.(
              res.conversation._id,
              res.message,
              res.conversation.participants
            );
            conversation._id = res.conversation._id; // update local ref
          }
        } else {
          console.warn(
            "[ChatBox] no startConversation available in conversationService"
          );
        }
      } else {
        res = await messageService.sendMessage(
          conversation._id,
          recipientId,
          tempMessage.text,
          { replyTo: tempMessage.replyTo }
        );
        if (res?.message) {
          setMessages((prev) =>
            prev.map((m) =>
              m.clientId === clientId ? { ...res.message, clientId } : m
            )
          );
          onMessageSent?.(conversation._id, res.message);
        }
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.clientId !== clientId));
      console.error("[ChatBox] handleSend error:", err);
    } finally {
      setSending(false);
      setReplyingMessage(null);
    }
  };

  // Send file (image/video/audio)
  const handleSendFile = async (file) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("conversationId", conversation?._id);
      const recipient = (conversation?.participants || []).find(
        (p) => (typeof p === "string" ? p : p?._id) !== user._id
      );
      fd.append(
        "recipientId",
        typeof recipient === "string" ? recipient : recipient?._id
      );

      const res = await messageService.sendFileMessage(fd);
      if (res?.message) setMessages((prev) => [...prev, res.message]);
    } catch (err) {
      console.error("handleSendFile error:", err);
    }
  };

  // Handle actions from MessageItem
  const handleMessageAction = async (action) => {
    console.log("[ChatBox] handleMessageAction received:", action);
    const { message } = action || {};
    if (!message) return;

    setOpenedMenuMsgId(null);

    if (action.edit) {
      setEditingMessage(message);
      setText(message.text || "");
      return;
    }

    if (action.reply) {
      setReplyingMessage(message);
      return;
    }

    if (action.forward) {
      setForwardingMessage(message);
      return;
    }

    if (action.pin) {
      const updatedMsg = action.message;
      if (updatedMsg)
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(updatedMsg._id) ? updatedMsg : m
          )
        );
      else
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(message._id) ? { ...m, pinned: true } : m
          )
        );
      loadPinnedMessages(conversation._id);
      return;
    }

    if (action.unpin) {
      const updatedMsg = action.message;
      if (updatedMsg)
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(updatedMsg._id) ? updatedMsg : m
          )
        );
      else
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(message._id)
              ? { ...m, pinned: false, pinnedAt: null, pinnedBy: null }
              : m
          )
        );
      loadPinnedMessages(conversation._id);
      return;
    }

    if (action.externalUpdate) {
      const updated = action.externalUpdate;
      setMessages((prev) =>
        prev.map((m) => (String(m._id) === String(updated._id) ? updated : m))
      );
      if (updated.pinned !== undefined) loadPinnedMessages(conversation._id);
      return;
    }

    if (action.react) {
      const emoji = action.emoji || "👍";
      try {
        const res = await messageService.reactMessage(message._id, emoji);
        const reactions = res?.reactions || null;
        const normalized = Array.isArray(reactions)
          ? reactions.map((r) => ({
              user:
                r.user && (r.user._id || r.user)
                  ? r.user._id || r.user
                  : r.user,
              emoji: r.emoji,
              createdAt: r.createdAt,
            }))
          : [];
        if (normalized.length || reactions !== null)
          setMessages((prev) =>
            prev.map((m) =>
              String(m._id) === String(message._id)
                ? { ...m, reactions: normalized }
                : m
            )
          );
        else {
          setMessages((prev) =>
            prev.map((m) => {
              if (String(m._id) !== String(message._id)) return m;
              const old = Array.isArray(m.reactions) ? [...m.reactions] : [];
              const existingIdx = old.findIndex(
                (r) =>
                  String(r.user) === String(user._id || user) &&
                  r.emoji === emoji
              );
              if (existingIdx >= 0) old.splice(existingIdx, 1);
              else
                old.push({
                  user: user._id || user,
                  emoji,
                  createdAt: new Date().toISOString(),
                });
              return { ...m, reactions: old };
            })
          );
        }
      } catch (err) {
        console.error("[ChatBox] reactMessage failed:", err);
      }
      return;
    }

    if (action.recallForAll || action.recall) {
      try {
        await messageService.recallMessage(message._id);
        setMessages((prev) =>
          prev.map((m) =>
            String(m._id) === String(message._id)
              ? { ...m, isRecalled: true, text: "" }
              : m
          )
        );
      } catch (err) {
        console.error("[ChatBox] recall error", err);
      }
      return;
    }

    if (action.deleteForMe || action.removeForMe) {
      try {
        await messageService.deleteMessageLocal(message._id);
        setMessages((prev) =>
          prev.filter((m) => String(m._id) !== String(message._id))
        );
      } catch (err) {
        console.error("[ChatBox] deleteForMe error", err);
      }
      return;
    }

    console.warn("[ChatBox] Unknown action:", action);
  };

  // Forward modal callback: perform forward via API
  const performForward = async (targetConversationId) => {
    if (!forwardingMessage) return;
    try {
      if (typeof messageService.forwardMessage === "function") {
        const res = await messageService.forwardMessage({
          targetConversationId,
          sourceMessageId: forwardingMessage._id,
        });
        if (res && res.message) {
          if (String(targetConversationId) === String(conversation?._id))
            setMessages((prev) => computeTimestamps([...prev, res.message]));
        }
        setForwardingMessage(null);
      } else {
        console.warn("[ChatBox] messageService.forwardMessage not implemented");
        setForwardingMessage(null);
      }
    } catch (err) {
      console.error("[ChatBox] forward failed:", err);
      setForwardingMessage(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200">
      <ChatBoxHeader
        conversation={conversation}
        other={other}
        currentUserId={user._id}
        isTyping={false}
        onLeave={handleLeave}
        onManage={handleManage}
      />

      <GroupManageModal
        open={manageOpen}
        conversation={conversation}
        currentUserId={user._id}
        onClose={() => setManageOpen(false)}
        onUpdated={(changes) => {
          if (changes && typeof changes === "object")
            Object.assign(conversation, changes);
        }}
      />

      {pinnedMessages && pinnedMessages.length > 0 && (
        <div className="px-4 py-2 bg-gray-800 text-white border-b border-gray-700 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            {(() => {
              const pm = pinnedMessages[0];
              const sender =
                pm?.sender?.username ||
                (typeof pm?.sender === "string" ? pm?.sender : "Người dùng");
              const textPreview = typeof pm?.text === "string" ? pm.text : "";
              const thumb =
                pm?.attachments && pm.attachments.length > 0
                  ? pm.attachments[0].url || pm.attachments[0]
                  : null;
              return (
                <button
                  onClick={() => jumpToMessage(pm._id || pm.clientId)}
                  className="flex items-center gap-3 w-full text-left"
                >
                  <span className="text-yellow-400 mr-1">
                    <MapPin size={16} />
                  </span>
                  <div className="truncate">
                    <div className="text-sm font-medium">{sender}</div>
                    <div className="text-xs opacity-80 truncate">
                      {textPreview ||
                        (thumb ? "Đã ghim một tệp" : "Tin nhắn đã ghim")}
                    </div>
                  </div>
                </button>
              );
            })()}
          </div>
          <div className="text-xs opacity-80">Ghim</div>
        </div>
      )}

      <ChatBoxMessages
        messages={messages}
        other={other}
        currentUserId={user._id}
        selectedMsgId={selectedMsgId}
        setSelectedMsgId={setSelectedMsgId}
        openedMenuMsgId={openedMenuMsgId}
        setOpenedMenuMsgId={setOpenedMenuMsgId}
        onMessageAction={handleMessageAction}
        setPreviewImage={setPreviewImage}
      />

      <ChatBoxStatus
        status={status}
        isRecipient={isRecipient}
        other={other}
        onAccept={async () => {
          try {
            await conversationService.acceptRequest(conversation._id);
            setStatus("active");
          } catch (e) {
            console.error("[ChatBox] accept request failed", e);
          }
        }}
        onReject={async () => {
          try {
            await conversationService.rejectRequest(conversation._id);
            setStatus("rejected");
          } catch (e) {
            console.error("[ChatBox] reject request failed", e);
          }
        }}
      />

      {(status === "active" || (status === "pending" && !isRecipient)) && (
        <ChatBoxInput
          text={text}
          setText={setText}
          onSend={handleSend}
          sending={sending}
          editingMessage={editingMessage}
          cancelEdit={() => {
            setEditingMessage(null);
            setText("");
          }}
          onFile={handleSendFile}
          replyingMessage={replyingMessage}
          cancelReply={() => setReplyingMessage(null)}
        />
      )}

      {previewImage && (
        <div
          className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50"
          onClick={() => setPreviewImage(null)}
        >
          <img
            src={previewImage}
            className="max-h-[90vh] max-w-[90vw] rounded-xl shadow-2xl"
            alt="preview"
          />
        </div>
      )}

      {forwardingMessage && (
        <ForwardModal
          open={Boolean(forwardingMessage)}
          message={forwardingMessage}
          currentUserId={user._id}
          currentConversationId={conversation?._id}
          onClose={() => setForwardingMessage(null)}
          onForwarded={(resOrId) => {
            if (resOrId && resOrId.targetConversationId)
              performForward(resOrId.targetConversationId);
          }}
        />
      )}
    </div>
  );
}
