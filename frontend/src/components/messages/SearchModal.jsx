// frontend/src/components/messages/SearchModal.jsx
import React, { useEffect, useRef, useState } from "react";
import messageService from "../../services/messageService";

/**
 * Props:
 * - open (bool)
 * - conversation (object) { _id }
 * - onClose()
 *
 * Dispatches `app:jump_to_message` { conversationId, messageId } when user clicks result.
 */
export default function SearchModal({ open, conversation, onClose }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus?.(), 50);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query || String(query).trim().length < 1) {
      setResults([]);
      setLoading(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const convId = conversation?._id || conversation?.id;
        let msgs = [];
        // Prefer server-side search if implemented
        if (convId && messageService && messageService.searchMessages) {
          msgs = await messageService.searchMessages(convId, query, { limit: 200 });
        } else if (convId && messageService && messageService.getMessages) {
          // fallback: fetch and filter client-side (only last messages)
          const res = await messageService.getMessages(convId);
          const payload = (res && res.data) ? res.data : res;
          msgs = Array.isArray(payload) ? payload : (payload?.messages || payload?.data || []);
          msgs = (msgs || []).filter((m) => String(m.text || m.caption || "").toLowerCase().includes(query.toLowerCase()));
        } else {
          msgs = [];
        }

        const items = (Array.isArray(msgs) ? msgs : []).map((m) => ({
          id: m._id || m.id,
          text: m.text || m.caption || "",
          senderName: m.sender?.displayName || m.sender?.username || m.senderName || m.fromName || "Người dùng",
          createdAt: m.createdAt,
          raw: m,
        }));

        setResults(items);
      } catch (err) {
        console.error("[SearchModal] search error:", err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(debounceRef.current);
  }, [query, open, conversation]);

  const handleClickResult = (item) => {
    try {
      window.dispatchEvent(
        new CustomEvent("app:jump_to_message", {
          detail: { conversationId: conversation?._id || conversation?.id, messageId: item.id },
        })
      );
    } catch (err) {
      console.warn("dispatch jump failed", err);
    }
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[999] flex items-start justify-center bg-black/40 p-4">
      <div className="mt-20 w-full max-w-2xl bg-white rounded shadow-lg overflow-hidden">
        <div className="flex items-center gap-2 p-3 border-b">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm kiếm tin nhắn trong cuộc trò chuyện..."
            className="flex-1 px-3 py-2 border rounded focus:outline-none"
          />
          <button onClick={onClose} className="px-3 py-2">Đóng</button>
        </div>

        <div className="max-h-[60vh] overflow-auto">
          {loading && <div className="p-4 text-sm text-gray-500">Đang tìm...</div>}

          {!loading && query && results.length === 0 && (
            <div className="p-4 text-sm text-gray-500">Không tìm thấy kết quả.</div>
          )}

          {!loading && results.map((r) => (
            <div
              key={r.id}
              className="p-3 border-b hover:bg-gray-50 cursor-pointer"
              onClick={() => handleClickResult(r)}
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">{r.senderName}</div>
                <div className="text-xs text-gray-400">{r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}</div>
              </div>
              <div className="text-sm text-gray-700 mt-1">{r.text}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
