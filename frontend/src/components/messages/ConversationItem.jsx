import React, { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import conversationService from "../../services/conversationService";
import ConfirmModal from "../UI/ConfirmModal";
import { Pin } from "lucide-react";
function ConversationItem({
  conversation = {},
  onSelect,
  selected,
  currentUserId,
  onDelete,
  onPinChange,
  onOpenMedia, // optional
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // prevent repeated image fallback flips
  const [avatarError, setAvatarError] = useState(false);

  const isGroup = Boolean(conversation?.isGroup);

  // Normalize participants into array of objects { _id, username, avatar, identifier }
  const participants = useMemo(() => {
    if (!Array.isArray(conversation?.participants)) return [];
    return conversation.participants
      .map((p) => {
        if (!p) return null;
        if (typeof p === "string" || typeof p === "number") {
          return { _id: String(p), username: null, avatar: null };
        }
        // assume object
        return {
          _id: p._id || p.id || null,
          username: p.username || p.name || null,
          displayName: p.displayName || null,
          avatar: p.avatar || null,
          identifier: p.identifier || null,
        };
      })
      .filter(Boolean);
  }, [conversation]);

  // Ensure currentUserId is string for comparisons
  const currentUserIdStr = currentUserId ? String(currentUserId) : "";

  // For 1:1 conversation find the "other" participant
  const other = useMemo(() => {
    if (isGroup) return null;
    return participants.find((p) => String(p._id) !== currentUserIdStr) || null;
  }, [isGroup, participants, currentUserIdStr]);

  // Display name:
  const displayName = useMemo(() => {
    if (conversation?.displayNameForMe) {
      try {
        const dn = String(conversation.displayNameForMe);
        if (dn.trim().length) return dn;
      } catch (e) {}
    }
    if (isGroup) {
      if (conversation?.name && String(conversation.name).trim())
        return conversation.name;
      const names = participants
        .filter((p) => String(p._id) !== currentUserIdStr)
        .slice(0, 3)
        .map((p) => p.displayName || p.username || "Người dùng");
      return names.length > 0 ? names.join(", ") : "Nhóm";
    }
    if (other && Array.isArray(conversation?.nicknames)) {
      const found = conversation.nicknames.find(
        (n) =>
          n &&
          (String(n.setter) === String(currentUserIdStr) ||
            String(n.setter) === String(currentUserId)) &&
          (String(n.target) === String(other._id) ||
            String(n.target) === String(other?._id))
      );
      if (found && found.nickname) {
        const nick = String(found.nickname).trim();
        if (nick.length) return nick;
      }
    }
    if (other) return other.displayName || other.username || "Người dùng";
    return "Người dùng";
  }, [conversation, isGroup, participants, other, currentUserIdStr]);

  // Choose display avatar once (don't recompute on every render)
  const displayAvatar = useMemo(() => {
    const defaultAvatar =
      "https://vnn-imgs-f.vgcloud.vn/2020/03/23/11/trend-avatar-1.jpg"; // link avatar clone
    if (isGroup) {
      return conversation?.avatar || defaultAvatar;
    }
    return other?.avatar || defaultAvatar;
  }, [isGroup, conversation, other]);

  const lastMsg = useMemo(() => {
    return (
      conversation?.lastMessage?.text ||
      (conversation?.status === "pending" ? "Tin nhắn chờ" : "Chưa có tin nhắn")
    );
  }, [conversation]);

  const unread = useMemo(() => {
    if (!Array.isArray(conversation?.unreadCounts)) return 0;
    const entry = conversation.unreadCounts.find(
      (u) => String(u.user) === currentUserIdStr
    );
    return entry?.count || 0;
  }, [conversation, currentUserIdStr]);

  const isPinned = useMemo(() => {
    return (
      Array.isArray(conversation?.pinnedFor) &&
      conversation.pinnedFor.some((p) => String(p.user) === currentUserIdStr)
    );
  }, [conversation, currentUserIdStr]);

  // togglePin: optimistic + server authoritative + dispatch fallback event
  const togglePin = useCallback(
    async (e) => {
      e?.stopPropagation?.();
      if (!conversation?._id) return;
      if (busy) return;
      const nextPinned = !isPinned;

      try {
        onPinChange?.(conversation._id, nextPinned);
      } catch (err) {
        console.warn("[ConversationItem] onPinChange optimistic threw", err);
      }

      setBusy(true);
      setMenuOpen(false);

      try {
        if (!isPinned) {
          const res = await conversationService.pinConversation(
            conversation._id
          );
          const serverPinnedFor =
            res?.pinnedFor ?? res?.conversation?.pinnedFor ?? null;
          try {
            onPinChange?.(conversation._id, true, serverPinnedFor);
          } catch (e) {}
          try {
            window.dispatchEvent(
              new CustomEvent("app:conversation_pinned", {
                detail: {
                  conversationId: conversation._id,
                  pinnedFor: serverPinnedFor ?? null,
                },
              })
            );
          } catch (e) {}
        } else {
          const res = await conversationService.unpinConversation(
            conversation._id
          );
          const serverPinnedFor =
            res?.pinnedFor ?? res?.conversation?.pinnedFor ?? null;
          try {
            onPinChange?.(conversation._id, false, serverPinnedFor);
          } catch (e) {}
          try {
            window.dispatchEvent(
              new CustomEvent("app:conversation_unpinned", {
                detail: {
                  conversationId: conversation._id,
                  pinnedFor: serverPinnedFor ?? null,
                },
              })
            );
          } catch (e) {}
        }
      } catch (err) {
        console.error("[ConversationItem] togglePin API error:", err);
        try {
          onPinChange?.(conversation._id, isPinned);
        } catch (e) {}
      } finally {
        setBusy(false);
      }
    },
    [conversation, isPinned, busy, onPinChange]
  );

  const handleDelete = useCallback(async () => {
    if (!conversation?._id) return;
    try {
      await conversationService.deleteConversationLocal(conversation._id);
      onDelete?.(conversation._id);
      setConfirmOpen(false);
    } catch (err) {
      console.error("[ConversationItem] handleDelete error:", err);
    }
  }, [conversation, onDelete]);

  const goToProfileOrOpen = useCallback(
    (e) => {
      e?.stopPropagation?.();
      setMenuOpen(false);
      if (isGroup) {
        navigate("/messages", {
          state: { openConversationId: conversation._id },
        });
        return;
      }
      const id = other?.identifier || other?._id || other?.id;
      if (!id) {
        navigate("/messages", {
          state: { openConversationId: conversation._id },
        });
        return;
      }
      navigate(`/${id}`);
    },
    [isGroup, conversation, other, navigate]
  );

  // image error handler: only run once to avoid flip-flopping src repeatedly
  const handleImgError = useCallback(
    (e) => {
      if (avatarError) return;
      try {
        e.currentTarget.onerror = null;
        setAvatarError(true);
        e.currentTarget.src = isGroup
          ? "/default-group.png"
          : "/default-avatar.png";
      } catch (err) {
        // ignore
      }
    },
    [avatarError, isGroup]
  );

  // New: open media from menu (with debug log and global event fallback)
  const openMediaFromMenu = useCallback(
    (e) => {
      try {
        e?.stopPropagation?.();
      } catch (err) {}
      setMenuOpen(false);

      // debug so we know the click reached this component
      // eslint-disable-next-line no-console
      console.log(
        "CLICKED OPEN MEDIA MENU — ConversationItem",
        conversation?._id || conversation
      );

      // 1) Prefer calling parent callback if provided
      try {
        if (typeof onOpenMedia === "function") {
          onOpenMedia(conversation);
        }
      } catch (err) {
        console.warn("[ConversationItem] onOpenMedia threw", err);
      }

      // 2) Dispatch a global event as fallback so any interested component can handle opening media
      try {
        window.dispatchEvent(
          new CustomEvent("app:open_media", { detail: { conversation } })
        );
      } catch (err) {
        // ignore
      }
    },
    [conversation, onOpenMedia]
  );

  // OPEN SEARCH: dispatch global event -> Sidebar will open SearchModal
  const openSearchFromMenu = useCallback(
    (e) => {
      try {
        e?.stopPropagation?.();
      } catch (err) {}
      setMenuOpen(false);
      try {
        window.dispatchEvent(
          new CustomEvent("app:open_search", { detail: { conversation } })
        );
      } catch (err) {
        console.warn("dispatch open_search failed", err);
      }
    },
    [conversation]
  );

  return (
    <>
      <div
        onClick={() => onSelect?.(conversation)}
        className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-100 relative ${
          selected ? "bg-gray-200" : ""
        }`}
        data-conversation-id={conversation?._id || conversation?.id}
      >
        <img
          src={displayAvatar}
          alt={displayName}
          loading="lazy"
          decoding="async"
          width={40}
          height={40}
          className="w-10 h-10 rounded-full object-cover"
          onError={handleImgError}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate">{displayName}</p>
            {isPinned && (
              <span className="text-yellow-400 text-sm" title="Đã ghim">
                <Pin size={16} />
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 truncate">{lastMsg}</p>
        </div>

        {unread > 0 && (
          <span className="bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full">
            {unread}
          </span>
        )}

        <div className="relative ml-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((p) => !p);
            }}
            className="text-gray-500 hover:text-gray-700"
            aria-label="menu"
            title="Tùy chọn"
          >
            &#x22EE;
          </button>

          {menuOpen && (
            <div
              className="absolute right-0 mt-1 w-44 bg-white border rounded shadow-lg z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center justify-between"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePin(e);
                }}
                disabled={busy}
              >
                <span>{isPinned ? "Bỏ ghim" : "Ghim"}</span>
                {busy && <span className="text-xs text-gray-400">...</span>}
              </button>

              <button
                className="w-full text-left px-4 py-2 hover:bg-gray-100"
                onClick={(e) => {
                  e.stopPropagation();
                  goToProfileOrOpen(e);
                }}
              >
                Thông tin
              </button>

              {/* Search */}
              <button
                className="w-full text-left px-4 py-2 hover:bg-gray-100"
                onClick={(e) => openSearchFromMenu(e)}
              >
                Tìm kiếm trong cuộc trò chuyện
              </button>

              {/* Media */}
              <button
                className="w-full text-left px-4 py-2 hover:bg-gray-100"
                onClick={(e) => openMediaFromMenu(e)}
              >
                Ảnh & video đã gửi
              </button>

              <button
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-red-600"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmOpen(true);
                  setMenuOpen(false);
                }}
              >
                Xóa cuộc trò chuyện
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Xóa cuộc trò chuyện?"
        message="Bạn có chắc muốn xóa cuộc trò chuyện này? Hành động này không thể hoàn tác."
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        confirmText="Xóa"
        cancelText="Hủy"
      />
    </>
  );
}
export default React.memo(ConversationItem, (prevProps, nextProps) => {
  const prevUnread =
    prevProps.conversation?.unreadCounts?.find(
      (u) => String(u.user) === String(prevProps.currentUserId)
    )?.count || 0;

  const nextUnread =
    nextProps.conversation?.unreadCounts?.find(
      (u) => String(u.user) === String(nextProps.currentUserId)
    )?.count || 0;

  const prevPinned =
    Array.isArray(prevProps.conversation?.pinnedFor) &&
    prevProps.conversation.pinnedFor.some(
      (p) => String(p.user) === String(prevProps.currentUserId)
    );

  const nextPinned =
    Array.isArray(nextProps.conversation?.pinnedFor) &&
    nextProps.conversation.pinnedFor.some(
      (p) => String(p.user) === String(nextProps.currentUserId)
    );

  return (
    prevProps.selected === nextProps.selected &&
    prevProps.currentUserId === nextProps.currentUserId &&
    prevProps.conversation?._id === nextProps.conversation?._id &&
    prevProps.conversation?.avatar === nextProps.conversation?.avatar &&
    prevProps.conversation?.lastMessage?.text ===
      nextProps.conversation?.lastMessage?.text &&
    prevUnread === nextUnread &&
    prevPinned === nextPinned
  );
});
