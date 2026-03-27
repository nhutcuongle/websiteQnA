import React, { useState, useEffect, useContext } from "react";
import MessengerHeader from "../MessengerHeader";
import MessengerFriendItem from "./MessengerFriendItem";
import MessengerConversationItem from "./MessengerConversationItem";
import CreateGroupModal from "../CreateGroupModal";
import MediaGallery from "../MediaGallery";
import SearchModal from "../SearchModal";

import messageService from "../../../services/messageService";
import { SocketContext } from "../../../context/SocketContext";

/* -------------------------------------------------------
   Helper: sort conversations
   - pinned by current user first
   - then by lastMessage / updatedAt desc
-------------------------------------------------------- */
const sortConversations = (list, currentUserId) => {
  const arr = Array.isArray(list) ? [...list] : [];
  arr.sort((a, b) => {
    const ap =
      Array.isArray(a.pinnedFor) &&
      a.pinnedFor.some((p) => String(p.user) === String(currentUserId));
    const bp =
      Array.isArray(b.pinnedFor) &&
      b.pinnedFor.some((p) => String(p.user) === String(currentUserId));

    if (ap && !bp) return -1;
    if (!ap && bp) return 1;

    const ad = a.lastMessage?.createdAt || a.updatedAt || a.createdAt || 0;
    const bd = b.lastMessage?.createdAt || b.updatedAt || b.createdAt || 0;
    return new Date(bd) - new Date(ad);
  });
  return arr;
};

export default function MessengerSidebar({
  boxType,
  setBoxType,
  friends = [],
  conversations: initialConversations = [],
  currentUser,
  selectedConversation,
  onFriendClick,
  onConversationSelect,
  onConversationDelete,
}) {
  const currentUserId = currentUser?._id;

  // 🔥 DÙNG SOCKET CONTEXT DUY NHẤT
  const { socket } = useContext(SocketContext);

  /* -------------------------------------------------------
     LOCAL STATE – sidebar là ROOT quản lý list
  -------------------------------------------------------- */
  const [conversations, setConversations] = useState(() =>
    sortConversations(initialConversations, currentUserId)
  );

  // sync khi reload / refetch từ server
  useEffect(() => {
    setConversations(sortConversations(initialConversations, currentUserId));
  }, [initialConversations, currentUserId]);

  const [openGroupModal, setOpenGroupModal] = useState(false);

  // Media gallery
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryItems, setGalleryItems] = useState([]);
  const [galleryStartIndex, setGalleryStartIndex] = useState(0);
  useEffect(() => {
    const handler = async (e) => {
      const conv = e.detail?.conversation;
      if (!conv?._id) return;

      console.log("SIDEBAR RECEIVED OPEN MEDIA:", conv._id);

      try {
        const res = await messageService.getMessages(conv._id);
        const messages = res?.messages || [];

        const items = [];
        messages.forEach((m) => {
          if (!Array.isArray(m.attachments)) return;
          m.attachments.forEach((att) => {
            const url = att.url || att;
            if (!url) return;
            const type = att.type?.startsWith("video") ? "video" : "image";
            items.push({
              url,
              type,
              senderName: m.sender?.username,
              createdAt: m.createdAt,
            });
          });
        });

        console.log("MEDIA ITEMS:", items);

        setGalleryItems(items);
        setGalleryStartIndex(0);
        setGalleryOpen(true);
      } catch (err) {
        console.error("open media event error:", err);
        setGalleryItems([]);
        setGalleryOpen(true);
      }
    };

    window.addEventListener("app:open_media", handler);
    return () => window.removeEventListener("app:open_media", handler);
  }, []);
  // 🔥 Normalize participants để tránh undefined / string
  const normalizeParticipants = (list = []) =>
    list
      .map((p) => {
        if (!p) return null;
        if (typeof p === "string") return { _id: p };
        if (!p._id) return null;
        return p;
      })
      .filter(Boolean);

  // Search modal
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchConv, setSearchConv] = useState(null);
  useEffect(() => {
    const handler = (e) => {
      const conv = e.detail?.conversation;
      if (!conv) return;

      setSearchConv(conv);
      setSearchOpen(true);
    };

    window.addEventListener("app:open_search", handler);
    return () => window.removeEventListener("app:open_search", handler);
  }, []);

  /* -------------------------------------------------------
     DEBUG SOCKET (BẠN CÓ THỂ XÓA SAU)
  -------------------------------------------------------- */
  useEffect(() => {
    console.log("🧠 SIDEBAR SOCKET:", socket?.id, socket?.connected);
  }, [socket]);

  /* -------------------------------------------------------
     CREATE GROUP – REALTIME ADD
  -------------------------------------------------------- */
  const handleCreated = (newGroup) => {
    if (!newGroup || !newGroup._id) return;

    setConversations((prev) => {
      if (prev.some((c) => c._id === newGroup._id)) return prev;
      return sortConversations([newGroup, ...prev], currentUserId);
    });

    onConversationSelect?.(newGroup);
    setOpenGroupModal(false);
  };

  /* -------------------------------------------------------
     SOCKET: PIN / UNPIN REALTIME
  -------------------------------------------------------- */
  useEffect(() => {
    if (!socket || !currentUserId) return;

    const onPinned = (data) => {
      const id = data.conversationId || data?.conversation?._id;
      const pinnedFor = data.pinnedFor || data?.conversation?.pinnedFor;
      if (!id || !Array.isArray(pinnedFor)) return;

      setConversations((prev) =>
        sortConversations(
          prev.map((c) => (c._id === id ? { ...c, pinnedFor } : c)),
          currentUserId
        )
      );
    };

    const onUnpinned = (data) => {
      const id = data.conversationId || data?.conversation?._id;
      if (!id) return;

      setConversations((prev) =>
        sortConversations(
          prev.map((c) =>
            c._id === id
              ? {
                  ...c,
                  pinnedFor: (c.pinnedFor || []).filter(
                    (p) => String(p.user) !== String(currentUserId)
                  ),
                }
              : c
          ),
          currentUserId
        )
      );
    };

    socket.on("conversation_pinned", onPinned);
    socket.on("conversation_unpinned", onUnpinned);

    return () => {
      socket.off("conversation_pinned", onPinned);
      socket.off("conversation_unpinned", onUnpinned);
    };
  }, [socket, currentUserId]);

  /* -------------------------------------------------------
     SOCKET: MESSAGE → UPDATE CONVERSATION LIST (REALTIME)
  -------------------------------------------------------- */
  useEffect(() => {
    if (!socket || !currentUserId) return;

    const onConversationUpdated = (data) => {
      const conv = data?.conversation;
      if (!conv) return;

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c._id === conv._id);
        if (idx === -1) return prev;

        const prevConv = prev[idx];

        const updated = {
          ...prevConv,
          ...conv,
          participants: normalizeParticipants(
            conv.participants || prevConv.participants
          ),
        };

        const next = [...prev];
        next.splice(idx, 1);
        return sortConversations([updated, ...next], currentUserId);
      });
    };

    socket.on("conversation_updated", onConversationUpdated);
    return () => socket.off("conversation_updated", onConversationUpdated);
  }, [socket, currentUserId, selectedConversation]);

  /* -------------------------------------------------------
   SOCKET: READ → RESET UNREAD REALTIME
-------------------------------------------------------- */
  useEffect(() => {
    if (!socket || !currentUserId) return;

    const onConversationRead = ({ conversationId }) => {
      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversationId
            ? {
                ...c,
                unreadCounts: (c.unreadCounts || []).map((u) =>
                  String(u.user) === String(currentUserId)
                    ? { ...u, count: 0 }
                    : u
                ),
              }
            : c
        )
      );
    };

    socket.on("conversation_read", onConversationRead);

    return () => {
      socket.off("conversation_read", onConversationRead);
    };
  }, [socket, currentUserId]);

  /* -------------------------------------------------------
     DISPLAY NAME
  -------------------------------------------------------- */
  const buildDisplayNameFor = (conversation) => {
    if (!conversation) return "Nhóm";

    const participants = Array.isArray(conversation.participants)
      ? conversation.participants
      : [];

    if (conversation.isGroup) {
      if (conversation.name?.trim()) return conversation.name.trim();

      return (
        participants
          .map((p) => {
            if (!p) return null;
            if (typeof p === "string") return null;
            if (!p._id) return null;
            if (String(p._id) === String(currentUserId)) return null;
            return p.username || "Người dùng";
          })
          .filter(Boolean)
          .slice(0, 3)
          .join(", ") || "Nhóm"
      );
    }

    // 1-1 chat
    const other = participants.find((p) => {
      if (!p) return false;
      if (typeof p === "string") return false;
      return String(p._id) !== String(currentUserId);
    });

    return other?.username || "Người dùng";
  };

  /* -------------------------------------------------------
     MEDIA
  -------------------------------------------------------- */
  const openMediaHandler = async (conversation) => {
    if (!conversation?._id) return;

    try {
      const res = await messageService.getMessages(conversation._id);
      const messages = res?.messages || [];

      const items = [];

      messages.forEach((m) => {
        if (!Array.isArray(m.attachments)) return;

        m.attachments.forEach((att) => {
          const url = att.url || att;
          if (!url) return;

          const type = att.type?.startsWith("video") ? "video" : "image";

          items.push({
            url,
            type,
            senderName: m.sender?.username,
            createdAt: m.createdAt,
          });
        });
      });

      console.log("MEDIA ITEMS:", items); // 👈 DEBUG

      setGalleryItems(items);
      setGalleryStartIndex(0);
      setGalleryOpen(true);
    } catch (err) {
      console.error("openMediaHandler error:", err);
      setGalleryItems([]);
      setGalleryOpen(true);
    }
  };

  /* -------------------------------------------------------
     RENDER
  -------------------------------------------------------- */
  return (
    <div className="w-1/3 border-r bg-white flex flex-col">
      <MessengerHeader boxType={boxType} setBoxType={setBoxType} />

      <div className="p-3 border-b">
        <button
          onClick={() => setOpenGroupModal(true)}
          className="w-full bg-blue-600 text-white py-2 rounded-md"
        >
          + Tạo nhóm chat
        </button>
      </div>

      <div className="overflow-y-auto h-[calc(100vh-60px)]">
        {friends.map((f) => (
          <MessengerFriendItem
            key={f._id}
            friend={f}
            currentUser={currentUser}
            onSelect={onFriendClick}
          />
        ))}

        {conversations.map((c) => (
          <MessengerConversationItem
            key={c._id}
            conversation={{
              ...c,
              displayNameForMe: buildDisplayNameFor(c),
            }}
            selected={selectedConversation?._id === c._id}
            currentUserId={currentUserId}
            onSelect={() => {
              // 2️⃣ 🔥🔥🔥 QUAN TRỌNG NHẤT: MARK AS READ TRONG DB
              messageService.markAsRead(c._id).catch(console.error);

              // 3️⃣ Open conversation
              onConversationSelect(c);
            }}
            onDelete={onConversationDelete}
            onOpenMedia={openMediaHandler}
          />
        ))}

        {conversations.length === 0 && friends.length === 0 && (
          <div className="p-4 text-center text-gray-400">
            Không có hội thoại nào
          </div>
        )}
      </div>

      <CreateGroupModal
        open={openGroupModal}
        friends={friends}
        conversations={conversations}
        currentUserId={currentUserId}
        onClose={() => setOpenGroupModal(false)}
        onCreated={handleCreated}
      />

      <MediaGallery
        open={galleryOpen}
        items={galleryItems}
        startIndex={galleryStartIndex}
        onClose={() => setGalleryOpen(false)}
      />

      <SearchModal
        open={searchOpen}
        conversation={searchConv}
        onClose={() => {
          setSearchOpen(false);
          setSearchConv(null);
        }}
      />
    </div>
  );
}
