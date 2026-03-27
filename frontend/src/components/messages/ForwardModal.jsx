// frontend/src/components/messages/ForwardModal.jsx
import { useEffect, useState } from "react";
import conversationService from "../../services/conversationService";
import messageService from "../../services/messageService";

/**
 * Props:
 *  - open (bool)
 *  - onClose (fn)
 *  - message (object)  // the message to forward
 *  - currentUserId (string) // id of logged-in user
 *  - currentConversationId (string) optional -> to exclude forwarding into same conv
 *  - onForwarded (fn) optional -> (res) called after successful forward
 */
export default function ForwardModal({
  open,
  onClose,
  message,
  currentUserId,
  currentConversationId = null,
  onForwarded,
}) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sendingConvId, setSendingConvId] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    setError(null);
    setQuery("");
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadConversations = async () => {
    setLoading(true);
    setConversations([]);
    try {
      // conversationService.getConversations may return either array or { conversations: [] }
      const res = await conversationService.getConversations();
      const list = Array.isArray(res)
        ? res
        : res?.conversations || res?.data || [];

      // Filter: remove the conversation that equals currentConversationId (if provided)
      const filtered = list.filter((c) => {
        if (!c) return false;
        if (currentConversationId && String(c._id) === String(currentConversationId)) return false;
        // ensure conversation has participants other than current user
        const others = (c.participants || []).filter(
          (p) => String(p._id || p) !== String(currentUserId)
        );
        return others.length > 0;
      });

      setConversations(filtered);
    } catch (err) {
      console.error("loadConversations error:", err);
      setError("Không thể tải danh sách hội thoại");
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  const handleForward = async (convId) => {
    if (!message?._id || sendingConvId) return;
    setSendingConvId(convId);
    setError(null);

    try {
      const res = await messageService.forwardMessage({
        targetConversationId: convId,
        sourceMessageId: message._id,
      });

      console.log("forward response:", res);

      // handle different backend shapes
      const ok = res && (res.success === true || res.message || res.conversation || res.status === 200);

      if (!ok) {
        // backend returned null or unexpected shape
        throw new Error("Forward failed (no success response)");
      }

      // optional callback
      if (typeof onForwarded === "function") {
        try {
          onForwarded(res);
        } catch (e) {
          console.warn("onForwarded callback threw:", e);
        }
      }

      // close modal after success
      onClose?.();
    } catch (err) {
      console.error("forward error:", err);
      setError("Chuyển tiếp thất bại. Vui lòng thử lại.");
    } finally {
      setSendingConvId(null);
    }
  };

  if (!open) return null;

  const visibleConversations = conversations.filter((c) => {
    if (!query) return true;
    const text = query.trim().toLowerCase();
    const names = (c.participants || [])
      .map((p) => (p.username || p.identifier || "").toString().toLowerCase())
      .join(" ");
    return names.includes(text);
  });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white w-[92%] max-w-lg rounded-xl p-4 shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Chuyển tiếp tin nhắn</h2>
          <button
            className="text-sm text-gray-600 hover:text-gray-800"
            onClick={onClose}
            disabled={Boolean(sendingConvId)}
          >
            Đóng
          </button>
        </div>

        <div className="mb-3">
          <div className="text-sm text-gray-700 mb-2">Chuyển tiếp:</div>
          <div className="p-2 border rounded bg-gray-50 text-sm text-gray-800">
            {message?.text ? (
              <div className="truncate">{message.text}</div>
            ) : message?.attachments?.length > 0 ? (
              <div className="text-gray-600">● Tin nhắn có đính kèm</div>
            ) : (
              <div className="text-gray-600">(Không có nội dung)</div>
            )}
          </div>
        </div>

        <div className="mb-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm người hoặc cuộc trò chuyện..."
            className="w-full px-3 py-2 border rounded focus:outline-none"
            disabled={loading || Boolean(sendingConvId)}
          />
        </div>

        {loading ? (
          <div className="py-6 text-center">Đang tải danh sách hội thoại...</div>
        ) : (
          <>
            {visibleConversations.length === 0 ? (
              <div className="py-6 text-center text-gray-500">
                {conversations.length <= 1
                  ? "Bạn không còn ai khác để chuyển tiếp"
                  : "Không tìm thấy kết quả"}
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2">
                {visibleConversations.map((c) => {
                  const others = (c.participants || []).filter(
                    (p) => String(p._id || p) !== String(currentUserId)
                  );

                  const displayName =
                    others.length === 0
                      ? "Cuộc trò chuyện"
                      : others.length === 1
                      ? (others[0].username || others[0].identifier || "Người dùng")
                      : others.map((p) => p.username || p.identifier || p._id).join(", ");

                  const avatar =
                    others.length === 1 ? (others[0].avatar || "/default-avatar.png") : "/default-avatar.png";

                  const disabled = Boolean(sendingConvId);
                  const isSendingThis = sendingConvId === c._id;

                  return (
                    <div
                      key={c._id}
                      className={`flex items-center gap-3 p-2 rounded-lg ${disabled ? "opacity-70" : "cursor-pointer hover:bg-gray-100"}`}
                      onClick={() => { if (!disabled) handleForward(c._id); }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (!disabled && e.key === "Enter") handleForward(c._id); }}
                    >
                      <img src={avatar} className="w-10 h-10 rounded-full object-cover" alt="avatar" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{displayName}</div>
                        <div className="text-xs text-gray-500 truncate">
                          {c.lastMessage?.text ? c.lastMessage.text : "Không có tin nhắn gần đây"}
                        </div>
                      </div>

                      <div>
                        <button
                          className={`px-3 py-1 rounded ${disabled ? "opacity-50 cursor-not-allowed bg-gray-300" : "bg-blue-500 text-white hover:bg-blue-600"}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!disabled) handleForward(c._id);
                          }}
                          disabled={disabled}
                        >
                          {isSendingThis ? "Đang gửi..." : "Gửi"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {error && <div className="mt-3 text-sm text-red-600">{error}</div>}

        <div className="mt-4 flex justify-end">
          <button
            className="px-4 py-2 bg-gray-300 rounded-lg mr-2"
            onClick={onClose}
            disabled={Boolean(sendingConvId)}
          >
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
}
