import { useEffect, useState, useCallback, useContext } from "react";
import ConversationItem from "../messages/ConversationItem";
import { SocketContext } from "../../context/SocketContext";
import MediaGallery from "../messages/MediaGallery";
import messageService from "../../services/messageService";

/**
 * Props:
 * - friends, conversations (initial), onFriendClick, onSelect, selectedId, currentUserId
 * - onOpenMedia(conversation)   <-- optional: parent can override media-opening behavior
 */
export default function ConversationList({
  friends = [],
  conversations: initialConversations = [],
  onFriendClick,
  onSelect,
  selectedId = null,
  currentUserId,
  onOpenMedia, // optional
}) {
  const { socket } = useContext(SocketContext);
  const [conversations, setConversations] = useState(() =>
    Array.isArray(initialConversations) ? initialConversations : []
  );
  const [selectedConversation, setSelectedConversation] = useState(() =>
    (Array.isArray(initialConversations) ? initialConversations : []).find((c) =>
      String((c && (c._id || c.id)) || "") === String(selectedId || "")
    ) || null
  );

  // helper to get conv id robustly
  const convId = useCallback((c) => (c ? c._id || c.id || null : null), []);

  // sort: pinned by current user first, then by lastMessage/updatedAt desc
  const sortConversations = useCallback(
    (list) => {
      const arr = Array.isArray(list) ? [...list] : [];
      arr.sort((a, b) => {
        const ap = Array.isArray(a?.pinnedFor) && a.pinnedFor.some((p) => String(p.user) === String(currentUserId));
        const bp = Array.isArray(b?.pinnedFor) && b.pinnedFor.some((p) => String(p.user) === String(currentUserId));
        if (ap && !bp) return -1;
        if (!ap && bp) return 1;
        const ad = a?.lastMessage?.createdAt || a?.updatedAt || a?.createdAt || 0;
        const bd = b?.lastMessage?.createdAt || b?.updatedAt || b?.createdAt || 0;
        return new Date(bd) - new Date(ad);
      });
      return arr;
    },
    [currentUserId]
  );

  // Merge incoming initialConversations into local state rather than blindly overwrite.
  useEffect(() => {
    const incoming = Array.isArray(initialConversations) ? initialConversations : [];
    setConversations((prev = []) => {
      // build map of prev by id
      const prevMap = new Map(prev.map((c) => [String(convId(c)), { ...c }]));
      // overlay incoming items (update or add)
      incoming.forEach((inc) => {
        const id = String(convId(inc));
        if (!id || id === "null") return;
        const existing = prevMap.get(id);
        if (existing) {
          // merge shallowly favoring incoming fields (to pick up lastMessage, pinnedFor, etc.)
          prevMap.set(id, { ...existing, ...inc });
        } else {
          prevMap.set(id, { ...inc });
        }
      });
      // keep order: sort merged
      const merged = Array.from(prevMap.values());
      return sortConversations(merged);
    });

    // update selectedConversation if selectedId provided or if previously unresolved
    if (selectedId) {
      const found = incoming.find((c) => String(convId(c)) === String(selectedId));
      if (found) setSelectedConversation(found);
    }
  }, [initialConversations, selectedId, sortConversations]);

  // handlePinChange: update conversations list (authoritative if serverPinnedFor provided)
  const handlePinChange = useCallback(
    (conversationId, pinned, serverPinnedFor = null) => {
      setConversations((prev = []) => {
        const next = prev.map((c) => ({ ...c }));
        const idx = next.findIndex((c) => String(convId(c)) === String(conversationId));
        if (idx === -1) return prev;

        // authoritative: if server sent pinnedFor array use it
        if (serverPinnedFor && Array.isArray(serverPinnedFor)) {
          next[idx].pinnedFor = serverPinnedFor;
        } else {
          // optimistic toggle
          const already = Array.isArray(next[idx].pinnedFor) && next[idx].pinnedFor.some((p) => String(p.user) === String(currentUserId));
          next[idx].pinnedFor = pinned
            ? already
              ? next[idx].pinnedFor
              : [{ user: currentUserId, pinnedAt: new Date().toISOString() }, ...(next[idx].pinnedFor || [])]
            : (next[idx].pinnedFor || []).filter((p) => String(p.user) !== String(currentUserId));
        }

        // reorder: move pinned to top or re-sort if unpinned
        const [target] = next.splice(idx, 1);
        if (pinned) {
          next.unshift(target);
          return next;
        } else {
          next.push(target);
          return sortConversations(next);
        }
      });
    },
    [currentUserId, sortConversations]
  );

  // handle remove / selection
  const handleDelete = useCallback(
    (id) => {
      setConversations((prev) => prev.filter((c) => String(convId(c)) !== String(id)));
      if (selectedConversation && String(convId(selectedConversation)) === String(id)) {
        setSelectedConversation(null);
        onSelect?.(null);
      }
    },
    [selectedConversation, onSelect, convId]
  );

  const handleSelect = useCallback(
    (conv) => {
      setSelectedConversation(conv);
      onSelect?.(conv);
    },
    [onSelect]
  );

  // socket handlers: conversation_pinned / conversation_unpinned / created / updated / deleted
  useEffect(() => {
    if (!socket) return;

    const onPinned = (data) => {
      const id = data.conversationId || data?.conversation?._id;
      const pinnedFor = data.pinnedFor ?? data?.conversation?.pinnedFor ?? [];
      if (!id) return;
      setConversations((prev = []) =>
        sortConversations(prev.map((c) => (String(convId(c)) === String(id) ? { ...c, pinnedFor } : c)))
      );
    };

    const onUnpinned = (data) => {
      const id = data.conversationId || data?.conversation?._id;
      if (!id) return;
      setConversations((prev = []) =>
        sortConversations(
          prev.map((c) =>
            String(convId(c)) === String(id)
              ? { ...c, pinnedFor: (c.pinnedFor || []).filter((p) => String(p.user) !== String(currentUserId)) }
              : c
          )
        )
      );
    };

    const onCreated = (data) => {
      const conv = data?.conversation || data;
      if (!conv || !conv._id) return;
      setConversations((prev = []) => {
        if (prev.some((c) => String(convId(c)) === String(conv._id))) return prev; // already present
        return sortConversations([conv, ...prev]);
      });
    };

    const onUpdated = (data) => {
      const conv = data?.conversation || data;
      const id = conv?._id || data?.conversationId;
      if (!id) return;
      setConversations((prev = []) => sortConversations(prev.map((c) => (String(convId(c)) === String(id) ? { ...c, ...conv } : c))));
    };

    const onDeleted = (data) => {
      const id = data?.conversationId || data?.conversation?._id;
      if (!id) return;
      setConversations((prev = []) => prev.filter((c) => String(convId(c)) !== String(id)));
      if (selectedConversation && String(convId(selectedConversation)) === String(id)) {
        setSelectedConversation(null);
        onSelect?.(null);
      }
    };

    socket.on("conversation_pinned", onPinned);
    socket.on("conversation_unpinned", onUnpinned);
    socket.on("conversation_created", onCreated);
    socket.on("conversation_updated", onUpdated);
    socket.on("conversation_deleted", onDeleted);

    return () => {
      socket.off("conversation_pinned", onPinned);
      socket.off("conversation_unpinned", onUnpinned);
      socket.off("conversation_created", onCreated);
      socket.off("conversation_updated", onUpdated);
      socket.off("conversation_deleted", onDeleted);
    };
  }, [socket, sortConversations, currentUserId, onSelect, selectedConversation, convId]);

  // window CustomEvent fallback (in case a component dispatched it or createGroup used window.dispatchEvent)
  useEffect(() => {
    const onWinCreated = (ev) => {
      const conv = ev.detail?.conversation || ev.detail || ev;
      if (!conv || !conv._id) return;
      setConversations((prev = []) => {
        if (prev.some((c) => String(convId(c)) === String(conv._id))) return prev;
        return sortConversations([conv, ...prev]);
      });
    };

    const onWinUpdated = (ev) => {
      const conv = ev.detail?.conversation || ev.detail || ev;
      const id = conv?._id || ev.detail?.conversationId;
      if (!id) return;
      setConversations((prev = []) => sortConversations(prev.map((c) => (String(convId(c)) === String(id) ? { ...c, ...conv } : c))));
    };

    const onWinDeleted = (ev) => {
      const id = ev.detail?.conversationId || ev.detail?._id;
      if (!id) return;
      setConversations((prev = []) => prev.filter((c) => String(convId(c)) !== String(id)));
    };

    window.addEventListener("app:conversation_created", onWinCreated);
    window.addEventListener("app:conversation_updated", onWinUpdated);
    window.addEventListener("app:conversation_deleted", onWinDeleted);

    return () => {
      window.removeEventListener("app:conversation_created", onWinCreated);
      window.removeEventListener("app:conversation_updated", onWinUpdated);
      window.removeEventListener("app:conversation_deleted", onWinDeleted);
    };
  }, [sortConversations, convId]);

  // --- Media gallery state & helper (internal fallback if parent doesn't handle onOpenMedia)
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryItems, setGalleryItems] = useState([]);
  const [galleryStartIndex, setGalleryStartIndex] = useState(0);

  const buildMediaListFromMessages = (messages) => {
    const items = [];
    (Array.isArray(messages) ? messages : []).forEach((m) => {
      const url =
        (m.file && m.file.url) ||
        m.fileUrl ||
        (m.media && m.media.url) ||
        (m.attachments && m.attachments[0] && m.attachments[0].url) ||
        null;
      if (!url) return;
      const lower = (url.split("?")[0] || "").toLowerCase();
      const isVideo = /\.(mp4|webm|mov|m4v)$/.test(lower) || lower.includes("/video");
      const isImage = /\.(jpg|jpeg|png|gif|webp|bmp)$/.test(lower) || lower.includes("/image");
      const type = isVideo ? "video" : isImage ? "image" : "file";
      items.push({
        id: m._id || m.id || items.length,
        url,
        type,
        caption: m.text,
        createdAt: m.createdAt,
        senderName: m.sender?.fullname || m.senderName || "",
        raw: m,
      });
    });
    return items;
  };

  const handleOpenMedia = async (conversation) => {
    // If parent provided handler, prefer it
    if (typeof onOpenMedia === "function") {
      try {
        onOpenMedia(conversation);
        return;
      } catch (e) {
        console.warn("[ConversationList] parent onOpenMedia threw", e);
      }
    }

    // Otherwise fetch messages and open internal gallery
    if (!conversation?._id) return;
    try {
      let res = null;
      if (messageService && messageService.getMessages) {
        res = await messageService.getMessages(conversation._id);
      } else if (messageService && messageService.fetchMessages) {
        res = await messageService.fetchMessages(conversation._id);
      } else if (messageService && messageService.listMessages) {
        res = await messageService.listMessages(conversation._id);
      } else {
        console.warn("[ConversationList] messageService has no known fetch method");
      }

      const messages = Array.isArray(res) ? res : (res && Array.isArray(res.messages) ? res.messages : []);
      const items = buildMediaListFromMessages(messages);
      if (!items || items.length === 0) {
        // optional: notify user "Không có ảnh/video" OR open empty gallery
        // For now, we simply return so no modal appears. You can change to open empty gallery if desired.
        return;
      }
      setGalleryItems(items);
      setGalleryStartIndex(0);
      setGalleryOpen(true);
    } catch (err) {
      console.error("[ConversationList] handleOpenMedia error:", err);
    }
  };

  // RENDER
  return (
    <div className="overflow-y-auto h-[calc(100vh-60px)]">
      {/* Friends */}
      {Array.isArray(friends) &&
        friends.map((f, idx) => (
          <ConversationItem
            key={f._id || `friend-${idx}`}
            conversation={{ _id: null, participants: [f], lastMessage: null, unreadCounts: [] }}
            onSelect={() => onFriendClick?.(f)}
            selected={false}
            currentUserId={currentUserId}
            onDelete={() => {}}
            onPinChange={() => {}}
            onOpenMedia={handleOpenMedia}
          />
        ))}

      {/* Conversations */}
      {conversations.map((c, idx) => (
        <ConversationItem
          key={convId(c) || `conv-${idx}`}
          conversation={c}
          onSelect={() => handleSelect(c)}
          selected={String(convId(selectedConversation)) === String(convId(c))}
          currentUserId={currentUserId}
          onDelete={(id) => handleDelete(id)}
          onPinChange={(id, pinned, serverPinnedFor) => handlePinChange(id, pinned, serverPinnedFor)}
          onOpenMedia={handleOpenMedia}
        />
      ))}

      {conversations.length === 0 && friends.length === 0 && (
        <div className="p-4 text-center text-gray-400">Không có hội thoại nào</div>
      )}

      {/* Internal Media Gallery modal (fallback) */}
      <MediaGallery
        open={galleryOpen}
        items={galleryItems}
        startIndex={galleryStartIndex}
        onClose={() => setGalleryOpen(false)}
        onDownload={(item) => {
          if (!item?.url) return;
          const a = document.createElement("a");
          a.href = item.url;
          a.download = "";
          document.body.appendChild(a);
          a.click();
          a.remove();
        }}
      />
    </div>
  );
}
